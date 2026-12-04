import json

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..auth.deps import current_verified_user
from ..auth.models import User
from ..database import get_db
from ..models import AnalysisJob, Game, MoveAnalysis
from ..schemas import GameDetail, GameSummary, MoveAnalysisOut

router = APIRouter(tags=["games"])

# A game is "worth a look" when the player's own evaluation swung this far.
# Evals are player-POV centipawns, so +300 is about a clean piece ahead.
THREW_WIN_PEAK_CP = 300
COMEBACK_TROUGH_CP = -300


def _acc(g) -> tuple[float | None, str | None]:
    """Prefer our own accuracy; fall back to the platform's."""
    if g.accuracy is not None:
        return g.accuracy, "chessint"
    if g.platform_accuracy is not None:
        return g.platform_accuracy, "platform"
    return None, None


def _review_flag(result: str, peak: float | None, trough: float | None):
    if result == "loss" and peak is not None and peak >= THREW_WIN_PEAK_CP:
        return "threw_win"
    if result == "win" and trough is not None and trough <= COMEBACK_TROUGH_CP:
        return "comeback"
    return None


@router.get("/games", response_model=list[GameSummary])
def list_games(
    platform: str | None = None,
    time_class: str | None = None,
    result: str | None = None,
    opening: str | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(current_verified_user),
):
    q = db.query(Game).filter(Game.user_id == user.id)
    if platform:
        q = q.filter(Game.platform == platform)
    if time_class:
        q = q.filter(Game.time_class == time_class)
    if result:
        q = q.filter(Game.result == result)
    if opening:
        q = q.filter(Game.opening_eco == opening)

    q = q.order_by(Game.played_at.desc())
    games = q.offset((page - 1) * per_page).limit(per_page).all()

    page_ids = [g.id for g in games]
    analyzed_ids: set[str] = set()
    swings: dict[str, tuple[float | None, float | None]] = {}
    if page_ids:
        analyzed_ids = {
            row.game_id
            for row in db.query(AnalysisJob.game_id)
            .filter(AnalysisJob.status == "completed")
            .filter(AnalysisJob.user_id == user.id)
            .filter(AnalysisJob.game_id.in_(page_ids))
            .all()
        }
        # One grouped query for the whole page (constant in the number of games).
        swings = {
            row.game_id: (row.peak, row.trough)
            for row in db.query(
                MoveAnalysis.game_id,
                func.max(MoveAnalysis.eval_before).label("peak"),
                func.min(MoveAnalysis.eval_before).label("trough"),
            )
            .filter(MoveAnalysis.game_id.in_(page_ids))
            .filter(MoveAnalysis.is_player_move == 1)
            .group_by(MoveAnalysis.game_id)
            .all()
        }

    result_list = []
    for g in games:
        opponent = g.black_username if g.player_color == "white" else g.white_username
        result_list.append(
            GameSummary(
                id=g.id,
                platform=g.platform,
                player_color=g.player_color,
                time_class=g.time_class,
                result=g.result,
                result_detail=g.result_detail,
                player_rating=g.player_rating,
                opponent_rating=g.opponent_rating,
                opponent_name=opponent,
                opening_eco=g.opening_eco,
                opening_name=g.opening_name,
                num_moves=g.num_moves,
                played_at=g.played_at,
                platform_accuracy=g.platform_accuracy,
                accuracy=_acc(g)[0],
                accuracy_source=_acc(g)[1],
                is_analyzed=g.id in analyzed_ids,
                review_flag=_review_flag(g.result, *swings.get(g.id, (None, None))),
            )
        )
    return result_list


@router.get("/games/{game_id}", response_model=GameDetail)
def get_game(
    game_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(current_verified_user),
):
    g = db.query(Game).filter(Game.id == game_id).first()
    # 404 for missing games AND games owned by another user (no info leak)
    if not g or g.user_id != user.id:
        raise HTTPException(404, "Game not found")

    opponent = g.black_username if g.player_color == "white" else g.white_username
    moves_raw = (
        db.query(MoveAnalysis)
        .filter(MoveAnalysis.game_id == game_id)
        .order_by(MoveAnalysis.move_number)
        .all()
    )

    moves = []
    for m in moves_raw:
        motifs = json.loads(m.tactical_motifs) if m.tactical_motifs else None
        moves.append(
            MoveAnalysisOut(
                move_number=m.move_number,
                is_player_move=bool(m.is_player_move),
                fen_before=m.fen_before,
                move_uci=m.move_uci,
                move_san=m.move_san,
                eval_before=m.eval_before,
                eval_after=m.eval_after,
                best_move_uci=m.best_move_uci,
                best_move_san=m.best_move_san,
                centipawn_loss=m.centipawn_loss,
                classification=m.classification,
                game_phase=m.game_phase,
                time_remaining=m.time_remaining,
                tactical_motifs=motifs,
            )
        )

    return GameDetail(
        id=g.id,
        platform=g.platform,
        pgn=g.pgn,
        player_color=g.player_color,
        time_class=g.time_class,
        result=g.result,
        player_rating=g.player_rating,
        opponent_rating=g.opponent_rating,
        opponent_name=opponent,
        opening_eco=g.opening_eco,
        opening_name=g.opening_name,
        played_at=g.played_at,
        accuracy=_acc(g)[0],
        accuracy_source=_acc(g)[1],
        moves=moves,
    )
