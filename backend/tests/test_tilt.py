"""Tests for Tilt & Streak Detection feature."""

from datetime import datetime, timedelta

from app.services.tilt_detector import TiltDetector

from .conftest import TEST_USER_ID, make_blunder, make_game, make_move_analysis


class TestStreaks:
    def test_empty_games(self, db):
        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert report["streaks"]["max_win_streak"] == 0
        assert report["streaks"]["max_loss_streak"] == 0

    def test_win_streak(self, db):
        base = datetime(2025, 6, 1, 10, 0)
        for i in range(5):
            make_game(db, id=f"g{i}", platform_id=f"g{i}", result="win",
                      played_at=base + timedelta(minutes=i * 10))

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert report["streaks"]["max_win_streak"] == 5

    def test_loss_streak(self, db):
        base = datetime(2025, 6, 1, 10, 0)
        for i in range(4):
            make_game(db, id=f"g{i}", platform_id=f"g{i}", result="loss",
                      played_at=base + timedelta(minutes=i * 10))

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert report["streaks"]["max_loss_streak"] == 4

    def test_mixed_streaks(self, db):
        base = datetime(2025, 6, 1, 10, 0)
        results = ["win", "win", "win", "loss", "loss", "win"]
        for i, r in enumerate(results):
            make_game(db, id=f"g{i}", platform_id=f"g{i}", result=r,
                      played_at=base + timedelta(minutes=i * 10))

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert report["streaks"]["max_win_streak"] == 3
        assert report["streaks"]["max_loss_streak"] == 2

    def test_draw_breaks_streak(self, db):
        base = datetime(2025, 6, 1, 10, 0)
        results = ["win", "win", "draw", "win"]
        for i, r in enumerate(results):
            make_game(db, id=f"g{i}", platform_id=f"g{i}", result=r,
                      played_at=base + timedelta(minutes=i * 10))

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert report["streaks"]["max_win_streak"] == 2


class TestBlunderByStreak:
    def test_blunder_rate_increases_with_losses(self, db):
        base = datetime(2025, 6, 1, 10, 0)

        # Game 0: no prior losses, good play
        make_game(db, id="g0", platform_id="g0", result="loss",
                  played_at=base)
        make_move_analysis(db, game_id="g0", move_number=0, classification="good")
        make_move_analysis(db, game_id="g0", move_number=2, classification="good")
        make_move_analysis(db, game_id="g0", move_number=4, classification="good")

        # Game 1: after 1 loss, more blunders
        make_game(db, id="g1", platform_id="g1", result="loss",
                  played_at=base + timedelta(minutes=10))
        make_move_analysis(db, game_id="g1", move_number=0, classification="blunder",
                           centipawn_loss=200)
        make_move_analysis(db, game_id="g1", move_number=2, classification="blunder",
                           centipawn_loss=200)
        make_move_analysis(db, game_id="g1", move_number=4, classification="good")

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()

        data = report["blunder_by_losing_streak"]
        assert "0" in data
        assert "1" in data
        # After 0 losses: 0 blunders out of 3 moves
        assert data["0"]["blunder_rate"] == 0.0
        # After 1 loss: 2 blunders out of 3 moves
        assert data["1"]["blunder_rate"] > 0

    def test_win_resets_streak(self, db):
        base = datetime(2025, 6, 1, 10, 0)

        make_game(db, id="g0", platform_id="g0", result="loss",
                  played_at=base)
        make_move_analysis(db, game_id="g0", move_number=0)

        make_game(db, id="g1", platform_id="g1", result="win",
                  played_at=base + timedelta(minutes=10))
        make_move_analysis(db, game_id="g1", move_number=0)

        # This game should have 0 consecutive losses before it
        make_game(db, id="g2", platform_id="g2", result="loss",
                  played_at=base + timedelta(minutes=20))
        make_move_analysis(db, game_id="g2", move_number=0)

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        data = report["blunder_by_losing_streak"]
        # g0 had 0 prior losses, g1 had 1 prior loss, g2 had 0 (reset by win)
        assert data["0"]["games"] == 2
        assert data["1"]["games"] == 1


class TestSessions:
    def test_session_grouping(self, db):
        base = datetime(2025, 6, 1, 10, 0)

        # Session 1: 3 games within 30 min
        for i in range(3):
            make_game(db, id=f"s1g{i}", platform_id=f"s1g{i}",
                      result="win", played_at=base + timedelta(minutes=i * 10))
            make_move_analysis(db, game_id=f"s1g{i}", move_number=0)

        # Session 2: 2 games, 2 hours later
        for i in range(2):
            make_game(db, id=f"s2g{i}", platform_id=f"s2g{i}",
                      result="loss", played_at=base + timedelta(hours=2, minutes=i * 10))
            make_move_analysis(db, game_id=f"s2g{i}", move_number=0)

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()

        # Should have 2 sessions (single-game sessions are excluded from summary)
        assert len(report["sessions"]) == 2

    def test_session_rating_change(self, db):
        base = datetime(2025, 6, 1, 10, 0)

        make_game(db, id="g0", platform_id="g0", result="loss",
                  player_rating=1000, played_at=base)
        make_move_analysis(db, game_id="g0", move_number=0)
        make_game(db, id="g1", platform_id="g1", result="loss",
                  player_rating=980, played_at=base + timedelta(minutes=5))
        make_move_analysis(db, game_id="g1", move_number=0)
        make_game(db, id="g2", platform_id="g2", result="loss",
                  player_rating=960, played_at=base + timedelta(minutes=10))
        make_move_analysis(db, game_id="g2", move_number=0)

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert report["sessions"][0]["rating_change"] == -40


class TestRatingDrops:
    def test_detects_significant_drops(self, db):
        base = datetime(2025, 6, 1, 10, 0)
        ratings = [1000, 1010, 990, 970, 940]  # Drop of 70 from peak 1010
        for i, rating in enumerate(ratings):
            result = "win" if i == 1 else "loss"
            make_game(db, id=f"g{i}", platform_id=f"g{i}", result=result,
                      player_rating=rating, played_at=base + timedelta(minutes=i * 5))

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert len(report["rating_drops"]) == 1
        assert report["rating_drops"][0]["rating_drop"] == 70

    def test_ignores_small_drops(self, db):
        base = datetime(2025, 6, 1, 10, 0)
        ratings = [1000, 990, 980]  # Drop of 20, below threshold
        for i, rating in enumerate(ratings):
            make_game(db, id=f"g{i}", platform_id=f"g{i}", result="loss",
                      player_rating=rating, played_at=base + timedelta(minutes=i * 5))

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert len(report["rating_drops"]) == 0


class TestRecommendations:
    def test_generates_recommendations(self, db):
        base = datetime(2025, 6, 1, 10, 0)
        # Create enough data for a recommendation
        for i in range(10):
            result = "loss"
            make_game(db, id=f"g{i}", platform_id=f"g{i}", result=result,
                      player_rating=1000 - i * 10,
                      played_at=base + timedelta(minutes=i * 5))
            make_move_analysis(db, game_id=f"g{i}", move_number=0,
                               classification="blunder", centipawn_loss=200)

        detector = TiltDetector(db, user_id=TEST_USER_ID)
        report = detector.analyze()
        assert len(report["recommendations"]) > 0


class TestTiltAPI:
    def test_get_tilt_report_empty(self, verified_user_client):
        resp = verified_user_client.get("/api/tilt")
        assert resp.status_code == 200
        data = resp.json()
        assert data["streaks"]["max_win_streak"] == 0
        assert data["recommendations"]

    def test_get_tilt_report_with_data(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        base = datetime(2025, 6, 1, 10, 0)
        for i in range(3):
            make_game(db, id=f"g{i}", platform_id=f"g{i}",
                      result="win" if i < 2 else "loss",
                      played_at=base + timedelta(minutes=i * 10),
                      user_id=uid)
            make_move_analysis(db, game_id=f"g{i}", move_number=0)

        resp = verified_user_client.get("/api/tilt")
        assert resp.status_code == 200
        data = resp.json()
        assert data["streaks"]["max_win_streak"] == 2
        assert "blunder_by_losing_streak" in data


# ── Stop rule, by_losses, worst_move (brief 10a) ──

import pytest  # noqa: E402
from sqlalchemy import event  # noqa: E402

from app.services import tilt_detector as td  # noqa: E402

_T0 = datetime(2025, 6, 1, 10, 0)


def _seq(db, spec, *, prefix="s", start=_T0, user_id=TEST_USER_ID, gap_min=10, analyzed=True):
    """spec: list of (result, big_mistakes). Games `gap_min` apart; 6 player moves each."""
    ids = []
    for i, (result, big) in enumerate(spec):
        gid = f"{prefix}{i}"
        make_game(db, id=gid, platform_id=gid, result=result, user_id=user_id,
                  played_at=start + timedelta(minutes=i * gap_min))
        ids.append(gid)
        if not analyzed:
            continue
        for m in range(6):
            if m < big:
                make_move_analysis(db, game_id=gid, move_number=m * 2,
                                   classification="mistake", centipawn_loss=120.0)
            else:
                make_move_analysis(db, game_id=gid, move_number=m * 2)
    return ids


def _bucket(report, label):
    return next(b for b in report["by_losses"] if b["losses_before"] == label)


def _tilt_spec(base_n=10, base_big=1, after_loss_n=5, after_loss_big=2):
    """base_n wins (0 losses before; the first is preceded by none), then L,
    then `after_loss_n` games each preceded by exactly one loss are hard to craft
    in a straight line, so build blocks of  W..., L, X  (X has 1 loss before)."""
    spec = [("win", base_big)] * base_n
    for _ in range(after_loss_n):
        spec += [("loss", base_big), ("win", after_loss_big)]
        # the loss itself has 0 losses before iff previous game was not a loss
    return spec


class TestByLosses:
    def test_always_four_buckets_in_order(self, db):
        _seq(db, [("win", 0)] * 3)
        report = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert [b["losses_before"] for b in report["by_losses"]] == ["0", "1", "2", "3+"]

    def test_buckets_and_unanalyzed_excluded(self, db):
        # run lengths before each game: 0,0,1,2,3,4(->3+)
        spec = [("win", 0), ("loss", 1), ("loss", 2), ("loss", 3), ("loss", 4), ("win", 5)]
        ids = _seq(db, spec)
        # extra un-analyzed game after a win => bucket "0", must not count in games
        make_game(db, id="noan", platform_id="noan", result="win",
                  played_at=_T0 + timedelta(minutes=200))
        report = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert ids  # sanity
        b0, b1, b2, b3 = (_bucket(report, k) for k in ("0", "1", "2", "3+"))
        assert (b0["games"], b0["big_mistakes"]) == (2, 1)       # g0, g1
        assert (b1["games"], b1["big_mistakes"]) == (1, 2)       # g2
        assert (b2["games"], b2["big_mistakes"]) == (1, 3)       # g3
        assert (b3["games"], b3["big_mistakes"]) == (2, 9)       # g4, g5
        assert b3["per_game"] == 4.5
        assert b1["per_game"] == 2.0

    def test_zero_games_per_game_zero(self, db):
        _seq(db, [("win", 1)])
        b = _bucket(TiltDetector(db, user_id=TEST_USER_ID).analyze(), "2")
        assert b == {"losses_before": "2", "games": 0, "big_mistakes": 0, "per_game": 0.0}


class TestStopRule:
    def _blocks(self, db, base, after1, n1=5, base_n=10):
        """base_n games after 0 losses (alternating W,D so no loss run) then n1 pairs
        (L, X) where X follows exactly one loss. Loss games count in bucket 0 too."""
        spec = [("win", base)] * base_n
        for _ in range(n1):
            spec += [("loss", base), ("win", after1), ("win", base)]
        return _seq(db, spec)

    def test_stop_after_one_with_multiplier(self, db):
        # bucket0: base_n wins(1) + n1 losses(1) + n1 trailing wins(1) => 20 games, 1.0/game
        # bucket1: 5 games at 2.0/game => ratio 2.0
        self._blocks(db, base=1, after1=2)
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert _bucket(r, "0")["per_game"] == 1.0
        assert _bucket(r, "1")["games"] == 5
        assert r["stop_after"] == 1
        assert r["multiplier"] == 2.0
        assert r["tilt_verdict"] == "stop"

    def test_no_effect(self, db):
        self._blocks(db, base=1, after1=1)
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert r["stop_after"] is None and r["multiplier"] is None
        assert r["tilt_verdict"] == "no_effect"

    def test_not_enough_base_games(self, db):
        self._blocks(db, base=1, after1=3, base_n=0, n1=4)  # bucket0: 4 L + 4 W = 8 < 10
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert _bucket(r, "0")["games"] < td.BASE_MIN_GAMES
        assert r["tilt_verdict"] == "not_enough" and r["stop_after"] is None

    def test_not_enough_small_comparison_bucket(self, db):
        self._blocks(db, base=1, after1=3, n1=4)  # bucket1 has 4 < 5
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert _bucket(r, "1")["games"] == 4
        assert r["tilt_verdict"] == "not_enough" and r["stop_after"] is None

    def test_not_enough_when_base_rate_zero(self, db):
        self._blocks(db, base=0, after1=3)
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert r["tilt_verdict"] == "not_enough"

    def test_multiplier_capped(self, db):
        self._blocks(db, base=1, after1=6)  # ratio 6 -> capped at 3.0
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert r["stop_after"] == 1 and r["multiplier"] == 3.0

    def test_empty_report_shape(self, db):
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert [b["games"] for b in r["by_losses"]] == [0, 0, 0, 0]
        assert r["stop_after"] is None and r["tilt_verdict"] == "not_enough"


class TestWorstMove:
    def test_picks_highest_cpl_and_builds_mistake(self, db):
        ids = _seq(db, [("win", 0), ("loss", 0)])
        make_blunder(db, game_id=ids[0], move_number=20, centipawn_loss=300.0)
        make_blunder(db, game_id=ids[1], move_number=22, centipawn_loss=450.0)
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        wm = r["sessions"][0]["worst_move"]
        assert wm["game_id"] == ids[1] and wm["move_number"] == 22
        assert wm["centipawn_loss"] == 450.0

    def test_tie_goes_to_earliest_game_then_lowest_move(self, db):
        ids = _seq(db, [("win", 0), ("loss", 0)])
        make_blunder(db, game_id=ids[1], move_number=20, centipawn_loss=300.0)
        make_blunder(db, game_id=ids[0], move_number=24, centipawn_loss=300.0)
        make_blunder(db, game_id=ids[0], move_number=22, centipawn_loss=300.0)
        wm = TiltDetector(db, user_id=TEST_USER_ID).analyze()["sessions"][0]["worst_move"]
        assert wm["game_id"] == ids[0] and wm["move_number"] == 22

    def test_null_under_150(self, db):
        ids = _seq(db, [("win", 0), ("loss", 0)])
        make_move_analysis(db, game_id=ids[0], move_number=30, classification="blunder",
                           centipawn_loss=149.0)
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert r["sessions"][0]["worst_move"] is None

    def test_session_game_fields(self, db):
        ids = _seq(db, [("win", 2), ("loss", 0)])
        g = TiltDetector(db, user_id=TEST_USER_ID).analyze()["sessions"][0]["games"]
        assert g[0]["game_id"] == ids[0] and g[0]["big_mistakes"] == 2
        assert g[1]["big_mistakes"] == 0

    def test_other_users_data_excluded(self, db):
        mine = _seq(db, [("win", 0), ("loss", 0)], prefix="m")
        # other user's games interleaved in the same time window, with a huge blunder
        theirs = _seq(db, [("win", 3), ("loss", 3)], prefix="o",
                      user_id="00000000-0000-0000-0000-000000000099")
        make_blunder(db, game_id=theirs[0], move_number=20, centipawn_loss=900.0)
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert r["sessions"][0]["worst_move"] is None
        assert sum(b["games"] for b in r["by_losses"]) == len(mine)
        assert sum(b["big_mistakes"] for b in r["by_losses"]) == 0


class TestQueryCountAndLegacy:
    def _count(self, db, n):
        stmts = []

        def _hook(conn, cursor, statement, *a):
            stmts.append(statement)

        eng = db.get_bind()
        event.listen(eng, "before_cursor_execute", _hook)
        try:
            TiltDetector(db, user_id=TEST_USER_ID).analyze()
        finally:
            event.remove(eng, "before_cursor_execute", _hook)
        return len(stmts)

    def test_query_count_constant(self, db):
        _seq(db, [("win", 1), ("loss", 1), ("win", 1)], prefix="a")
        c3 = self._count(db, 3)
        _seq(db, [("win", 1), ("loss", 1), ("win", 1)] * 4, prefix="b",
             start=_T0 + timedelta(days=2))
        c15 = self._count(db, 15)
        assert c3 == c15

    def test_legacy_keys_unchanged(self, db):
        spec = [("win", 0), ("loss", 0), ("loss", 0), ("win", 0)]
        ids = _seq(db, spec)
        # one blunder in the fourth game (2 losses before), 6 player moves
        make_blunder(db, game_id=ids[3], move_number=40)
        r = TiltDetector(db, user_id=TEST_USER_ID).analyze()
        assert r["blunder_by_losing_streak"]["2"] == {
            "blunder_rate": round(1 / 7 * 100, 2), "games": 1, "total_moves": 7, "blunders": 1,
        }
        s = r["sessions"][0]
        assert s["game_count"] == 4 and s["wins"] == 2 and s["losses"] == 2
        assert s["games"][3]["blunder_rate"] == round(1 / 7 * 100, 2)
        assert s["games"][3]["cumulative_losses"] == 2
