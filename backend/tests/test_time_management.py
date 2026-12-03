"""Tests for the Time Management Profile feature."""

import pytest

from app.services.time_management_service import TimeManagementService
from tests.conftest import TEST_USER_ID, make_game, make_move_analysis


# ── Service Tests ────────────────────────────────────────────────────────────


class TestTimeManagementService:

    def test_empty_db_returns_zero_games(self, db):
        service = TimeManagementService(db, user_id=TEST_USER_ID)
        profile = service.get_profile()
        assert profile["games_with_clock_data"] == 0

    def test_games_with_clock_data_count(self, db):
        make_game(db, id="g1")
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=300)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=280)

        make_game(db, id="g2", platform_id="t2")
        make_move_analysis(db, game_id="g2", move_number=0, time_remaining=600)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        assert service.get_profile()["games_with_clock_data"] == 2

    def test_games_without_clock_data_not_counted(self, db):
        make_game(db, id="g1")
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=None)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        assert service.get_profile()["games_with_clock_data"] == 0

    def test_time_per_move_by_phase(self, db):
        make_game(db, id="g1")
        # Opening moves: 300 -> 290 -> 275 (spent 10, 15)
        make_move_analysis(db, game_id="g1", move_number=0, game_phase="opening", time_remaining=300)
        make_move_analysis(db, game_id="g1", move_number=2, game_phase="opening", time_remaining=290)
        make_move_analysis(db, game_id="g1", move_number=4, game_phase="opening", time_remaining=275)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        phase = service.get_profile()["time_per_move_by_phase"]
        assert phase["opening"] == 12.5  # avg of 10, 15
        assert phase["middlegame"] == 0.0
        assert phase["endgame"] == 0.0

    def test_time_trouble_stats_zones(self, db):
        make_game(db, id="g1")
        # Critical zone: <30s
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=20, classification="blunder", centipawn_loss=200)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=15, classification="good", centipawn_loss=5)
        # Normal zone: 60-180s
        make_move_analysis(db, game_id="g1", move_number=4, time_remaining=120, classification="good", centipawn_loss=5)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        stats = service.get_profile()["time_trouble_stats"]

        assert stats["critical"]["moves"] == 2
        assert stats["critical"]["blunder_rate"] == 50.0  # 1 blunder out of 2
        assert stats["normal"]["moves"] == 1
        assert stats["normal"]["blunder_rate"] == 0.0

    def test_time_vs_move_number(self, db):
        make_game(db, id="g1")
        # move_number is a 1-based ply: ply 1 = move 1, ply 3 = move 2, ply 5 = move 3
        make_move_analysis(db, game_id="g1", move_number=1, time_remaining=300, centipawn_loss=5)
        make_move_analysis(db, game_id="g1", move_number=3, time_remaining=290, centipawn_loss=10)
        make_move_analysis(db, game_id="g1", move_number=5, time_remaining=275, centipawn_loss=20)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        data = service.get_profile()["time_vs_move_number"]

        # First move is skipped (can't compute time), so we get move 2 and 3
        move_nums = [d["move"] for d in data]
        assert 2 in move_nums
        assert 3 in move_nums

    def test_avg_time_by_classification(self, db):
        make_game(db, id="g1")
        # Good moves: 300 -> 290 (10s), 290 -> 280 (10s)
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=300, classification="good")
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=290, classification="good")
        make_move_analysis(db, game_id="g1", move_number=4, time_remaining=280, classification="blunder", centipawn_loss=200)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        by_class = service.get_profile()["avg_time_by_classification"]
        assert by_class["good"] == 10.0  # 10s for the second good move
        assert by_class["blunder"] == 10.0

    def test_time_class_breakdown(self, db):
        make_game(db, id="g1", time_class="rapid")
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=600)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=580)

        make_game(db, id="g2", platform_id="t2", time_class="blitz")
        make_move_analysis(db, game_id="g2", move_number=0, time_remaining=180)
        make_move_analysis(db, game_id="g2", move_number=2, time_remaining=170)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        breakdown = service.get_profile()["time_class_breakdown"]
        tc_names = [b["time_class"] for b in breakdown]
        assert "rapid" in tc_names
        assert "blitz" in tc_names

    def test_overthink_moves_detected(self, db):
        make_game(db, id="g1")
        # Opening move with good accuracy but 20s spent (>15s threshold)
        make_move_analysis(db, game_id="g1", move_number=0, game_phase="opening", time_remaining=300, centipawn_loss=0)
        make_move_analysis(db, game_id="g1", move_number=2, game_phase="opening", time_remaining=280, centipawn_loss=5)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        overthinks = service.get_profile()["overthink_moves"]
        assert len(overthinks) == 1
        assert overthinks[0]["time_spent"] == 20.0

    def test_overthink_not_triggered_for_fast_moves(self, db):
        make_game(db, id="g1")
        make_move_analysis(db, game_id="g1", move_number=0, game_phase="opening", time_remaining=300, centipawn_loss=0)
        make_move_analysis(db, game_id="g1", move_number=2, game_phase="opening", time_remaining=295, centipawn_loss=5)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        overthinks = service.get_profile()["overthink_moves"]
        assert len(overthinks) == 0

    def test_underthink_blunders_detected(self, db):
        make_game(db, id="g1")
        # Blunder played in 3s (<5s threshold)
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=300, classification="good", centipawn_loss=5)
        make_move_analysis(
            db, game_id="g1", move_number=2, time_remaining=297,
            classification="blunder", centipawn_loss=250,
            eval_before=150, eval_after=-100,
        )

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        underthinks = service.get_profile()["underthink_blunders"]
        assert len(underthinks) == 1
        assert underthinks[0]["time_spent"] == 3.0
        assert underthinks[0]["cpl"] == 250
        # ply 2 is Black's first move: full move 1, not 2
        assert underthinks[0]["move_number"] == 1

    def test_overthink_move_number_is_full_move(self, db):
        make_game(db, id="g1")
        make_move_analysis(db, game_id="g1", move_number=35, game_phase="opening", time_remaining=300, centipawn_loss=0)
        make_move_analysis(db, game_id="g1", move_number=36, game_phase="opening", time_remaining=280, centipawn_loss=5)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        overthinks = service.get_profile()["overthink_moves"]
        assert overthinks[0]["move_number"] == 18  # ply 36 = Black's move 18

    def test_underthink_not_triggered_for_slow_blunders(self, db):
        make_game(db, id="g1")
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=300, classification="good", centipawn_loss=5)
        make_move_analysis(
            db, game_id="g1", move_number=2, time_remaining=280,
            classification="blunder", centipawn_loss=250,
        )

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        underthinks = service.get_profile()["underthink_blunders"]
        assert len(underthinks) == 0  # 20s is not "rushed"

    def test_time_trouble_pct_in_breakdown(self, db):
        make_game(db, id="g1", time_class="blitz")
        # 2 moves in time trouble (<30s), 1 comfortable
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=20)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=15)
        make_move_analysis(db, game_id="g1", move_number=4, time_remaining=120)

        service = TimeManagementService(db, user_id=TEST_USER_ID)
        breakdown = service.get_profile()["time_class_breakdown"]
        blitz = next(b for b in breakdown if b["time_class"] == "blitz")
        # 2 out of 3 moves in time trouble
        assert blitz["time_trouble_pct"] == pytest.approx(66.7, abs=0.1)

    def test_profile_structure(self, db):
        """Verify the full profile has all expected keys."""
        service = TimeManagementService(db, user_id=TEST_USER_ID)
        profile = service.get_profile()
        expected_keys = {
            "time_per_move_by_phase",
            "time_vs_move_number",
            "time_trouble_stats",
            "overthink_moves",
            "underthink_blunders",
            "avg_time_by_classification",
            "time_class_breakdown",
            "games_with_clock_data",
            "rushed_mistakes",
            "overthink_mistakes",
            "rushed_share",
        }
        assert set(profile.keys()) == expected_keys


# ── API Endpoint Tests ───────────────────────────────────────────────────────


class TestTimeManagementAPI:

    def test_get_time_management_empty(self, verified_user_client):
        resp = verified_user_client.get("/api/time-management")
        assert resp.status_code == 200
        data = resp.json()
        assert data["games_with_clock_data"] == 0

    def test_get_time_management_with_data(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        make_game(db, id="g1", user_id=uid)
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=300)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=285)

        resp = verified_user_client.get("/api/time-management")
        assert resp.status_code == 200
        data = resp.json()
        assert data["games_with_clock_data"] == 1
        assert "time_per_move_by_phase" in data
        assert "time_trouble_stats" in data

    def test_time_trouble_stats_in_response(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        make_game(db, id="g1", user_id=uid)
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=20, classification="blunder", centipawn_loss=200)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=120, classification="good", centipawn_loss=5)

        resp = verified_user_client.get("/api/time-management")
        data = resp.json()
        stats = data["time_trouble_stats"]
        assert "critical" in stats
        assert "normal" in stats
        assert stats["critical"]["moves"] == 1


# ── MistakeOut rows / rushed share (phase 6a) ────────────────────────────────

OTHER_USER_ID = "00000000-0000-0000-0000-0000000000ff"


def _seed_clock_game(db, gid, clocks, *, mistakes=(), **game_kw):
    """Player plies 0,2,4,... with given clocks; `mistakes` = indices that are big blunders.
    Also adds opponent replies at odd plies so refutation exists."""
    make_game(db, id=gid, platform_id=gid, **game_kw)
    uid = game_kw.get("user_id", TEST_USER_ID)
    assert uid
    out = []
    for i, tr in enumerate(clocks):
        big = i in mistakes
        out.append(make_move_analysis(
            db, game_id=gid, move_number=i * 2, time_remaining=tr,
            classification="blunder" if big else "good",
            centipawn_loss=250.0 - i if big else 5.0,
            game_phase="middlegame",
        ))
        make_move_analysis(db, game_id=gid, move_number=i * 2 + 1, is_player_move=0, time_remaining=None)
    return out


class TestRushedMistakes:

    def test_rows_shape_and_legacy_unchanged(self, db):
        rows = _seed_clock_game(db, "g1", [300, 290, 288], mistakes=(2,))
        profile = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()

        assert len(profile["rushed_mistakes"]) == 1
        r = profile["rushed_mistakes"][0]
        assert r["move_analysis_id"] == rows[2].id
        assert r["fen_before"] and r["move_uci"] == "e2e4"
        assert r["refutation_uci"] == "e2e4"  # next ply exists
        assert r["time_spent"] == 2.0
        assert r["time_remaining"] == 288
        assert r["move_number"] == 4  # ply index, not legacy full-move

        legacy = profile["underthink_blunders"]
        assert len(legacy) == 1
        assert set(legacy[0]) == {"game_id", "move_number", "move_san", "best_move_san",
                                  "time_spent", "cpl", "phase", "opponent"}
        assert legacy[0]["move_number"] == 2  # ply 4 = Black's move 2 ((4 + 1) // 2)
        assert legacy[0]["time_spent"] == 2.0

    def test_no_refutation_when_last_ply(self, db):
        make_game(db, id="g1", platform_id="g1")
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=300)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=297,
                           classification="blunder", centipawn_loss=300.0)
        r = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()["rushed_mistakes"][0]
        assert r["refutation_uci"] is None

    def test_order_matches_legacy_cpl_desc(self, db):
        _seed_clock_game(db, "g1", [300, 298, 296], mistakes=(1, 2))
        make_game(db, id="g2", platform_id="g2")
        make_move_analysis(db, game_id="g2", move_number=0, time_remaining=300)
        make_move_analysis(db, game_id="g2", move_number=2, time_remaining=297,
                           classification="blunder", centipawn_loss=900.0)
        profile = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()
        cpls = [r["centipawn_loss"] for r in profile["rushed_mistakes"]]
        assert cpls == [u["cpl"] for u in profile["underthink_blunders"]]
        assert cpls == sorted(cpls, reverse=True) and cpls[0] == 900.0
        assert [r["game_id"] for r in profile["rushed_mistakes"]] == [
            u["game_id"] for u in profile["underthink_blunders"]]

    def test_limit_ten_but_share_counts_all(self, db):
        for n in range(12):
            _seed_clock_game(db, f"g{n}", [300, 298], mistakes=(1,))
        profile = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()
        assert len(profile["rushed_mistakes"]) == 10
        assert profile["rushed_share"] == {"rushed": 12, "total": 12}

    def test_overthink_mistakes_match_legacy(self, db):
        make_game(db, id="g1", platform_id="g1")
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=300, game_phase="opening")
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=270, game_phase="opening")  # 30s
        make_move_analysis(db, game_id="g1", move_number=4, time_remaining=250, game_phase="opening")  # 20s
        make_move_analysis(db, game_id="g1", move_number=6, time_remaining=245, game_phase="opening")  # 5s, excluded
        profile = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()
        legacy = profile["overthink_moves"]
        assert [o["time_spent"] for o in legacy] == [30.0, 20.0]
        assert set(legacy[0]) == {"game_id", "move_number", "move_san", "time_spent", "cpl", "phase"}
        new = profile["overthink_mistakes"]
        assert [o["time_spent"] for o in new] == [30.0, 20.0]
        assert new[0]["fen_before"] and new[0]["move_uci"] and new[0]["time_remaining"] == 270

    def test_rushed_share_counts(self, db):
        # g1: first-move mistake (not counted), 2s rushed, 12s slow
        _seed_clock_game(db, "g1", [300, 298, 286], mistakes=(0, 1, 2))
        # small cpl blunder ignored, plain good move ignored
        make_game(db, id="g2", platform_id="g2")
        make_move_analysis(db, game_id="g2", move_number=0, time_remaining=300)
        make_move_analysis(db, game_id="g2", move_number=2, time_remaining=299,
                           classification="blunder", centipawn_loss=50.0)
        profile = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()
        assert profile["rushed_share"] == {"rushed": 1, "total": 2}

    def test_share_empty(self, db):
        profile = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()
        assert profile["rushed_share"] == {"rushed": 0, "total": 0}
        assert profile["rushed_mistakes"] == [] and profile["overthink_mistakes"] == []

    def test_filters_and_tenant_isolation(self, db):
        from app.auth.models import User
        db.add(User(id=OTHER_USER_ID, email="o@example.com", hashed_password="x"))
        db.commit()
        _seed_clock_game(db, "g1", [300, 298], mistakes=(1,), platform="chesscom", time_class="rapid")
        _seed_clock_game(db, "g2", [300, 298], mistakes=(1,), platform="lichess", time_class="blitz")
        _seed_clock_game(db, "g3", [300, 298], mistakes=(1,), user_id=OTHER_USER_ID)
        svc = TimeManagementService(db, user_id=TEST_USER_ID)

        all_ = svc.get_profile()
        assert {r["game_id"] for r in all_["rushed_mistakes"]} == {"g1", "g2"}
        assert all_["rushed_share"] == {"rushed": 2, "total": 2}

        p = svc.get_profile(platform="lichess")
        assert [r["game_id"] for r in p["rushed_mistakes"]] == ["g2"]
        assert p["rushed_share"] == {"rushed": 1, "total": 1}

        p = svc.get_profile(time_class="rapid")
        assert [r["game_id"] for r in p["rushed_mistakes"]] == ["g1"]

    def test_zone_mistakes_count(self, db):
        make_game(db, id="g1")
        make_move_analysis(db, game_id="g1", move_number=0, time_remaining=20, classification="blunder", centipawn_loss=200)
        make_move_analysis(db, game_id="g1", move_number=2, time_remaining=15, classification="mistake", centipawn_loss=150)
        make_move_analysis(db, game_id="g1", move_number=4, time_remaining=120, classification="good")
        zones = TimeManagementService(db, user_id=TEST_USER_ID).get_profile()["time_trouble_stats"]
        assert zones["critical"]["mistakes"] == 2
        assert zones["normal"]["mistakes"] == 0
        assert {"moves", "blunder_rate", "avg_cpl"} <= set(zones["critical"])
