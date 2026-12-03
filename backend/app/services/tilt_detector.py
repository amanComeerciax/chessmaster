import json
from collections import defaultdict
from datetime import datetime, timedelta

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from ..models import Game, MoveAnalysis
from .mistake_payload import build_mistakes

# Personal stop rule tuning.
BASE_MIN_GAMES = 10  # analyzed games needed in the "0 losses before" bucket
BUCKET_MIN_GAMES = 5  # analyzed games needed in a comparison bucket
STOP_MULTIPLIER = 1.5  # per-game big-mistake rate vs base that triggers "stop"
MULTIPLIER_CAP = 3.0  # reported multiplier never exceeds this
WORST_MOVE_MIN_CPL = 150  # a session's worst move must lose at least this much
BIG_MISTAKE_CLASSES = ("blunder", "mistake")
LOSS_BUCKETS = ("0", "1", "2", "3+")


class TiltDetector:
    def __init__(self, db: Session, user_id=None):
        if user_id is None:
            raise ValueError("user_id is required for tenant scoping")
        self.db = db
        self._user_id = user_id

    def analyze(
        self,
        platform: str | None = None,
        time_class: str | None = None,
    ) -> dict:
        q = self.db.query(Game).filter(Game.user_id == self._user_id)
        if platform:
            q = q.filter(Game.platform == platform)
        if time_class:
            q = q.filter(Game.time_class == time_class)
        games = q.order_by(Game.played_at).all()

        if not games:
            return self._empty_report()

        stats = self._game_move_stats(platform, time_class)
        streaks = self._compute_streaks(games)
        blunder_by_streak = self._blunder_rate_by_losing_streak(games, stats)
        by_losses = self._by_losses(games, stats)
        stop = self._stop_rule(by_losses)
        sessions = self._detect_sessions(games)
        session_stats = self._session_performance(sessions, stats)
        rating_drops = self._tilt_rating_drops(games)
        recommendations = self._generate_recommendations(
            blunder_by_streak, session_stats, rating_drops
        )

        return {
            "streaks": streaks,
            "blunder_by_losing_streak": blunder_by_streak,
            "sessions": session_stats,
            "rating_drops": rating_drops,
            "recommendations": recommendations,
            "by_losses": by_losses,
            **stop,
        }

    def _game_move_stats(
        self, platform: str | None, time_class: str | None
    ) -> dict[str, dict[str, int]]:
        """One grouped query: per game_id the player's move, blunder and big-mistake counts."""
        q = (
            self.db.query(
                MoveAnalysis.game_id,
                func.count(MoveAnalysis.id),
                func.sum(case((MoveAnalysis.classification == "blunder", 1), else_=0)),
                func.sum(
                    case(
                        (MoveAnalysis.classification.in_(BIG_MISTAKE_CLASSES), 1),
                        else_=0,
                    )
                ),
            )
            .join(Game, Game.id == MoveAnalysis.game_id)
            .filter(Game.user_id == self._user_id, MoveAnalysis.is_player_move == 1)
        )
        if platform:
            q = q.filter(Game.platform == platform)
        if time_class:
            q = q.filter(Game.time_class == time_class)
        return {
            gid: {"moves": int(n or 0), "blunders": int(b or 0), "big": int(big or 0)}
            for gid, n, b, big in q.group_by(MoveAnalysis.game_id).all()
        }

    def _by_losses(self, games: list[Game], stats: dict) -> list[dict]:
        """Big mistakes per analyzed game after 0 / 1 / 2 / 3+ consecutive losses."""
        acc = {label: {"games": 0, "big": 0} for label in LOSS_BUCKETS}
        run = 0
        for g in games:
            label = str(run) if run < 3 else "3+"
            st = stats.get(g.id)
            if st and st["moves"] >= 1:
                acc[label]["games"] += 1
                acc[label]["big"] += st["big"]
            run = run + 1 if g.result == "loss" else 0
        return [
            {
                "losses_before": label,
                "games": acc[label]["games"],
                "big_mistakes": acc[label]["big"],
                "per_game": round(acc[label]["big"] / acc[label]["games"], 2)
                if acc[label]["games"]
                else 0.0,
            }
            for label in LOSS_BUCKETS
        ]

    @staticmethod
    def _stop_rule(by_losses: list[dict]) -> dict:
        base = by_losses[0]
        base_rate = base["big_mistakes"] / base["games"] if base["games"] else 0.0
        base_ok = base["games"] >= BASE_MIN_GAMES and base_rate > 0
        if not base_ok:
            return {"stop_after": None, "multiplier": None, "tilt_verdict": "not_enough"}
        comparable = False
        for k, b in enumerate(by_losses[1:], start=1):
            if b["games"] < BUCKET_MIN_GAMES:
                continue
            comparable = True
            ratio = (b["big_mistakes"] / b["games"]) / base_rate
            if ratio >= STOP_MULTIPLIER:
                return {
                    "stop_after": k,
                    "multiplier": round(min(ratio, MULTIPLIER_CAP), 1),
                    "tilt_verdict": "stop",
                }
        return {
            "stop_after": None,
            "multiplier": None,
            "tilt_verdict": "no_effect" if comparable else "not_enough",
        }

    def _compute_streaks(self, games: list[Game]) -> dict:
        """Compute win/loss streak statistics."""
        current_streak = 0
        max_win_streak = 0
        max_loss_streak = 0
        win_streaks: list[int] = []
        loss_streaks: list[int] = []
        streak_type = None

        for g in games:
            if g.result == "win":
                if streak_type == "win":
                    current_streak += 1
                else:
                    if streak_type == "loss" and current_streak > 0:
                        loss_streaks.append(current_streak)
                    streak_type = "win"
                    current_streak = 1
            elif g.result == "loss":
                if streak_type == "loss":
                    current_streak += 1
                else:
                    if streak_type == "win" and current_streak > 0:
                        win_streaks.append(current_streak)
                    streak_type = "loss"
                    current_streak = 1
            else:
                # Draw breaks streak
                if streak_type == "win" and current_streak > 0:
                    win_streaks.append(current_streak)
                elif streak_type == "loss" and current_streak > 0:
                    loss_streaks.append(current_streak)
                streak_type = None
                current_streak = 0

        # Close final streak
        if streak_type == "win" and current_streak > 0:
            win_streaks.append(current_streak)
        elif streak_type == "loss" and current_streak > 0:
            loss_streaks.append(current_streak)

        max_win_streak = max(win_streaks) if win_streaks else 0
        max_loss_streak = max(loss_streaks) if loss_streaks else 0
        avg_win_streak = (
            round(sum(win_streaks) / len(win_streaks), 1) if win_streaks else 0
        )
        avg_loss_streak = (
            round(sum(loss_streaks) / len(loss_streaks), 1) if loss_streaks else 0
        )

        return {
            "max_win_streak": max_win_streak,
            "max_loss_streak": max_loss_streak,
            "avg_win_streak": avg_win_streak,
            "avg_loss_streak": avg_loss_streak,
            "total_win_streaks": len(win_streaks),
            "total_loss_streaks": len(loss_streaks),
        }

    def _blunder_rate_by_losing_streak(self, games: list[Game], stats: dict) -> dict:
        """Calculate blunder rate based on how many consecutive losses preceded a game."""
        consecutive_losses = 0
        # Map: consecutive_losses_before -> list of game_ids
        games_by_streak: dict[int, list[str]] = defaultdict(list)

        for g in games:
            games_by_streak[consecutive_losses].append(g.id)
            if g.result == "loss":
                consecutive_losses += 1
            else:
                consecutive_losses = 0

        result = {}
        for streak_len, game_ids in sorted(games_by_streak.items()):
            if streak_len > 5:
                continue  # Cap at 5+ for readability
            total_moves = sum(stats.get(gid, {}).get("moves", 0) for gid in game_ids)
            blunders = sum(stats.get(gid, {}).get("blunders", 0) for gid in game_ids)
            rate = round(blunders / total_moves * 100, 2) if total_moves > 0 else 0.0
            label = f"{streak_len}" if streak_len < 5 else "5+"
            result[label] = {
                "blunder_rate": rate,
                "games": len(game_ids),
                "total_moves": total_moves,
                "blunders": blunders,
            }

        return result

    def _detect_sessions(self, games: list[Game]) -> list[list[Game]]:
        """Group games into sessions (games played within 30 min of each other)."""
        if not games:
            return []

        sessions: list[list[Game]] = [[games[0]]]
        for g in games[1:]:
            prev = sessions[-1][-1]
            gap = (g.played_at - prev.played_at).total_seconds()
            if gap <= 1800:  # 30 minutes
                sessions[-1].append(g)
            else:
                sessions.append([g])

        return sessions

    def _session_performance(self, sessions: list[list[Game]], stats: dict) -> list[dict]:
        """Analyze performance degradation within sessions."""
        session_summaries = []

        for session in sessions:
            if len(session) < 2:
                continue

            games_data = []
            cumulative_losses = 0
            for i, g in enumerate(session):
                st = stats.get(g.id, {})
                total = st.get("moves", 0)
                blunders = st.get("blunders", 0)
                blunder_rate = round(blunders / total * 100, 2) if total > 0 else 0

                if g.result == "loss":
                    cumulative_losses += 1

                games_data.append({
                    "game_id": g.id,
                    "game_number": i + 1,
                    "result": g.result,
                    "rating": g.player_rating or None,  # 0 = unknown
                    "blunder_rate": blunder_rate,
                    "big_mistakes": st.get("big", 0),
                    "cumulative_losses": cumulative_losses,
                })

            rated = [g for g in session if g.player_rating]  # 0 = unknown
            if len(rated) >= 2:
                rating_change = rated[-1].player_rating - rated[0].player_rating
            else:
                rating_change = 0
            wins = sum(1 for g in session if g.result == "win")
            losses = sum(1 for g in session if g.result == "loss")

            session_summaries.append({
                "date": session[0].played_at.isoformat(),
                "game_count": len(session),
                "wins": wins,
                "losses": losses,
                "rating_change": rating_change,
                "games": games_data,
                "worst_move": None,
                "_game_ids": [g.id for g in session],
            })

        # Only return the 20 most recent sessions
        kept = session_summaries[-20:]
        self._attach_worst_moves(kept)
        return kept

    def _attach_worst_moves(self, summaries: list[dict]) -> None:
        """Pick each session's costliest own move (>= 150cp) and build all payloads in one call."""
        game_ids = [gid for s in summaries for gid in s["_game_ids"]]
        rows = []
        if game_ids:
            rows = (
                self.db.query(
                    MoveAnalysis.id,
                    MoveAnalysis.game_id,
                    MoveAnalysis.move_number,
                    MoveAnalysis.centipawn_loss,
                )
                .filter(
                    MoveAnalysis.game_id.in_(game_ids),
                    MoveAnalysis.is_player_move == 1,
                    MoveAnalysis.centipawn_loss >= WORST_MOVE_MIN_CPL,
                )
                .all()
            )
        by_game: dict[str, list] = defaultdict(list)
        for r in rows:
            by_game[r.game_id].append(r)

        picks: list[int | None] = []
        for s in summaries:
            best = None  # (-cpl, game_index, move_number, id)
            for gi, gid in enumerate(s["_game_ids"]):
                for r in by_game.get(gid, ()):
                    key = (-r.centipawn_loss, gi, r.move_number, r.id)
                    if best is None or key < best:
                        best = key
            picks.append(best[3] if best else None)

        built = {
            m.move_analysis_id: m.model_dump(mode="json")
            for m in build_mistakes(self.db, self._user_id, [p for p in picks if p is not None])
        }
        for s, pick in zip(summaries, picks):
            s["worst_move"] = built.get(pick) if pick is not None else None
            del s["_game_ids"]

    def _tilt_rating_drops(self, games: list[Game]) -> list[dict]:
        """Find significant rating drops within a single session."""
        sessions = self._detect_sessions(games)
        drops = []

        for session in sessions:
            if len(session) < 3:
                continue

            rated = [g for g in session if g.player_rating]  # 0 = unknown
            if len(rated) < 2:
                continue

            peak_rating = rated[0].player_rating
            max_drop = 0
            drop_start = rated[0]
            drop_end = rated[0]

            for g in rated:
                if g.player_rating > peak_rating:
                    peak_rating = g.player_rating
                    drop_start = g
                current_drop = peak_rating - g.player_rating
                if current_drop > max_drop:
                    max_drop = current_drop
                    drop_end = g

            if max_drop >= 50:
                losses_in_session = sum(1 for g in session if g.result == "loss")
                drops.append({
                    "date": session[0].played_at.isoformat(),
                    "games_in_session": len(session),
                    "rating_drop": max_drop,
                    "peak_rating": peak_rating,
                    "low_rating": peak_rating - max_drop,
                    "losses": losses_in_session,
                })

        return sorted(drops, key=lambda d: d["rating_drop"], reverse=True)[:10]

    def _generate_recommendations(
        self,
        blunder_by_streak: dict,
        session_stats: list[dict],
        rating_drops: list[dict],
    ) -> list[str]:
        """Generate actionable behavioral recommendations."""
        recs = []

        # Check if blunder rate increases with consecutive losses
        baseline = blunder_by_streak.get("0", {}).get("blunder_rate", 0)
        for streak_len in ["1", "2", "3"]:
            data = blunder_by_streak.get(streak_len, {})
            if data.get("games", 0) >= 5 and data.get("blunder_rate", 0) > baseline * 1.3:
                increase = round(data["blunder_rate"] / baseline, 1) if baseline > 0 else 0
                recs.append(
                    f"After {streak_len} consecutive loss{'es' if streak_len != '1' else ''}, "
                    f"your blunder rate is {data['blunder_rate']}% "
                    f"({increase}x your baseline of {baseline}%). "
                    f"Consider taking a break after {streak_len} loss{'es' if streak_len != '1' else ''}."
                )
                break  # Only show the most relevant threshold

        # Check for long sessions degrading performance
        degrading_sessions = 0
        for s in session_stats:
            if s["game_count"] >= 5 and s["rating_change"] < -30:
                degrading_sessions += 1
        if degrading_sessions >= 3:
            recs.append(
                f"You had {degrading_sessions} sessions with 5+ games that ended with "
                f"significant rating drops. Try limiting sessions to 3-4 games."
            )

        # Check for severe tilt episodes
        if rating_drops:
            worst = rating_drops[0]
            recs.append(
                f"Your worst tilt session dropped {worst['rating_drop']} rating points "
                f"({worst['peak_rating']} to {worst['low_rating']}) in {worst['games_in_session']} games. "
                f"Set a hard stop-loss rule: quit after losing {min(3, worst['losses'])} games."
            )

        if not recs:
            recs.append(
                "Your tilt patterns look manageable. Keep monitoring your streaks "
                "and take breaks when you notice frustration building."
            )

        return recs

    def _empty_report(self) -> dict:
        return {
            "streaks": {
                "max_win_streak": 0, "max_loss_streak": 0,
                "avg_win_streak": 0, "avg_loss_streak": 0,
                "total_win_streaks": 0, "total_loss_streaks": 0,
            },
            "blunder_by_losing_streak": {},
            "sessions": [],
            "rating_drops": [],
            "recommendations": ["Sync and analyze your games to see tilt data."],
            "by_losses": [
                {"losses_before": label, "games": 0, "big_mistakes": 0, "per_game": 0.0}
                for label in LOSS_BUCKETS
            ],
            "stop_after": None,
            "multiplier": None,
            "tilt_verdict": "not_enough",
        }
