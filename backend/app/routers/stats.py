from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..auth.deps import current_verified_user
from ..auth.models import User
from ..database import get_db
from ..models import Game, MoveAnalysis, PuzzleProgress
from ..schemas import FocusOut, OverviewStats, RatingEstimate, WeaknessInputs
from ..services.mistake_payload import build_mistakes
from ..services.pattern_engine import PatternEngine
from ..services.puzzle_service import MAX_PUZZLE_CPL

MISTAKE_MIN_CPL = 150
MISTAKE_WINDOWS_DAYS = (7, 30)

router = APIRouter(tags=["stats"])

# Approximate FIDE conversion offsets by platform and time class.
# These are rough community-consensus estimates for players in the 800-1500 range.
FIDE_OFFSETS: dict[tuple[str, str], int] = {
    ("chesscom", "rapid"): -150,
    ("chesscom", "classical"): -100,
    ("chesscom", "blitz"): -200,
    ("chesscom", "bullet"): -250,
    ("chesscom", "daily"): -100,
    ("lichess", "rapid"): -250,
    ("lichess", "classical"): -200,
    ("lichess", "blitz"): -250,
    ("lichess", "bullet"): -300,
    ("lichess", "correspondence"): -200,
}


@router.get("/stats/overview", response_model=OverviewStats)
def get_overview(
    db: Session = Depends(get_db),
    user: User = Depends(current_verified_user),
):
    games = db.query(Game).filter(Game.user_id == user.id).all()
    total = len(games)
    wins = sum(1 for g in games if g.result == "win")
    losses = sum(1 for g in games if g.result == "loss")
    draws = sum(1 for g in games if g.result == "draw")

    platforms: dict[str, int] = {}
    accuracies = []
    rating_history: list[dict] = []

    # Track latest rating per (platform, time_class)
    latest_ratings: dict[tuple[str, str], tuple[int, str]] = {}

    for g in sorted(games, key=lambda x: x.played_at):
        platforms[g.platform] = platforms.get(g.platform, 0) + 1
        acc = g.accuracy if g.accuracy is not None else g.platform_accuracy
        if acc:
            accuracies.append(acc)
        if not g.player_rating:  # 0 = unknown rating (e.g. imported PGN)
            continue
        rating_history.append({
            "date": g.played_at.isoformat(),
            "rating": g.player_rating,
            "platform": g.platform,
            "time_class": g.time_class,
        })
        key = (g.platform, g.time_class)
        latest_ratings[key] = (g.player_rating, g.played_at.isoformat())

    avg_acc = sum(accuracies) / len(accuracies) if accuracies else None

    # Build FIDE estimates
    rating_estimates = []
    for (platform, time_class), (rating, _) in latest_ratings.items():
        offset = FIDE_OFFSETS.get((platform, time_class), -150)
        fide = max(0, rating + offset)
        rating_estimates.append(RatingEstimate(
            platform=platform,
            time_class=time_class,
            current_rating=rating,
            fide_estimate=fide,
        ))

    # Sort: rapid first, then by platform
    order = {"rapid": 0, "classical": 1, "blitz": 2, "bullet": 3, "daily": 4}
    rating_estimates.sort(key=lambda r: (order.get(r.time_class, 9), r.platform))

    return OverviewStats(
        total_games=total,
        wins=wins,
        losses=losses,
        draws=draws,
        platforms=platforms,
        avg_accuracy=avg_acc,
        accuracy_games=len(accuracies),
        rating_history=rating_history,
        rating_estimates=rating_estimates,
    )


def _mistake_of_window(db: Session, user_id, days: int):
    """Worst own move (>= MISTAKE_MIN_CPL, has best move) in games of the last `days`."""
    since = datetime.utcnow() - timedelta(days=days)
    row = (
        db.query(MoveAnalysis.id)
        .join(Game, Game.id == MoveAnalysis.game_id)
        .filter(
            Game.user_id == user_id,
            Game.played_at >= since,
            MoveAnalysis.is_player_move == 1,
            MoveAnalysis.centipawn_loss >= MISTAKE_MIN_CPL,
            MoveAnalysis.centipawn_loss <= MAX_PUZZLE_CPL,  # skip mate-score swings
            MoveAnalysis.best_move_uci.isnot(None),
        )
        .order_by(
            MoveAnalysis.centipawn_loss.desc(),
            Game.played_at.desc(),
            MoveAnalysis.move_number.asc(),
        )
        .first()
    )
    return row[0] if row else None


@router.get("/stats/focus", response_model=FocusOut)
def get_focus(
    db: Session = Depends(get_db),
    user: User = Depends(current_verified_user),
):
    """One request for the dashboard's focus, mistake-of-the-week and puzzles cards."""
    subset = PatternEngine(db, user_id=user.id).generate_focus_subset()
    games_analyzed = subset["games_analyzed"]

    mistake = None
    window = None
    for days in MISTAKE_WINDOWS_DAYS:
        mid = _mistake_of_window(db, user.id, days)
        if mid is not None:
            built = build_mistakes(db, user.id, [mid])
            if built:
                mistake, window = built[0], days
                break

    puzzles_due = (
        db.query(func.count(PuzzleProgress.id))
        .join(MoveAnalysis, PuzzleProgress.move_analysis_id == MoveAnalysis.id)
        .filter(
            PuzzleProgress.user_id == user.id,
            PuzzleProgress.next_review <= datetime.utcnow(),
            MoveAnalysis.centipawn_loss <= MAX_PUZZLE_CPL,
        )
        .scalar()
        or 0
    )

    latest = (
        db.query(Game.id)
        .filter(Game.user_id == user.id)
        .order_by(Game.played_at.desc(), Game.id.desc())
        .first()
    )

    return FocusOut(
        weakness=WeaknessInputs(**subset) if games_analyzed >= 1 else None,
        mistake=mistake,
        mistake_window_days=window,
        puzzles_due=puzzles_due,
        games_analyzed=games_analyzed,
        latest_game_id=latest[0] if latest else None,
    )
