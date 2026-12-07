# Admin Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Owner-only `/admin` page showing who paid and how the business is going.

**Architecture:** New FastAPI router `/api/admin/*` gated on `users.is_superuser` (404 for everyone else) with two read-only endpoints built from aggregate SQL. New Next.js page `(app)/admin` that reads `is_superuser` from `/api/users/me` and renders a summary block + paginated, filterable user table.

**Tech Stack:** FastAPI + fastapi-users + SQLAlchemy (async, Postgres prod / SQLite tests), pytest; Next.js App Router + TypeScript, jest + RTL.

**Spec:** `docs/superpowers/specs/2026-12-07-admin-dashboard-design.md`

## Global Constraints
- Read-only. No write endpoints under `/api/admin`.
- Non-superuser (logged in or anonymous) → **404** on every `/api/admin/*` route, never 403/401.
- Responses use explicit Pydantic models. Never emit `own_anthropic_api_key_encrypted`, `verification_code_hash`, `hashed_password`. Only `has_own_api_key: bool`.
- No N+1: per-user counts via grouped subqueries joined once per page.
- Money: `amount_paise` stored; API returns paise ints; UI formats ₹ with `en-IN`, 2 decimals dropped when whole.
- Times: API returns ISO UTC; UI shows IST.
- Admin page English only; the one sidebar label key `nav.admin` = "Admin" in en/hi/gu (parity test).
- Shell rule for subagents: no `cd X && …`; use absolute paths and `git -C <repo>`.
- Backend tests: `/Users/uditrajmr3/Projects/chessmaster/backend` with the session venv python (`python -m pytest`). Frontend: `npm --prefix /Users/uditrajmr3/Projects/chessmaster/frontend test -- <file>`.

## Review Focus
1. Anonymous request to `/api/admin/summary` → 404 (not 401). Test in Task 1.
2. User with a `created` payment AND a later `paid` payment → counts as paid, NOT abandoned. Test in Task 2.
3. Premium with `premium_expires_at` in the past → not counted as active paying. Test in Task 1.
4. `signup_source` NULL or `{}` → bucket `"unknown"`; `utm_source` wins over `ref`. Test in Task 1.
5. Search `q` with mixed case / partial matches email, lichess, chess.com usernames. Test in Task 2.

---

### Task 1: Admin access + `GET /api/admin/summary`

**Files:**
- Modify: `backend/app/auth/deps.py` (add `current_superuser`)
- Create: `backend/app/routers/admin.py`
- Modify: `backend/app/main.py` (include router, prefix `/api`, after `awards`)
- Test: `backend/tests/test_admin.py`

**Interfaces:**
- Produces: `async def require_admin(user: User | None = Depends(fastapi_users.current_user(active=True, optional=True))) -> User` in `deps.py` — raises `HTTPException(404)` if `user is None or not user.is_superuser`.
- Produces: `router = APIRouter(prefix="/admin", tags=["admin"])` in `admin.py`.
- Produces response model `AdminSummary`:
  ```
  total_users:int, verified_users:int, signups_7d:int, signups_30d:int,
  paying_users_active:int, paying_users_ever:int, revenue_paise:int, currency:str,
  conversion_pct:float  # paying_users_ever / total_users * 100, 1 dp, 0 if no users
  abandoned_checkouts:int  # users with ≥1 'created' payment and no 'paid' payment
  byok_users:int,
  signups_by_source: list[{source:str, signups:int, paid:int}]  # sorted signups desc
  weekly: list[{week_start:date, signups:int, paid:int}]  # last 8 ISO weeks incl. current, oldest first, zero-filled
  ```
- Test helper (in test file): `make_admin(email)` sets `is_superuser=True` via `AsyncTestSession` (pattern: `verified_user_client` in `tests/conftest.py:119`); `add_payment(user_email, status, amount_paise, created_at)`.

Source bucket rule: `signup_source.utm_source` if non-empty, else `ref` host if non-empty, else `"unknown"`. Compute in Python over `(signup_source, paid_flag)` rows — JSON operators differ between SQLite and Postgres.

- [ ] **Step 1: Write failing tests** in `test_admin.py`:
  - `test_summary_404_anonymous` — `client.get("/api/admin/summary").status_code == 404`
  - `test_summary_404_non_admin` — `verified_user_client` → 404
  - `test_summary_counts` — admin + 3 other users: one paid (₹499 = 49900 paise, premium active), one `created` only, one with premium expired (`is_premium=True`, `premium_expires_at` yesterday, a `paid` payment of 49900). Assert `total_users==4`, `paying_users_ever==2`, `paying_users_active==1`, `revenue_paise==99800`, `abandoned_checkouts==1`, `conversion_pct==50.0`.
  - `test_summary_source_buckets` — sources `{"utm_source":"reddit","ref":"google.com"}`, `{"ref":"google.com"}`, `None`, `{}` → buckets `reddit:1, google.com:1, unknown:2`.
  - `test_summary_weekly_shape` — `len(weekly)==8`, oldest first, current week signups ≥ 1.
  - `test_summary_has_no_secret_fields` — response text contains none of `hashed_password`, `verification_code_hash`, `encrypted`.
- [ ] **Step 2:** Run `python -m pytest tests/test_admin.py -v` → FAIL (404 for admin too / import error).
- [ ] **Step 3:** Implement `require_admin`, `admin.py` `GET /summary -> AdminSummary`, wire in `main.py`. Use the async session dependency the other routers use.
- [ ] **Step 4:** Run `python -m pytest tests/test_admin.py -v` → PASS; then full `python -m pytest -q` → no new failures.
- [ ] **Step 5:** Commit `feat(admin): owner-only business summary endpoint`.

### Task 2: `GET /api/admin/users`

**Files:**
- Modify: `backend/app/routers/admin.py`
- Test: `backend/tests/test_admin.py`

**Interfaces:**
- Consumes: `require_admin`, `router`, test helpers from Task 1.
- Produces: `GET /api/admin/users?filter=all|paid|free|abandoned&q=&page=1&page_size=50` (page_size max 200) → `AdminUserPage {items: list[AdminUserRow], total:int, page:int, page_size:int}`.
- `AdminUserRow`:
  ```
  id:str, email:str, lichess_username:str|None, chesscom_username:str|None,
  created_at:datetime, is_verified:bool, is_superuser:bool,
  signup_source:dict|None, is_premium:bool, premium_active:bool, premium_expires_at:datetime|None,
  paid_total_paise:int, payments_paid:int, payments_created:int,
  has_own_api_key:bool, games_count:int, last_synced_at:datetime|None
  ```
- Filters: `paid` = `payments_paid ≥ 1`; `free` = `payments_paid == 0`; `abandoned` = `payments_created ≥ 1 and payments_paid == 0`. `q` = case-insensitive substring on email, lichess_username, chesscom_username. Order `created_at desc`.
- Counts via grouped subqueries (`payments` by user+status, `games` by user, `max(sync_state.last_synced_at)` by user) LEFT JOINed once.

- [ ] **Step 1: Write failing tests:**
  - `test_users_404_non_admin`
  - `test_users_filters` — with Task 1 fixture plus one user who has `created` then `paid`: `filter=paid` → 3 rows; `abandoned` → 1 row (only the created-only user); `free` → admin + created-only user = 2 rows.
  - `test_users_search_case_insensitive` — user with `lichess_username="MagnusFan"` found by `q=magnus`; email partial `q=TEST.COM` matches all.
  - `test_users_counts` — user with 2 games (`make_game`) → `games_count==2`; paid user `paid_total_paise==49900`.
  - `test_users_pagination` — `page_size=2` → `len(items)==2`, `total` = all users; `page_size=500` → 422.
  - `test_users_no_secret_fields` — same string check as Task 1.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement endpoint.
- [ ] **Step 4:** `python -m pytest tests/test_admin.py -v` → PASS; full suite → no new failures.
- [ ] **Step 5:** Commit `feat(admin): paginated user list with payment status`.

### Task 3: Frontend `/admin` page + sidebar link + robots

**Files:**
- Modify: `frontend/src/lib/types.ts` (add `is_superuser: boolean` to `User` if absent; add `AdminSummary`, `AdminUserRow`, `AdminUserPage` mirroring Task 1/2)
- Modify: `frontend/src/lib/api.ts` (add `adminSummary()`, `adminUsers(params)` using `fetchAPI`)
- Create: `frontend/src/app/(app)/admin/page.tsx`
- Modify: `frontend/src/components/Sidebar.tsx` (Admin link only when `user.is_superuser`)
- Modify: `frontend/src/messages/{en,hi,gu}.json` (`nav.admin: "Admin"`)
- Modify: `frontend/src/app/robots.ts` (add `/admin` to `disallow`)
- Test: `frontend/src/__tests__/admin-page.test.tsx`

**Interfaces:**
- Consumes: `GET /api/admin/summary`, `GET /api/admin/users` (shapes above), `api.getMe()` (`lib/api.ts:177`).

Page layout: heading "Admin"; stat tiles row (Users, Signups 7d/30d, Paying now, Paid ever, Revenue ₹, Conversion %, Abandoned checkouts, Own-key users); "Signups by source" table; "Last 8 weeks" table (week of, signups, paid); user table with filter tabs (All/Paid/Free/Abandoned), search box (debounced 300 ms), Prev/Next pager. Row columns: Email, Lichess, Chess.com, Joined (IST), Verified, Source (utm_source ‖ ref ‖ "—"), Premium (Active until <date IST> / Expired / —), Paid ₹, Games, Last sync (IST). Table scrolls horizontally on mobile (`overflow-x-auto`). Follow existing page card/table styling. If `getMe()` returns `is_superuser !== true` or summary returns 404 → render the same "not found" view the app uses for unknown routes (call `notFound()` from `next/navigation` or reuse existing NotFound component — whichever existing pages use).

Hardcoded English strings are fine in this page; if `no-jargon-in-pages.test.ts` scans it and flags terms, exclude `app/(app)/admin` in that test's list with a comment "owner-only admin page".

- [ ] **Step 1: Write failing tests** in `admin-page.test.tsx` (mock `lib/api`):
  - `renders summary tiles` — summary with `revenue_paise: 99800` → text `₹998` visible; `conversion_pct: 50` → `50%`.
  - `renders user rows and filters` — clicking "Paid" calls `adminUsers` with `filter: "paid"`.
  - `shows not found for non-admin` — `getMe` → `is_superuser:false` → `adminSummary` never called.
  - `formats times in IST` — `created_at: "2026-12-06T13:20:47Z"` renders `6 Dec 2026` and `18:50` (or the app's existing IST date helper output — use `lib` helper if one exists, see `__tests__/format-date.test.ts`).
- [ ] **Step 2:** Run `npm --prefix …/frontend test -- admin-page` → FAIL.
- [ ] **Step 3:** Implement types, api, page, sidebar link, messages, robots.
- [ ] **Step 4:** Run admin-page test → PASS; full `npm --prefix …/frontend test` → no new failures; `npm --prefix …/frontend run lint` → no new errors vs baseline; `npm --prefix …/frontend run build` → success.
- [ ] **Step 5:** Commit `feat(web): owner-only admin dashboard page`.
