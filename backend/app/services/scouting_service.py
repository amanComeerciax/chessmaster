from collections import Counter, defaultdict
from datetime import datetime
from uuid import UUID

import httpx
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import Game
from .chesscom_client import ChessComClient
from .lichess_client import LichessClient
from .opening_service import _sample_moves_san

MIN_RECORD_GAMES = 3
AVOID_FREQUENCY_PCT = 10
AVOID_SCORE_PCT = 45


def _played_at(g: dict) -> datetime:
    return g.get("played_at") or datetime.min


class ScoutingService:
    def __init__(self, db: Session, user_id: UUID | None = None):
        if user_id is None:
            raise ValueError("user_id is required (fail-closed: cannot scope cross-reference queries)")
        self.db = db
        self.user_id = user_id
        self._chesscom = ChessComClient()
        self._lichess = LichessClient()

    async def scout_opponent(
        self,
        opponent_username: str,
        platform: str,
        max_games: int = 100,
    ) -> dict:
        """Fetch opponent's recent games and cross-reference with user's data."""
        # Fetch opponent games
        client = self._chesscom if platform == "chesscom" else self._lichess
        try:
            opp_games = await client.fetch_recent_games(opponent_username, max_games)
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 404:
                return self._empty_report(opponent_username, platform, status="not_found")
            raise
        except httpx.RequestError:
            return self._empty_report(opponent_username, platform, status="unavailable")

        if not opp_games:
            return self._empty_report(opponent_username, platform)

        # Build opponent profile
        opponent_profile = self._build_profile(opp_games, opponent_username, platform)
        white_openings = self._opening_breakdown(opp_games, "white")
        black_openings = self._opening_breakdown(opp_games, "black")

        # One grouped query serves the cross-reference and the colour-correct records.
        ecos = {o["eco"] for o in white_openings + black_openings}
        records = self._user_records(ecos)

        # Opponent White -> you were Black, and vice versa.
        self._attach_records(white_openings, "black", records)
        self._attach_records(black_openings, "white", records)

        cross_ref = {
            "your_record_vs_their_white_openings": self._cross_reference(white_openings, records),
            "your_record_vs_their_black_openings": self._cross_reference(black_openings, records),
        }

        # Generate recommendations
        recommendations = self._generate_recommendations(
            white_openings, black_openings, cross_ref, opponent_profile
        )

        return {
            "status": "ok",
            "opponent": opponent_profile,
            "opponent_white_openings": white_openings,
            "opponent_black_openings": black_openings,
            "cross_reference": cross_ref,
            "recommendations": recommendations,
            "first_moves": {"white": self._first_moves(opp_games)},
            "plan": {
                "as_white": self._plan_for(black_openings),
                "as_black": self._plan_for(white_openings),
            },
        }

    def _build_profile(self, games: list[dict], username: str, platform: str) -> dict:
        """Build summary profile of the opponent."""
        white_games = [g for g in games if g["player_color"] == "white"]
        black_games = [g for g in games if g["player_color"] == "black"]

        white_wins = sum(1 for g in white_games if g["result"] == "win")
        black_wins = sum(1 for g in black_games if g["result"] == "win")

        # Legacy rating (first game in fetch order) is kept as-is.
        rating = games[0]["player_rating"] if games else 0
        latest = max(games, key=_played_at) if games else None

        # Favorite time class
        tc_counts = Counter(g["time_class"] for g in games if g["time_class"])
        favorite_tc = tc_counts.most_common(1)[0][0] if tc_counts else ""

        return {
            "username": username,
            "platform": platform,
            "games_analyzed": len(games),
            "rating": rating,
            "latest_rating": latest["player_rating"] if latest else None,
            "white_win_rate": round(white_wins / len(white_games) * 100, 1) if white_games else 0,
            "black_win_rate": round(black_wins / len(black_games) * 100, 1) if black_games else 0,
            "favorite_time_class": favorite_tc,
        }

    def _opening_breakdown(self, games: list[dict], color: str) -> list[dict]:
        """Break down openings for a given color."""
        color_games = [g for g in games if g["player_color"] == color]
        if not color_games:
            return []

        openings: dict[str, dict] = defaultdict(
            lambda: {"eco": "", "name": "", "games": 0, "wins": 0, "losses": 0, "draws": 0}
        )
        latest_game: dict[str, dict] = {}

        for g in color_games:
            eco = g.get("opening_eco")
            if not eco:
                continue
            o = openings[eco]
            o["eco"] = eco
            o["name"] = g.get("opening_name") or eco
            o["games"] += 1
            if eco not in latest_game or _played_at(g) > _played_at(latest_game[eco]):
                latest_game[eco] = g
            if g["result"] == "win":
                o["wins"] += 1
            elif g["result"] == "loss":
                o["losses"] += 1
            else:
                o["draws"] += 1

        total = len(color_games)
        result = []
        for o in sorted(openings.values(), key=lambda x: x["games"], reverse=True):
            o["frequency_pct"] = round(o["games"] / total * 100, 1)
            o["total_games"] = total
            o["sample_moves_san"] = _sample_moves_san(latest_game[o["eco"]].get("pgn"))
            result.append(o)

        return result[:10]  # Top 10 openings

    def _user_records(self, ecos: set[str]) -> dict[tuple[str, str], dict[str, int]]:
        """The user's results per (eco, colour) in ONE grouped query."""
        if not ecos:
            return {}
        rows = (
            self.db.query(
                Game.opening_eco, Game.player_color, Game.result, func.count(Game.id)
            )
            .filter(Game.user_id == self.user_id, Game.opening_eco.in_(ecos))
            .group_by(Game.opening_eco, Game.player_color, Game.result)
            .all()
        )
        records: dict[tuple[str, str], dict[str, int]] = defaultdict(
            lambda: {"win": 0, "loss": 0, "draw": 0}
        )
        for eco, color, result, n in rows:
            bucket = result if result in ("win", "loss") else "draw"
            records[(eco, color)][bucket] += n
        return records

    @staticmethod
    def _score_record(wins: int, draws: int, losses: int) -> dict:
        games = wins + draws + losses
        score = round((wins + draws / 2) / games * 100, 1) if games >= MIN_RECORD_GAMES else None
        return {"games": games, "wins": wins, "draws": draws, "losses": losses, "score_pct": score}

    def _attach_records(self, openings: list[dict], your_color: str, records: dict) -> None:
        for o in openings:
            r = records.get((o["eco"], your_color), {"win": 0, "loss": 0, "draw": 0})
            o["your_record"] = self._score_record(r["win"], r["draw"], r["loss"])

    def _cross_reference(self, opponent_openings: list[dict], records: dict | None = None) -> list[dict]:
        """Cross-reference opponent's openings with user's game history (either colour)."""
        if records is None:
            records = self._user_records({o["eco"] for o in opponent_openings})
        results = []
        for opp_opening in opponent_openings:
            eco = opp_opening["eco"]
            wins = sum(records.get((eco, c), {}).get("win", 0) for c in ("white", "black"))
            total = sum(sum(records.get((eco, c), {}).values()) for c in ("white", "black"))
            win_rate = round(wins / total * 100, 1) if total else None

            results.append({
                "eco": eco,
                "name": opp_opening["name"],
                "opponent_plays_pct": opp_opening["frequency_pct"],
                "your_games": total,
                "your_win_rate": win_rate,
            })

        return results

    @staticmethod
    def _plan_for(openings: list[dict]) -> dict:
        """avoid = most frequent opening you score poorly against; else expect the most frequent."""
        if not openings:
            return {"kind": "none", "eco": "", "name": ""}
        for o in openings:
            rec = o.get("your_record") or {}
            score = rec.get("score_pct")
            if (
                o["frequency_pct"] >= AVOID_FREQUENCY_PCT
                and rec.get("games", 0) >= MIN_RECORD_GAMES
                and score is not None
                and score < AVOID_SCORE_PCT
            ):
                return {"kind": "avoid", "eco": o["eco"], "name": o["name"]}
        top = openings[0]
        return {"kind": "expect", "eco": top["eco"], "name": top["name"]}

    @staticmethod
    def _first_moves(games: list[dict]) -> list[dict]:
        """Top 3 first moves from the opponent's White games (needs PGN)."""
        counts: Counter = Counter()
        for g in games:
            if g["player_color"] != "white":
                continue
            moves = _sample_moves_san(g.get("pgn"), 1)
            if moves:
                counts[moves[0]] += 1
        total = sum(counts.values())
        return [
            {"move": m, "games": n, "pct": round(n / total * 100, 1)}
            for m, n in counts.most_common(3)
        ]

    def _generate_recommendations(
        self,
        white_openings: list[dict],
        black_openings: list[dict],
        cross_ref: dict,
        profile: dict,
    ) -> list[str]:
        """Generate actionable pre-game recommendations."""
        recs = []

        # Describe opponent's main opening tendencies
        if black_openings:
            top = black_openings[0]
            recs.append(
                f"As black, opponent favors {top['name']} ({top['eco']}) — "
                f"played in {top['frequency_pct']}% of games "
                f"({top['wins']}W/{top['losses']}L/{top['draws']}D)."
            )
        if white_openings:
            top = white_openings[0]
            recs.append(
                f"As white, opponent favors {top['name']} ({top['eco']}) — "
                f"played in {top['frequency_pct']}% of games "
                f"({top['wins']}W/{top['losses']}L/{top['draws']}D)."
            )

        # Check opponent's openings as black vs user's performance
        for entry in cross_ref.get("your_record_vs_their_black_openings", []):
            if entry["opponent_plays_pct"] >= 10 and entry["your_games"] >= 2:
                if entry["your_win_rate"] is not None and entry["your_win_rate"] < 45:
                    eco = entry["eco"]
                    if eco.startswith(("B", "C")):
                        recs.append(
                            f"You win only {entry['your_win_rate']}% against {entry['name']} ({eco}), "
                            f"which this opponent plays in {entry['opponent_plays_pct']}% of games as black. "
                            f"Consider playing 1.d4 instead of 1.e4."
                        )
                    elif eco.startswith(("D", "E")):
                        recs.append(
                            f"You win only {entry['your_win_rate']}% against {entry['name']} ({eco}), "
                            f"which this opponent plays in {entry['opponent_plays_pct']}% of games as black. "
                            f"Consider playing 1.e4 instead of 1.d4."
                        )
                    else:
                        recs.append(
                            f"You win only {entry['your_win_rate']}% against {entry['name']} ({eco}), "
                            f"which this opponent plays in {entry['opponent_plays_pct']}% of games as black. "
                            f"Prepare an alternative."
                        )
                    break

        # Check opponent's openings as white vs user's performance
        for entry in cross_ref.get("your_record_vs_their_white_openings", []):
            if entry["opponent_plays_pct"] >= 10 and entry["your_games"] >= 2:
                if entry["your_win_rate"] is not None and entry["your_win_rate"] < 45:
                    recs.append(
                        f"You win only {entry['your_win_rate']}% against {entry['name']} ({entry['eco']}), "
                        f"which this opponent plays in {entry['opponent_plays_pct']}% of games as white. "
                        f"Prepare a specific defense."
                    )
                    break

        # Highlight user's strengths
        for entry in cross_ref.get("your_record_vs_their_black_openings", []):
            if entry["your_games"] >= 2 and entry["your_win_rate"] is not None and entry["your_win_rate"] >= 55:
                if entry["opponent_plays_pct"] >= 10:
                    recs.append(
                        f"You perform well against {entry['name']} ({entry['eco']}) "
                        f"with a {entry['your_win_rate']}% win rate — "
                        f"try to steer into this opening."
                    )
                    break

        for entry in cross_ref.get("your_record_vs_their_white_openings", []):
            if entry["your_games"] >= 2 and entry["your_win_rate"] is not None and entry["your_win_rate"] >= 55:
                if entry["opponent_plays_pct"] >= 10:
                    recs.append(
                        f"You handle {entry['name']} ({entry['eco']}) well "
                        f"({entry['your_win_rate']}% win rate) — you should be comfortable here."
                    )
                    break

        # Highlight openings user has no experience with
        no_exp = []
        for side in ("your_record_vs_their_black_openings", "your_record_vs_their_white_openings"):
            for entry in cross_ref.get(side, []):
                if entry["your_games"] == 0 and entry["opponent_plays_pct"] >= 10:
                    no_exp.append(f"{entry['name']} ({entry['eco']})")
        if no_exp:
            recs.append(
                f"You have no experience against: {', '.join(no_exp[:3])}. "
                f"Consider studying these lines before the game."
            )

        # Color strength comparison
        white_wr = profile.get("white_win_rate", 0)
        black_wr = profile.get("black_win_rate", 0)
        if white_wr > black_wr + 8:
            recs.append(
                f"Opponent is stronger as white ({white_wr}%) than black ({black_wr}%). "
                f"Try to get white if possible."
            )
        elif black_wr > white_wr + 8:
            recs.append(
                f"Opponent is stronger as black ({black_wr}%) than white ({white_wr}%). "
                f"Try to get black to neutralize their advantage."
            )

        # Opponent's weakest opening (lowest win rate with enough games)
        for openings, color_label in [(white_openings, "white"), (black_openings, "black")]:
            for o in openings:
                if o["games"] >= 3:
                    opp_wr = round(o["wins"] / o["games"] * 100, 1) if o["games"] > 0 else 0
                    if opp_wr < 35:
                        recs.append(
                            f"Opponent struggles with {o['name']} ({o['eco']}) as {color_label} — "
                            f"only {opp_wr}% win rate in {o['games']} games. Exploit this."
                        )
                        break

        return recs

    def _empty_report(self, username: str, platform: str, status: str = "no_games") -> dict:
        if status == "unavailable":
            message = f"Could not reach {platform} right now. Try again in a moment."
        elif status == "not_found":
            message = f"User '{username}' not found on {platform}."
        else:
            message = "No games found for this opponent."
        none_plan = {"kind": "none", "eco": "", "name": ""}
        return {
            "status": status,
            "opponent": {
                "username": username,
                "platform": platform,
                "games_analyzed": 0,
                "rating": 0,
                "latest_rating": None,
                "white_win_rate": 0,
                "black_win_rate": 0,
                "favorite_time_class": "",
            },
            "opponent_white_openings": [],
            "opponent_black_openings": [],
            "cross_reference": {
                "your_record_vs_their_white_openings": [],
                "your_record_vs_their_black_openings": [],
            },
            "recommendations": [message],
            "first_moves": {"white": []},
            "plan": {"as_white": dict(none_plan), "as_black": dict(none_plan)},
        }
