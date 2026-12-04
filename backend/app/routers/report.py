import asyncio
import json
from datetime import datetime, timedelta

from fastapi import APIRouter, Body, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth.deps import current_verified_user
from ..auth.models import User
from ..config import settings
from ..database import SessionLocal, get_db
from ..models import Report
from ..schemas import MistakeOut, ReportOut, ReportPriorityOut
from ..services.notify import notify_error
from ..services.report_generator import ReportGenerator, normalize_locale

router = APIRouter(tags=["report"])


def _reports_used_last_30d(db: Session, user_id) -> int:
    """Successful reports a user generated in the rolling 30-day window.
    A Report row only exists on success, so failed runs don't consume quota."""
    cutoff = datetime.utcnow() - timedelta(days=30)
    return (
        db.query(Report)
        .filter(Report.user_id == user_id, Report.generated_at >= cutoff)
        .count()
    )

# Per-user report-generation status keyed by str(user_id).
# NOTE: in-memory and process-local. Under a multi-worker deployment
# (e.g. gunicorn --workers > 1) each worker has its own copy, so a user
# may POST /report/generate on one worker and read idle status from another.
# Fine for single-worker dev/staging; move to a shared store (Redis/DB) for scale-out.
_report_status: dict[str, dict] = {}


class ReportGenerateIn(BaseModel):
    locale: str | None = None


async def _run_report_generation(user_id: str, locale: str = "en"):
    _report_status[user_id] = {"status": "generating", "error": None}
    db = SessionLocal()
    try:
        generator = ReportGenerator(db, user_id=user_id, locale=locale)
        await generator.generate()
        _report_status[user_id]["status"] = "done"
    except Exception as e:
        _report_status[user_id]["status"] = "error"
        _report_status[user_id]["error"] = "Report generation failed. Please try again later."
        notify_error(
            f"report:{type(e).__name__}",
            f"AI report generation failed: user={user_id} {repr(e)[:500]}",
        )
    finally:
        db.close()


@router.post("/report/generate")
async def generate_report(
    body: ReportGenerateIn | None = Body(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(current_verified_user),
):
    user_key = str(user.id)
    if _report_status.get(user_key, {}).get("status") == "generating":
        return {"message": "Report generation already in progress"}

    quota = settings.report_monthly_quota
    if quota > 0:
        used = _reports_used_last_30d(db, user.id)
        if used >= quota:
            return {
                "message": (
                    f"You've used all {quota} AI Coach reports for this month. "
                    "Your quota resets on a rolling 30-day basis."
                ),
                "quota_exceeded": True,
                "used": used,
                "limit": quota,
            }

    locale = normalize_locale(body.locale if body else None)
    asyncio.ensure_future(_run_report_generation(user_key, locale))
    return {"message": "Report generation started"}


@router.get("/report/quota")
def get_report_quota(
    db: Session = Depends(get_db),
    user: User = Depends(current_verified_user),
):
    """AI Coach usage against the free-tier cap (0 limit = unlimited)."""
    limit = settings.report_monthly_quota
    used = _reports_used_last_30d(db, user.id)
    return {
        "used": used,
        "limit": limit,
        "remaining": None if limit == 0 else max(0, limit - used),
        "unlimited": limit == 0,
    }


@router.get("/report/status")
def get_report_status(user: User = Depends(current_verified_user)):
    user_key = str(user.id)
    return _report_status.get(user_key, {"status": "idle", "error": None})


def _mistake_or_none(raw) -> MistakeOut | None:
    if not isinstance(raw, dict):
        return None
    try:
        return MistakeOut.model_validate(raw)
    except Exception:
        return None


def _report_out(report: Report) -> ReportOut:
    """Build ReportOut from one row only; old/malformed rows degrade to empty extras."""
    try:
        data = json.loads(report.report_json)
    except (TypeError, ValueError):
        data = {}
    if not isinstance(data, dict):
        data = {}

    # id (str) -> MistakeOut, from the examples stored in this same row.
    positions: dict[str, MistakeOut] = {}
    candidates = list(data.get("example_positions") or []) if isinstance(
        data.get("example_positions"), list
    ) else []
    motif_map = data.get("motif_examples")
    if isinstance(motif_map, dict):
        candidates += list(motif_map.values())
    for raw in candidates:
        m = _mistake_or_none(raw)
        if m is not None:
            positions.setdefault(str(m.move_analysis_id), m)

    priorities: list[ReportPriorityOut] = []
    raw_priorities = data.get("priorities")
    if isinstance(raw_priorities, list):
        for p in raw_priorities:
            if not isinstance(p, dict):
                continue
            try:
                eid = p.get("example_move_analysis_id")
                priorities.append(
                    ReportPriorityOut(
                        title=p["title"],
                        why=p["why"],
                        action_key=p["action_key"],
                        example=positions.get(str(eid)) if eid is not None else None,
                    )
                )
            except Exception:
                continue

    locale = data.get("locale")
    return ReportOut(
        id=report.id,
        generated_at=report.generated_at,
        games_count=report.games_count,
        report_text=report.report_text,
        report_json=data,
        priorities=priorities,
        locale=locale if isinstance(locale, str) and locale else "en",
        positions=positions,
    )


@router.get("/report/latest", response_model=ReportOut | None)
def get_latest_report(
    db: Session = Depends(get_db),
    user: User = Depends(current_verified_user),
):
    report = (
        db.query(Report)
        .filter(Report.user_id == user.id)
        .order_by(Report.generated_at.desc())
        .first()
    )
    if not report:
        return None
    return _report_out(report)
