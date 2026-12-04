"""Tests for the rating predictor outlook and phase trends."""

import random
from datetime import datetime, timedelta

from sqlalchemy import event

from app.services.rating_predictor import RatingPredictor

from .conftest import TEST_USER_ID, make_game, make_move_analysis

import uuid

OTHER_USER = uuid.UUID("00000000-0000-0000-0000-0000000000aa")
NOW = datetime(2026, 6, 1)
END = datetime(2026, 5, 31)


def _series(db, ratings, *, prefix="s", platform="chesscom", time_class="rapid",
            user_id=TEST_USER_ID, every=1.5, end=END):
    """One game per `every` days ending at `end`; ratings oldest first."""
    n = len(ratings)
    for i, r in enumerate(ratings):
        make_game(
            db,
            id=f"{prefix}{i}",
            platform_id=f"{prefix}{i}",
            player_rating=r,
            played_at=end - timedelta(days=every * (n - 1 - i)),
            platform=platform,
            time_class=time_class,
            user_id=user_id,
        )


def _outlook(db, **kw):
    return RatingPredictor(db, user_id=TEST_USER_ID).get_prediction(now=NOW, **kw)


class TestPool:
    def test_picks_pool_with_most_games(self, db):
        _series(db, [1000 + i for i in range(10)], prefix="a",
                platform="lichess", time_class="blitz")
        _series(db, [1800 + i for i in range(30)], prefix="b",
                platform="chesscom", time_class="rapid")
        o = _outlook(db)["outlook"]
        assert o["pool"] == {"platform": "chesscom", "time_class": "rapid"}
        assert o["games"] == 30
        assert o["current_rating"] == 1829

    def test_tie_goes_to_latest_game(self, db):
        _series(db, [1000 + i for i in range(6)], prefix="a", platform="lichess",
                time_class="blitz", end=END - timedelta(days=20))
        _series(db, [1500 + i for i in range(6)], prefix="b", end=END)
        o = _outlook(db)["outlook"]
        assert o["pool"]["platform"] == "chesscom"

    def test_filters_respected(self, db):
        _series(db, [1000 + i for i in range(10)], prefix="a", platform="lichess",
                time_class="blitz")
        _series(db, [1800 + i for i in range(30)], prefix="b")
        o = _outlook(db, platform="lichess")["outlook"]
        assert o["pool"]["platform"] == "lichess"

    def test_other_user_excluded(self, db):
        _series(db, [1800 + i for i in range(40)], prefix="o", user_id=OTHER_USER)
        _series(db, [1000 + i for i in range(10)], prefix="m")
        o = _outlook(db)["outlook"]
        assert o["games"] == 10
        assert o["current_rating"] == 1009

    def test_no_games_outlook_none(self, db):
        r = _outlook(db)
        assert r["outlook"] is None
        assert r["phase_trends"] == []
        assert r["stuck_phase"] is None


class TestVerdicts:
    def test_on_track_with_milestone(self, db):
        # +4/game, 1.5d apart -> ~80/month, clean line
        _series(db, [1000 + 4 * i for i in range(60)])
        o = _outlook(db)["outlook"]
        assert o["verdict"] == "on_track"
        assert o["rate_per_month"] >= 5
        assert o["rate_low"] > 0
        assert o["rate_high"] >= o["rate_per_month"] >= o["rate_low"]
        m = o["next_milestone"]
        assert m["target_rating"] == 1300
        assert m["date_early"] <= m["projected_date"] <= m["date_late"]
        assert m["projected_date"] > NOW.strftime("%Y-%m-%d")

    def test_falling(self, db):
        _series(db, [1500 - 4 * i for i in range(60)])
        o = _outlook(db)["outlook"]
        assert o["verdict"] == "falling"
        assert o["next_milestone"] is None

    def test_noise_is_flat(self, db):
        rng = random.Random(7)
        _series(db, [1200 + rng.randint(-60, 60) for _ in range(60)])
        o = _outlook(db)["outlook"]
        assert o["verdict"] == "flat"
        assert o["next_milestone"] is None

    def test_thin_data_not_enough(self, db):
        _series(db, [1000, 1010, 1020])
        r = _outlook(db)
        o = r["outlook"]
        assert o["verdict"] == "not_enough"
        assert o["rate_per_month"] is None
        assert o["rate_low"] is None
        assert o["projection"] == []
        assert o["next_milestone"] is None

    def test_stale_pool_gives_no_forecast(self, db):
        _series(db, [1000 + 4 * i for i in range(60)], end=NOW - timedelta(days=90))
        o = _outlook(db)["outlook"]
        assert o["stale"] is True
        assert o["verdict"] == "not_enough"
        assert o["rate_per_month"] is None and o["rate_low"] is None
        assert o["rate_high"] is None
        assert o["next_milestone"] is None
        assert o["projection"] == []
        assert o["history"]

    def test_fresh_pool_not_stale(self, db):
        _series(db, [1000 + 4 * i for i in range(60)], end=NOW - timedelta(days=60))
        assert _outlook(db)["outlook"]["stale"] is False

    def test_five_weeks_not_enough(self, db):
        # 30 games over ~5 weeks: enough games and days, but under 6 weekly points
        _series(db, [1000 + 4 * i for i in range(30)], every=1.0)
        assert _outlook(db)["outlook"]["verdict"] == "not_enough"

    def test_short_span_not_enough(self, db):
        _series(db, [1000 + i for i in range(30)], every=0.5)  # 14.5 days
        assert _outlook(db)["outlook"]["verdict"] == "not_enough"

    def test_date_late_null_when_far(self, db):
        # slow noisy climb: central milestone within 12 months, pessimistic edge beyond
        rng = random.Random(20)
        _series(db, [round(1000 + 0.5 * i + rng.randint(-60, 60)) for i in range(120)])
        o = _outlook(db)["outlook"]
        assert o["verdict"] == "on_track"
        m = o["next_milestone"]
        assert m["date_late"] is None
        assert m["date_early"] < m["projected_date"]


class TestProjection:
    def test_cone_widens_and_history(self, db):
        rng = random.Random(1)
        _series(db, [1000 + 3 * i + rng.randint(-12, 12) for i in range(60)])
        o = _outlook(db)["outlook"]
        p = o["projection"]
        assert len(p) == 7
        assert p[0]["rating"] == p[0]["low"] == p[0]["high"] == o["current_rating"]
        widths = [x["high"] - x["low"] for x in p]
        assert widths == sorted(widths) and widths[-1] > widths[0]
        assert len(o["history"]) >= 4
        assert all(x["rating"] >= 100 for x in p)

    def test_projection_clamped(self, db):
        _series(db, [400 - 6 * i for i in range(60)])
        o = _outlook(db)["outlook"]
        assert min(x["low"] for x in o["projection"]) >= 100


class TestLegacy:
    def test_legacy_keys_unchanged(self, db):
        _series(db, [1000 + 4 * i for i in range(30)])
        r = _outlook(db)
        for k in ("trajectory", "milestones", "weakness_trends",
                  "monthly_performance", "recommendations"):
            assert k in r
        assert r["trajectory"]["games_played"] == 30
        assert r["trajectory"]["current_rating"] == 1116


def _moves(db, game_id, phase, cpl, count):
    for i in range(count):
        make_move_analysis(db, game_id=game_id, move_number=_moves.n,
                           game_phase=phase, centipawn_loss=cpl)
        _moves.n += 1


_moves.n = 0


class TestPhaseTrends:
    def _setup(self, db):
        # recent game (day 0) and prior game (day -90) in one pool
        make_game(db, id="r", platform_id="r", player_rating=1200,
                  played_at=END, user_id=TEST_USER_ID)
        make_game(db, id="p", platform_id="p", player_rating=1190,
                  played_at=END - timedelta(days=90), user_id=TEST_USER_ID)

    def test_all_four_values_and_stuck(self, db):
        self._setup(db)
        _moves(db, "p", "opening", 50, 120)
        _moves(db, "r", "opening", 30, 120)       # -40% improving
        _moves(db, "p", "middlegame", 50, 120)
        _moves(db, "r", "middlegame", 80, 120)    # +60% slipping
        _moves(db, "p", "endgame", 50, 120)
        _moves(db, "r", "endgame", 52, 120)       # +4% steady
        r = _outlook(db)
        t = {x["phase"]: x for x in r["phase_trends"]}
        assert t["opening"]["trend"] == "improving"
        assert t["middlegame"]["trend"] == "slipping"
        assert t["endgame"]["trend"] == "steady"
        assert t["opening"]["recent_moves"] == 120
        assert r["stuck_phase"] == "middlegame"

    def test_not_enough_and_no_stuck(self, db):
        self._setup(db)
        _moves(db, "p", "opening", 50, 120)
        _moves(db, "r", "opening", 50, 20)
        r = _outlook(db)
        assert [x["trend"] for x in r["phase_trends"]] == ["not_enough"] * 3
        assert r["stuck_phase"] is None

    def test_cpl_capped(self, db):
        self._setup(db)
        _moves(db, "p", "endgame", 100, 120)
        _moves(db, "r", "endgame", 100000, 120)  # capped to 500 -> still slipping
        t = {x["phase"]: x for x in _outlook(db)["phase_trends"]}
        assert t["endgame"]["trend"] == "slipping"

    def test_other_user_moves_excluded(self, db):
        self._setup(db)
        make_game(db, id="x", platform_id="x", player_rating=1500,
                  played_at=END, user_id=OTHER_USER)
        _moves(db, "x", "opening", 10, 500)
        t = {x["phase"]: x for x in _outlook(db)["phase_trends"]}
        assert t["opening"]["recent_moves"] == 0

    def test_query_count_constant(self, db):
        def count():
            stmts = []

            def hook(conn, cursor, statement, *a):
                stmts.append(statement)

            eng = db.get_bind()
            event.listen(eng, "before_cursor_execute", hook)
            try:
                _outlook(db)
            finally:
                event.remove(eng, "before_cursor_execute", hook)
            return len(stmts)

        _series(db, [1000 + i for i in range(10)], prefix="a")
        c1 = count()
        _series(db, [1100 + i for i in range(40)], prefix="b",
                end=END - timedelta(days=100))
        assert c1 == count()


class TestPoolConsistentNumbers:
    def test_monthly_and_win_rate_only_count_the_pool(self, db):
        _series(db, [1000 + i for i in range(10)], prefix="a",
                platform="lichess", time_class="blitz")
        _series(db, [1800 + i for i in range(30)], prefix="b",
                platform="chesscom", time_class="rapid")
        o = _outlook(db)["outlook"]
        assert sum(m["games"] for m in o["monthly"]) == 30
        assert all(m["avg_rating"] >= 1800 for m in o["monthly"])
        assert o["recent_win_rate"] == 100.0

    def test_win_rate_null_under_five_games(self, db):
        _series(db, [1500, 1501, 1502])
        assert _outlook(db)["outlook"]["recent_win_rate"] is None
