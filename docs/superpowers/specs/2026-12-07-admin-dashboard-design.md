# Admin dashboard — design (short)

Date: 2026-12-07. Status: awaiting Udit's approval.

## Intent
Udit (sole owner) wants one private page to answer two questions: **who paid**, and **how the business is going**. Read-only. No one else ever sees it.

## Goals
- Business numbers at a glance: total users, signups (7d / 30d), paying users (active premium), revenue (sum of `paid` payments, ₹), signup→paid conversion %, abandoned checkouts (`created` orders never paid), signups by source.
- Searchable user table: email, Lichess / Chess.com usernames, signup date, email verified, signup source, premium status + expiry, total paid (₹), # payments, has-own-API-key (bool), # games, last sync.
- Filters: all / paid / free / abandoned checkout. Search by email or username. Paginated.

## Non-goals
- No admin actions (grant premium, delete user, edit). Later request if wanted.
- No charts library; plain numbers + simple tables. A signups-per-week list is enough for trend.
- No "last login / active users" metric — not tracked today; last game sync is the stand-in.
- No hi/gu translation — owner-only page, English (my call).

## Anti-goals (failure even if it works)
- Any non-admin can reach the data (API must 404 for non-superusers, not just hide the nav link).
- The encrypted Anthropic key or verification code hash leaves the server. Only `has_own_api_key` bool.
- Page is slow or N+1 over all users (use aggregate SQL / grouped subqueries).
- Admin page indexed or linked publicly (robots disallow `/admin`, no nav link for others).

## Approaches considered
| | Approach | Verdict |
|---|---|---|
| A | Custom `/admin` page in Next.js + FastAPI `/api/admin/*` gated by `is_superuser` | **Picked by Udit.** Reuses auth, no new infra, exactly the numbers needed |
| B | sqladmin plugged into FastAPI | Raw tables only, editable live data, separate login |
| C | Metabase on the DB | Extra heavy container on the Oracle VM, ops overhead, overkill for one viewer |

## Design (decided)
- **Access:** `users.is_superuser` (column already exists via fastapi-users; nothing uses it yet). New dependency `current_superuser = fastapi_users.current_user(active=True, superuser=True)` — but return **404** not 403 for non-admins so the route's existence isn't advertised. Udit's account flagged via one-off SQL on prod (needs Udit OK at deploy).
- **Backend:** new `backend/app/routers/admin.py`, prefix `/api/admin`:
  - `GET /api/admin/summary` → business numbers above + signups-by-source (group by `signup_source->>'utm_source'` else `ref` else "direct/unknown") + last 8 weeks signups/paid counts.
  - `GET /api/admin/users?filter=&q=&page=&page_size=` → paginated rows above, newest first.
  - Pydantic response models with explicit fields (no ORM dump) so secrets can't leak.
- **Frontend:** `frontend/src/app/(app)/admin/page.tsx`. Reads `is_superuser` from `/api/users/me` (already in `UserRead`); non-admin → Next `notFound()`-style "not found" view. Admin nav link shown only when `is_superuser`. Add `/admin` to robots disallow.
- **Tests:** pytest — non-admin gets 404 on both endpoints; admin sees correct aggregates on fixture data; response never contains key/hash fields. Jest — page renders summary + table from mocked API; hidden for non-admin.

## Left to the builder
- Exact SQL shape (keep it to a few aggregate queries), pagination size (default 50), table styling (follow existing page components / wood palette), money formatting (₹ from paise, `en-IN`).

## Notes
- fastapi-users' built-in superuser routes (`GET/PATCH/DELETE /api/users/{id}`) become usable by Udit once flagged. Acceptable; not exposed in UI.
- All times shown in IST.
