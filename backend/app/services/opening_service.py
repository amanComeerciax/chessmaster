import io

import chess.pgn
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import Game, MoveAnalysis
from .mistake_payload import build_mistakes

SAMPLE_PLIES = 8
FIRST_MISTAKE_MIN_CPL = 50.0


def _sample_moves_san(pgn: str | None, plies: int = SAMPLE_PLIES) -> list[str]:
    """First `plies` SAN moves of a PGN; whatever parses, never raises."""
    if not pgn:
        return []
    try:
        game = chess.pgn.read_game(io.StringIO(pgn))
        if game is None:
            return []
        board = game.board()
        out: list[str] = []
        for move in game.mainline_moves():
            if len(out) >= plies:
                break
            out.append(board.san(move))
            board.push(move)
        return out
    except Exception:
        return []


class OpeningService:
    def __init__(self, db: Session, user_id=None):
        if user_id is None:
            raise ValueError("user_id is required for tenant scoping")
        self.db = db
        self._user_id = user_id

    def get_tree(
        self,
        platform: str | None = None,
        time_class: str | None = None,
    ) -> list[dict]:
        """Personal opening tree: one row per (ECO, colour played)."""
        filters = [Game.opening_eco.isnot(None), Game.user_id == self._user_id]
        if platform:
            filters.append(Game.platform == platform)
        if time_class:
            filters.append(Game.time_class == time_class)

        games = (
            self.db.query(
                Game.id,
                Game.opening_eco,
                Game.opening_name,
                Game.player_color,
                Game.result,
                Game.played_at,
            )
            .filter(*filters)
            .all()
        )
        if not games:
            return []

        game_ids_sq = self.db.query(Game.id).filter(*filters).scalar_subquery()

        tree: dict[tuple, dict] = {}
        game_key: dict[str, tuple] = {}
        latest: dict[tuple, tuple] = {}  # key -> (played_at, game_id)
        for g in games:
            key = (g.opening_eco, g.player_color)
            game_key[g.id] = key
            node = tree.get(key)
            if node is None:
                node = tree[key] = {
                    "eco": g.opening_eco,
                    "name": g.opening_name or g.opening_eco,
                    "color": g.player_color,
                    "games": 0,
                    "wins": 0,
                    "losses": 0,
                    "draws": 0,
                }
            node["games"] += 1
            if g.result == "win":
                node["wins"] += 1
            elif g.result == "loss":
                node["losses"] += 1
            else:
                node["draws"] += 1
            if key not in latest or g.played_at > latest[key][0]:
                latest[key] = (g.played_at, g.id)

        # PGN only for each row's most recent game: one extra query.
        latest_ids = {gid for _, gid in latest.values()}
        pgn_by_id = dict(
            self.db.query(Game.id, Game.pgn).filter(Game.id.in_(latest_ids)).all()
        )

        # avg CPL: one grouped query over the player's moves, aggregated per row.
        sums: dict[tuple, list[float]] = {key: [0.0, 0] for key in tree}
        per_game = (
            self.db.query(
                MoveAnalysis.game_id,
                func.sum(MoveAnalysis.centipawn_loss),
                func.count(MoveAnalysis.id),
            )
            .filter(MoveAnalysis.game_id.in_(game_ids_sq), MoveAnalysis.is_player_move == 1)
            .group_by(MoveAnalysis.game_id)
            .all()
        )
        for gid, total, cnt in per_game:
            acc = sums[game_key[gid]]
            acc[0] += float(total or 0)
            acc[1] += cnt

        # First-mistake candidates: one query, picked per row in Python.
        cands = (
            self.db.query(
                MoveAnalysis.id,
                MoveAnalysis.game_id,
                MoveAnalysis.move_number,
                MoveAnalysis.centipawn_loss,
            )
            .filter(
                MoveAnalysis.game_id.in_(game_ids_sq),
                MoveAnalysis.is_player_move == 1,
                MoveAnalysis.game_phase == "opening",
                MoveAnalysis.centipawn_loss >= FIRST_MISTAKE_MIN_CPL,
            )
            .all()
        )
        best: dict[tuple, tuple] = {}  # key -> (-cpl, move_number, id)
        for mid, gid, mn, cpl in cands:
            key = game_key[gid]
            cand = (-float(cpl), mn, mid)
            if key not in best or cand < best[key]:
                best[key] = cand

        keys_with_mistake = [k for k in tree if k in best]
        built = build_mistakes(
            self.db, self._user_id, [best[k][2] for k in keys_with_mistake]
        )
        built_by_id = {m.move_analysis_id: m for m in built}

        for key, node in tree.items():
            total, cnt = sums[key]
            avg_cpl = total / cnt if cnt else None
            node["avg_cpl"] = round(avg_cpl, 1) if avg_cpl else None
            node["sample_moves_san"] = _sample_moves_san(pgn_by_id.get(latest[key][1]))
            mistake = built_by_id.get(best[key][2]) if key in best else None
            node["first_mistake"] = mistake.model_dump(mode="json") if mistake else None

        return sorted(tree.values(), key=lambda x: x["games"], reverse=True)
