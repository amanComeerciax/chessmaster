"""Owner-only, read-only business dashboard endpoints (404 for non-superusers).

Users live in the async session; payments/games/sync_state are read through the
sync session (same DB in prod). Aggregates are grouped queries, merged in Python
by user id — no per-user queries.
"""

from datetime import date, datetime, timedelta
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from ..auth.deps import require_admin
from ..auth.models import User
from ..database import get_async_db, get_db
from ..models import Game, Payment, SyncState

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])


class SourceRow(BaseModel):
    source: str
    signups: int
    paid: int


class WeekRow(BaseModel):
    week_start: date
    signups: int
    paid: int


class AdminSummary(BaseModel):
    total_users: int
    verified_users: int
    signups_7d: int
    signups_30d: int
    paying_users_active: int
    paying_users_ever: int
    revenue_paise: int
    currency: str
    conversion_pct: float
    abandoned_checkouts: int
    byok_users: int
    signups_by_source: list[SourceRow]
    weekly: list[WeekRow]


class AdminUserRow(BaseModel):
    id: str
    email: str
    lichess_username: str | None
    chesscom_username: str | None
    created_at: datetime
    is_verified: bool
    is_superuser: bool
    signup_source: dict | None
    is_premium: bool
    premium_active: bool
    premium_expires_at: datetime | None
    paid_total_paise: int
    payments_paid: int
    payments_created: int
    has_own_api_key: bool
    games_count: int
    last_synced_at: datetime | None


class AdminUserPage(BaseModel):
    items: list[AdminUserRow]
    total: int
    page: int
    page_size: int


def _source_bucket(src: dict | None) -> str:
    if not src:
        return "unknown"
    utm = src.get("utm_source")
    if isinstance(utm, str) and utm.strip():
        return utm.strip()
    ref = src.get("ref")
    if isinstance(ref, str) and ref.strip():
        ref = ref.strip()
        host = urlparse(ref).netloc if "//" in ref else ref
        return host or "unknown"
    return "unknown"


def _payment_aggregates(db: Session) -> dict:
    """user_id(str) -> {paid, created, paid_total}; one grouped query."""
    rows = db.execute(
        select(
            Payment.user_id,
            Payment.status,
            func.count(Payment.id),
            func.coalesce(func.sum(Payment.amount_paise), 0),
        ).group_by(Payment.user_id, Payment.status)
    ).all()
    agg: dict[str, dict] = {}
    for uid, status, cnt, total in rows:
        a = agg.setdefault(str(uid), {"paid": 0, "created": 0, "paid_total": 0})
        if status == "paid":
            a["paid"] += cnt
            a["paid_total"] += int(total)
        elif status == "created":
            a["created"] += cnt
    return agg


def _week_start(d: date) -> date:
    return d - timedelta(days=d.weekday())


@router.get("/summary", response_model=AdminSummary)
async def summary(
    adb: AsyncSession = Depends(get_async_db),
    db: Session = Depends(get_db),
) -> AdminSummary:
    now = datetime.utcnow()
    users = (
        await adb.execute(
            select(
                User.id,
                User.created_at,
                User.is_verified,
                User.is_premium,
                User.premium_expires_at,
                User.signup_source,
                User.own_anthropic_api_key_encrypted,
            )
        )
    ).all()
    agg = _payment_aggregates(db)
    currency = db.execute(
        select(Payment.currency).where(Payment.status == "paid").limit(1)
    ).scalar() or "INR"

    total = len(users)
    verified = signups_7d = signups_30d = active = ever = abandoned = byok = 0
    revenue = 0
    sources: dict[str, list[int]] = {}
    this_week = _week_start(now.date())
    weeks = [this_week - timedelta(weeks=i) for i in range(7, -1, -1)]
    weekly: dict[date, list[int]] = {w: [0, 0] for w in weeks}

    for uid, created, is_verified, is_premium, expires, src, key in users:
        a = agg.get(str(uid), {"paid": 0, "created": 0, "paid_total": 0})
        paid_flag = a["paid"] >= 1
        if is_verified:
            verified += 1
        if byok_flag := bool(key):
            byok += 1
        if created and created >= now - timedelta(days=7):
            signups_7d += 1
        if created and created >= now - timedelta(days=30):
            signups_30d += 1
        if paid_flag:
            ever += 1
            revenue += a["paid_total"]
            if is_premium and (expires is None or expires > now):
                active += 1
        elif a["created"] >= 1:
            abandoned += 1
        bucket = sources.setdefault(_source_bucket(src), [0, 0])
        bucket[0] += 1
        bucket[1] += int(paid_flag)
        if created:
            w = _week_start(created.date())
            if w in weekly:
                weekly[w][0] += 1
                weekly[w][1] += int(paid_flag)

    return AdminSummary(
        total_users=total,
        verified_users=verified,
        signups_7d=signups_7d,
        signups_30d=signups_30d,
        paying_users_active=active,
        paying_users_ever=ever,
        revenue_paise=revenue,
        currency=currency,
        conversion_pct=round(ever / total * 100, 1) if total else 0.0,
        abandoned_checkouts=abandoned,
        byok_users=byok,
        signups_by_source=[
            SourceRow(source=s, signups=v[0], paid=v[1])
            for s, v in sorted(sources.items(), key=lambda kv: (-kv[1][0], kv[0]))
        ],
        weekly=[WeekRow(week_start=w, signups=v[0], paid=v[1]) for w, v in weekly.items()],
    )


@router.get("/users", response_model=AdminUserPage)
async def users(
    filter: str = Query("all", pattern="^(all|paid|free|abandoned)$"),
    q: str = "",
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    adb: AsyncSession = Depends(get_async_db),
    db: Session = Depends(get_db),
) -> AdminUserPage:
    agg = _payment_aggregates(db)
    paid_ids = [uid for uid, a in agg.items() if a["paid"] >= 1]
    abandoned_ids = [uid for uid, a in agg.items() if a["created"] >= 1 and a["paid"] == 0]

    stmt = select(User)
    if filter == "paid":
        stmt = stmt.where(User.id.in_(_as_uuids(paid_ids)))
    elif filter == "free":
        stmt = stmt.where(User.id.notin_(_as_uuids(paid_ids)))
    elif filter == "abandoned":
        stmt = stmt.where(User.id.in_(_as_uuids(abandoned_ids)))
    term = q.strip().lower()
    if term:
        like = f"%{term}%"
        stmt = stmt.where(
            or_(
                func.lower(User.email).like(like),
                func.lower(User.lichess_username).like(like),
                func.lower(User.chesscom_username).like(like),
            )
        )

    total = (await adb.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one()
    rows = (
        await adb.execute(
            stmt.order_by(User.created_at.desc(), User.email)
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).scalars().all()

    page_ids = [u.id for u in rows]
    games: dict[str, int] = {}
    synced: dict[str, datetime | None] = {}
    if page_ids:
        games = {
            str(uid): n
            for uid, n in db.execute(
                select(Game.user_id, func.count(Game.id))
                .where(Game.user_id.in_(page_ids))
                .group_by(Game.user_id)
            ).all()
        }
        synced = {
            str(uid): ts
            for uid, ts in db.execute(
                select(SyncState.user_id, func.max(SyncState.last_synced_at))
                .where(SyncState.user_id.in_(page_ids))
                .group_by(SyncState.user_id)
            ).all()
        }

    items = []
    for u in rows:
        a = agg.get(str(u.id), {"paid": 0, "created": 0, "paid_total": 0})
        items.append(
            AdminUserRow(
                id=str(u.id),
                email=u.email,
                lichess_username=u.lichess_username,
                chesscom_username=u.chesscom_username,
                created_at=u.created_at,
                is_verified=u.is_verified,
                is_superuser=u.is_superuser,
                signup_source=u.signup_source,
                is_premium=u.is_premium,
                premium_active=u.premium_active,
                premium_expires_at=u.premium_expires_at,
                paid_total_paise=a["paid_total"],
                payments_paid=a["paid"],
                payments_created=a["created"],
                has_own_api_key=u.has_own_api_key,
                games_count=games.get(str(u.id), 0),
                last_synced_at=synced.get(str(u.id)),
            )
        )
    return AdminUserPage(items=items, total=total, page=page, page_size=page_size)


def _as_uuids(ids: list[str]) -> list:
    import uuid

    return [uuid.UUID(i) for i in ids]
