import json
from collections import defaultdict

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from ..models import Game, MoveAnalysis
from .mistake_payload import build_mistakes

# Checkmate is encoded as ±10000, so a move into/out of mate yields a
# centipawn_loss in the thousands. Cap it for averages so a handful of mate
# swings don't make phase/opening CPL meaningless (e.g. "endgame 420 CPL").
CPL_CAP = 1000
# Worst-blunder examples exclude mate-score swings entirely so the AI report
# shows real, learnable tactics rather than "CPL: 20000".
MAX_EXAMPLE_CPL = 2000
# Prefer examples where the position was still roughly balanced (centipawns).
EXAMPLE_EVAL_WINDOW = 300

# Row-wise clamp of centipawn_loss, portable across Postgres and the SQLite
# test DB (func.least is Postgres-only).
_CAPPED_CPL = case(
    (MoveAnalysis.centipawn_loss > CPL_CAP, CPL_CAP),
    else_=MoveAnalysis.centipawn_loss,
)


class PatternEngine:
    def __init__(self, db: Session, user_id=None):
        if user_id is None:
            raise ValueError("user_id is required for tenant scoping")
        self.db = db
        self._user_id = user_id
        self._platform: str | None = None
        self._time_class: str | None = None

    def generate_report(
        self,
        platform: str | None = None,
        time_class: str | None = None,
    ) -> dict:
        self._platform = platform
        self._time_class = time_class
        """Aggregate analysis across all games to find recurring patterns."""
        return {
            "opening_stats": self._opening_stats(),
            "worst_openings": self._worst_openings(),
            "phase_accuracy": self._phase_accuracy(),
            "phase_blunder_rate": self._phase_blunder_rate(),
            "missed_tactics": self._missed_tactics(),
            "blunder_rate_normal": self._blunder_rate_by_time(trouble=False),
            "blunder_rate_time_trouble": self._blunder_rate_by_time(trouble=True),
            "white_stats": self._color_stats("white"),
            "black_stats": self._color_stats("black"),
            "endgame_conversion_rate": self._endgame_conversion(),
            "blunder_by_move_bucket": self._blunder_by_move_bucket(),
            "example_positions": self._worst_blunders(),
            "motif_examples": self._motif_examples(),
            "games_analyzed": self._games_analyzed(),
        }

    def generate_focus_subset(self) -> dict:
        """Cheap subset of generate_report: only what the frontend weakness
        headline selector reads (skips openings, examples, buckets)."""
        self._platform = None
        self._time_class = None
        return {
            "phase_accuracy": self._phase_accuracy(),
            "missed_tactics": self._missed_tactics(),
            "blunder_rate_normal": self._blunder_rate_by_time(trouble=False),
            "blunder_rate_time_trouble": self._blunder_rate_by_time(trouble=True),
            "white_stats": self._color_stats("white"),
            "black_stats": self._color_stats("black"),
            "endgame_conversion_rate": self._endgame_conversion(),
            "games_analyzed": self._games_analyzed(),
        }

    def _base_game_query(self):
        """Return a Game query pre-filtered by the authenticated user (always applied)."""
        return self.db.query(Game).filter(Game.user_id == self._user_id)

    def _filtered_game_ids(self) -> list[str]:
        """Return game IDs matching user/platform/time_class filters. user_id is always applied."""
        q = self.db.query(Game.id).filter(Game.user_id == self._user_id)
        if self._platform:
            q = q.filter(Game.platform == self._platform)
        if self._time_class:
            q = q.filter(Game.time_class == self._time_class)
        return [gid for (gid,) in q.all()]

    def _apply_move_filter(self, query):
        """Apply game-level filters to a MoveAnalysis query."""
        game_ids = self._filtered_game_ids()
        return query.filter(MoveAnalysis.game_id.in_(game_ids))

    def _opening_stats(self) -> list[dict]:
        """Win/loss/draw and avg CPL per opening."""
        q = self._base_game_query().filter(Game.opening_eco.isnot(None))
        if self._platform:
            q = q.filter(Game.platform == self._platform)
        if self._time_class:
            q = q.filter(Game.time_class == self._time_class)
        games = q.all()
        openings: dict[str, dict] = defaultdict(
            lambda: {"eco": "", "name": "", "games": 0, "wins": 0, "losses": 0, "draws": 0, "total_cpl": 0, "cpl_count": 0}
        )

        for g in games:
            key = g.opening_eco
            o = openings[key]
            o["eco"] = g.opening_eco
            o["name"] = g.opening_name or g.opening_eco
            o["games"] += 1
            if g.result == "win":
                o["wins"] += 1
            elif g.result == "loss":
                o["losses"] += 1
            else:
                o["draws"] += 1

        # Add avg CPL from move analyses (opening phase only)
        for eco, o in openings.items():
            game_ids = [g.id for g in games if g.opening_eco == eco]
            if game_ids:
                avg_cpl = (
                    self.db.query(func.avg(_CAPPED_CPL))
                    .filter(
                        MoveAnalysis.game_id.in_(game_ids),
                        MoveAnalysis.is_player_move == 1,
                        MoveAnalysis.game_phase == "opening",
                    )
                    .scalar()
                )
                o["avg_cpl"] = round(avg_cpl, 1) if avg_cpl else None

        result = sorted(openings.values(), key=lambda x: x["games"], reverse=True)
        return result

    def _worst_openings(self) -> list[dict]:
        """Openings with worst win rate (min 3 games)."""
        stats = self._opening_stats()
        filtered = [o for o in stats if o["games"] >= 3]
        for o in filtered:
            o["win_rate"] = o["wins"] / o["games"] if o["games"] > 0 else 0
        return sorted(filtered, key=lambda x: x["win_rate"])[:5]

    def _phase_accuracy(self) -> dict[str, float]:
        """Average centipawn loss per game phase."""
        result = {}
        for phase in ("opening", "middlegame", "endgame"):
            q = self.db.query(func.avg(_CAPPED_CPL)).filter(
                MoveAnalysis.is_player_move == 1,
                MoveAnalysis.game_phase == phase,
            )
            avg = self._apply_move_filter(q).scalar()
            result[phase] = round(float(avg), 1) if avg else 0.0
        return result

    def _phase_blunder_rate(self) -> dict[str, float]:
        """Blunders per player move per game phase."""
        result = {}
        for phase in ("opening", "middlegame", "endgame"):
            q_total = self.db.query(func.count(MoveAnalysis.id)).filter(
                MoveAnalysis.is_player_move == 1,
                MoveAnalysis.game_phase == phase,
            )
            total = self._apply_move_filter(q_total).scalar() or 0
            q_blunders = self.db.query(func.count(MoveAnalysis.id)).filter(
                MoveAnalysis.is_player_move == 1,
                MoveAnalysis.game_phase == phase,
                MoveAnalysis.classification == "blunder",
            )
            blunders = self._apply_move_filter(q_blunders).scalar() or 0
            result[phase] = round(blunders / total * 100, 2) if total > 0 else 0.0
        return result

    def _missed_tactics(self) -> dict[str, int]:
        """Count of missed tactical motifs across all games."""
        q = self.db.query(MoveAnalysis.tactical_motifs).filter(
            MoveAnalysis.is_player_move == 1,
            MoveAnalysis.tactical_motifs.isnot(None),
            MoveAnalysis.classification.in_(("blunder", "mistake")),
        )
        rows = self._apply_move_filter(q).all()
        counts: dict[str, int] = defaultdict(int)
        for (motifs_json,) in rows:
            if motifs_json:
                for motif in json.loads(motifs_json):
                    counts[motif] += 1
        return dict(counts)

    def _blunder_rate_by_time(self, trouble: bool) -> float:
        """Blunder rate in time trouble (<60s) vs normal time."""
        if trouble:
            condition = MoveAnalysis.time_remaining < 60
        else:
            condition = MoveAnalysis.time_remaining >= 60

        q_total = self.db.query(func.count(MoveAnalysis.id)).filter(
            MoveAnalysis.is_player_move == 1,
            MoveAnalysis.time_remaining.isnot(None),
            condition,
        )
        total = self._apply_move_filter(q_total).scalar() or 0
        q_blunders = self.db.query(func.count(MoveAnalysis.id)).filter(
            MoveAnalysis.is_player_move == 1,
            MoveAnalysis.time_remaining.isnot(None),
            condition,
            MoveAnalysis.classification == "blunder",
        )
        blunders = self._apply_move_filter(q_blunders).scalar() or 0
        return round(blunders / total * 100, 2) if total > 0 else 0.0

    def _color_stats(self, color: str) -> dict[str, float]:
        """Win rate and avg CPL for a specific color."""
        q = self._base_game_query().filter(Game.player_color == color)
        if self._platform:
            q = q.filter(Game.platform == self._platform)
        if self._time_class:
            q = q.filter(Game.time_class == self._time_class)
        games = q.all()
        total = len(games)
        if total == 0:
            return {"win_rate": 0, "avg_cpl": 0, "games": 0}

        wins = sum(1 for g in games if g.result == "win")
        game_ids = [g.id for g in games]

        avg_cpl = (
            self.db.query(func.avg(_CAPPED_CPL))
            .filter(
                MoveAnalysis.game_id.in_(game_ids),
                MoveAnalysis.is_player_move == 1,
            )
            .scalar()
        )

        return {
            "win_rate": round(wins / total * 100, 1),
            "avg_cpl": round(float(avg_cpl), 1) if avg_cpl else 0,
            "games": total,
        }

    def _endgame_conversion(self) -> float:
        """Percentage of games where player had advantage entering endgame and won."""
        # Find games that have endgame moves
        q = self.db.query(MoveAnalysis.game_id).filter(
            MoveAnalysis.game_phase == "endgame",
            MoveAnalysis.is_player_move == 1,
        )
        endgame_games = self._apply_move_filter(q).distinct().all()

        won_from_advantage = 0
        had_advantage = 0

        for (game_id,) in endgame_games:
            # Find the first endgame move's eval
            first_endgame = (
                self.db.query(MoveAnalysis)
                .filter(
                    MoveAnalysis.game_id == game_id,
                    MoveAnalysis.game_phase == "endgame",
                    MoveAnalysis.is_player_move == 1,
                )
                .order_by(MoveAnalysis.move_number)
                .first()
            )

            if first_endgame and first_endgame.eval_before and first_endgame.eval_before >= 200:
                had_advantage += 1
                game = self.db.query(Game).filter(Game.id == game_id, Game.user_id == self._user_id).first()
                if game and game.result == "win":
                    won_from_advantage += 1

        return round(won_from_advantage / had_advantage * 100, 1) if had_advantage > 0 else 0.0

    def _blunder_by_move_bucket(self) -> dict[str, float]:
        """Blunder rate by move number ranges."""
        buckets = {
            "1-10": (0, 20),      # ply 0-19
            "11-20": (20, 40),
            "21-30": (40, 60),
            "31-40": (60, 80),
            "41+": (80, 999),
        }
        result = {}
        for label, (ply_start, ply_end) in buckets.items():
            q_total = self.db.query(func.count(MoveAnalysis.id)).filter(
                MoveAnalysis.is_player_move == 1,
                MoveAnalysis.move_number >= ply_start,
                MoveAnalysis.move_number < ply_end,
            )
            total = self._apply_move_filter(q_total).scalar() or 0
            q_blunders = self.db.query(func.count(MoveAnalysis.id)).filter(
                MoveAnalysis.is_player_move == 1,
                MoveAnalysis.move_number >= ply_start,
                MoveAnalysis.move_number < ply_end,
                MoveAnalysis.classification == "blunder",
            )
            blunders = self._apply_move_filter(q_blunders).scalar() or 0
            result[label] = round(blunders / total * 100, 2) if total > 0 else 0.0
        return result

    def _worst_blunders(self, limit: int = 10) -> list[dict]:
        """Get the worst blunders as example positions."""
        q = self.db.query(MoveAnalysis).filter(
            MoveAnalysis.is_player_move == 1,
            MoveAnalysis.classification == "blunder",
            MoveAnalysis.best_move_san.isnot(None),
            MoveAnalysis.move_san != MoveAnalysis.best_move_san,
            # Exclude mate-score swings — real tactics, not "CPL 20000" examples
            MoveAnalysis.centipawn_loss <= MAX_EXAMPLE_CPL,
        )
        # Prefer still-playable positions (eval within ±3 pawns) with detected motifs.
        playable = q.filter(
            MoveAnalysis.eval_before.isnot(None),
            MoveAnalysis.eval_before >= -EXAMPLE_EVAL_WINDOW,
            MoveAnalysis.eval_before <= EXAMPLE_EVAL_WINDOW,
        )
        ordered = (
            self._apply_move_filter(playable)
            .order_by(
                case((MoveAnalysis.tactical_motifs.isnot(None), 1), else_=0).desc(),
                MoveAnalysis.centipawn_loss.desc(),
            )
            .limit(limit)
            .all()
        )
        blunders = ordered
        if len(blunders) < min(limit, 3):
            # Fallback: too few playable examples, use worst blunders overall.
            seen = {b.id for b in blunders}
            extra = (
                self._apply_move_filter(q)
                .order_by(MoveAnalysis.centipawn_loss.desc())
                .limit(limit)
                .all()
            )
            blunders = blunders + [b for b in extra if b.id not in seen]
            blunders = blunders[:limit]

        mistakes = {
            m.move_analysis_id: m
            for m in build_mistakes(self.db, self._user_id, [b.id for b in blunders])
        }
        examples = []
        for b in blunders:
            m = mistakes.get(b.id)
            if m is None:
                continue
            parts = (b.fen_before or "").split()
            side = {"w": "White", "b": "Black"}.get(parts[1] if len(parts) > 1 else "", None)
            try:
                fullmove = int(parts[5])
            except (IndexError, ValueError):
                fullmove = (b.move_number + 1) // 2
            payload = m.model_dump(mode="json")
            # Legacy keys (additive; removed in phase 17). Consumed by the AI coach prompt.
            payload.update({
                "side_to_move": side,
                "fullmove": fullmove,
                "fen": b.fen_before,
                "player_move": b.move_san,
                "best_move": b.best_move_san,
                "opponent": m.opponent or "",
                "date": m.played_at.isoformat() if m.played_at else "",
            })
            examples.append(payload)
        return examples

    def _motif_examples(self) -> dict[str, dict]:
        """One representative MistakeOut per motif present in missed_tactics."""
        q = self.db.query(MoveAnalysis).filter(
            MoveAnalysis.is_player_move == 1,
            MoveAnalysis.tactical_motifs.isnot(None),
            MoveAnalysis.classification.in_(("blunder", "mistake")),
        )
        rows = self._apply_move_filter(q).all()

        def playable(r: MoveAnalysis) -> bool:
            return (
                r.eval_before is not None
                and -EXAMPLE_EVAL_WINDOW <= r.eval_before <= EXAMPLE_EVAL_WINDOW
                and (r.centipawn_loss or 0) <= MAX_EXAMPLE_CPL
            )

        best: dict[str, MoveAnalysis] = {}
        for r in rows:
            if not r.tactical_motifs:
                continue
            for motif in json.loads(r.tactical_motifs):
                cur = best.get(motif)
                if cur is None:
                    best[motif] = r
                    continue
                # Rank: playable first, then highest centipawn_loss.
                if (playable(r), r.centipawn_loss or 0) > (playable(cur), cur.centipawn_loss or 0):
                    best[motif] = r

        ids = list({r.id for r in best.values()})
        built = {m.move_analysis_id: m for m in build_mistakes(self.db, self._user_id, ids)}
        return {
            motif: built[r.id].model_dump(mode="json")
            for motif, r in best.items()
            if r.id in built
        }

    def _games_analyzed(self) -> int:
        """Count of the user's filtered games having at least one MoveAnalysis row."""
        game_ids = self._filtered_game_ids()
        if not game_ids:
            return 0
        return (
            self.db.query(func.count(func.distinct(MoveAnalysis.game_id)))
            .filter(MoveAnalysis.game_id.in_(game_ids))
            .scalar()
            or 0
        )
