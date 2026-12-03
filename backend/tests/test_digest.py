"""Tests for Weekly Digest feature."""

from datetime import datetime, timedelta

import pytest

from app.services.digest_service import DigestService
from app.services.puzzle_service import MAX_PUZZLE_CPL

from .conftest import TEST_USER_ID, make_game, make_move_analysis


def _recent_date(days_ago=0):
    return datetime.now() - timedelta(days=days_ago)


class TestDigestSummary:
    def test_basic_summary(self, db):
        for i in range(5):
            make_game(
                db, id=f"g{i}", platform_id=f"g{i}",
                result="win" if i < 3 else "loss",
                played_at=_recent_date(i),
                player_rating=1000 + i * 5,
            )

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert digest["summary"]["total_games"] == 5
        assert digest["summary"]["wins"] == 3
        assert digest["summary"]["losses"] == 2
        assert digest["summary"]["win_rate"] == 60.0

    def test_rating_change(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(5),
                  player_rating=1000)
        make_game(db, id="g1", platform_id="g1", played_at=_recent_date(1),
                  player_rating=1050)

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert digest["summary"]["rating_start"] == 1000
        assert digest["summary"]["rating_end"] == 1050
        assert digest["summary"]["rating_change"] == 50

    def test_empty_digest(self, db):
        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert digest["summary"]["total_games"] == 0
        assert "No games" in digest["digest_text"]

    def test_excludes_old_games(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(10))
        make_game(db, id="g1", platform_id="g1", played_at=_recent_date(2))

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert digest["summary"]["total_games"] == 1


class TestDigestOpenings:
    def test_top_openings(self, db):
        for i in range(3):
            make_game(db, id=f"s{i}", platform_id=f"s{i}",
                      opening_eco="B20", opening_name="Sicilian",
                      played_at=_recent_date(i))
        make_game(db, id="i0", platform_id="i0",
                  opening_eco="C50", opening_name="Italian",
                  played_at=_recent_date(1))

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert len(digest["openings"]) == 2
        assert digest["openings"][0]["eco"] == "B20"
        assert digest["openings"][0]["games"] == 3


class TestDigestAccuracy:
    def test_accuracy_stats(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(1))
        make_move_analysis(db, game_id="g0", move_number=1,
                          centipawn_loss=10.0, classification="good")
        make_move_analysis(db, game_id="g0", move_number=2,
                          centipawn_loss=200.0, classification="blunder")
        make_move_analysis(db, game_id="g0", move_number=3,
                          centipawn_loss=80.0, classification="mistake")

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert digest["accuracy"]["blunders"] == 1
        assert digest["accuracy"]["mistakes"] == 1
        assert digest["accuracy"]["avg_cpl"] == pytest.approx(96.7, abs=0.1)


class TestDigestImprovement:
    def test_compares_to_previous_period(self, db):
        # Previous period (8-14 days ago)
        for i in range(3):
            make_game(db, id=f"prev{i}", platform_id=f"prev{i}",
                      played_at=_recent_date(10 + i), result="loss")
        # Current period (0-7 days ago)
        for i in range(3):
            make_game(db, id=f"curr{i}", platform_id=f"curr{i}",
                      played_at=_recent_date(i + 1), result="win")

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert digest["improvement"]["has_comparison"] is True
        assert digest["improvement"]["win_rate_change"] > 0

    def test_no_comparison_without_previous(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(1))

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert digest["improvement"]["has_comparison"] is False


class TestDigestHighlights:
    def test_best_win(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(1),
                  result="win", opponent_rating=1800, player_rating=1500)
        make_game(db, id="g1", platform_id="g1", played_at=_recent_date(2),
                  result="win", opponent_rating=1600, player_rating=1500)

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        best_wins = [h for h in digest["highlights"] if h["type"] == "best_win"]
        assert len(best_wins) == 1
        assert best_wins[0]["game_id"] == "g0"

    def test_upset_detection(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(1),
                  result="win", opponent_rating=1700, player_rating=1500)

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        upsets = [h for h in digest["highlights"] if h["type"] == "upset"]
        assert len(upsets) == 1
        assert upsets[0]["description"].startswith("Upset win")


class TestDigestText:
    def test_generates_readable_text(self, db):
        for i in range(3):
            make_game(db, id=f"g{i}", platform_id=f"g{i}",
                      played_at=_recent_date(i + 1), result="win",
                      player_rating=1000 + i * 10)

        service = DigestService(db, user_id=TEST_USER_ID)
        digest = service.get_digest(days=7)

        assert "7-Day Chess Digest" in digest["digest_text"]
        assert "3W" in digest["digest_text"]
        assert "100.0% win rate" in digest["digest_text"]


class TestDigestFilters:
    def test_platform_filter(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(1),
                  platform="chesscom")
        make_game(db, id="g1", platform_id="g1", played_at=_recent_date(1),
                  platform="lichess")

        service = DigestService(db, user_id=TEST_USER_ID)
        cc = service.get_digest(days=7, platform="chesscom")
        li = service.get_digest(days=7, platform="lichess")

        assert cc["summary"]["total_games"] == 1
        assert li["summary"]["total_games"] == 1

    def test_custom_days(self, db):
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(20))
        make_game(db, id="g1", platform_id="g1", played_at=_recent_date(5))

        service = DigestService(db, user_id=TEST_USER_ID)
        d7 = service.get_digest(days=7)
        d30 = service.get_digest(days=30)

        assert d7["summary"]["total_games"] == 1
        assert d30["summary"]["total_games"] == 2


class TestDigestAPI:
    def test_get_digest_empty(self, verified_user_client):
        resp = verified_user_client.get("/api/digest")
        assert resp.status_code == 200
        data = resp.json()
        assert data["summary"]["total_games"] == 0

    def test_get_digest_with_data(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        for i in range(3):
            make_game(db, id=f"g{i}", platform_id=f"g{i}",
                      played_at=_recent_date(i + 1), user_id=uid)

        resp = verified_user_client.get("/api/digest")
        assert resp.status_code == 200
        data = resp.json()
        assert data["summary"]["total_games"] == 3

    def test_get_digest_custom_days(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(20), user_id=uid)

        resp = verified_user_client.get("/api/digest?days=30")
        assert resp.status_code == 200
        assert resp.json()["summary"]["total_games"] == 1

        resp = verified_user_client.get("/api/digest?days=7")
        assert resp.status_code == 200
        assert resp.json()["summary"]["total_games"] == 0

    def test_get_digest_with_filters(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        make_game(db, id="g0", platform_id="g0", played_at=_recent_date(1),
                  time_class="blitz", user_id=uid)

        resp = verified_user_client.get("/api/digest?time_class=rapid")
        assert resp.status_code == 200
        assert resp.json()["summary"]["total_games"] == 0


def _acc_game(db, gid, days_ago, accuracy=None, **kw):
    g = make_game(db, id=gid, platform_id=gid, played_at=_recent_date(days_ago), **kw)
    g.accuracy = accuracy
    db.commit()
    return g


class TestDigestPlainLanguage:
    def test_accuracy_mean_and_counts(self, db):
        _acc_game(db, "a", 1, 80.0)
        _acc_game(db, "b", 2, 71.0)
        _acc_game(db, "c", 3, None)
        make_move_analysis(db, game_id="a", move_number=0, classification="blunder",
                           centipawn_loss=300)
        make_move_analysis(db, game_id="a", move_number=2, classification="mistake",
                           centipawn_loss=100)
        make_move_analysis(db, game_id="b", move_number=0)
        d = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)
        acc = d["accuracy"]
        assert acc["accuracy"] == 75.5
        assert acc["accuracy_games"] == 2
        assert acc["analyzed_games"] == 2
        assert acc["big_mistakes"] == 2
        assert acc["big_mistakes_per_game"] == 1.0
        assert "digest_text" in d and "avg_cpl" in acc

    def test_no_analysis_nulls(self, db):
        _acc_game(db, "a", 1)
        acc = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["accuracy"]
        assert acc["accuracy"] is None
        assert acc["analyzed_games"] == 0
        assert acc["big_mistakes_per_game"] is None

    def test_improvement_deltas(self, db):
        _acc_game(db, "c1", 1, 80.0, result="win")
        _acc_game(db, "p1", 10, 70.0, result="loss")
        _acc_game(db, "p2", 9, 60.0, result="win")
        make_move_analysis(db, game_id="c1", move_number=0, classification="blunder",
                           centipawn_loss=300)
        make_move_analysis(db, game_id="p1", move_number=0, classification="blunder",
                           centipawn_loss=300)
        make_move_analysis(db, game_id="p1", move_number=2, classification="mistake",
                           centipawn_loss=100)
        make_move_analysis(db, game_id="p2", move_number=0)
        imp = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["improvement"]
        assert imp["has_comparison"] is True
        assert imp["prev_wins"] == 1
        assert imp["wins_change"] == 0
        assert imp["prev_accuracy"] == 65.0
        assert imp["accuracy_change"] == 15.0
        assert imp["prev_big_mistakes_per_game"] == 1.0
        assert imp["big_mistakes_per_game_change"] == 0.0

    def test_improvement_null_when_side_missing(self, db):
        _acc_game(db, "c1", 1, 80.0)
        _acc_game(db, "p1", 10, None)
        imp = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["improvement"]
        assert imp["has_comparison"] is True
        assert imp["prev_accuracy"] is None
        assert imp["accuracy_change"] is None
        assert imp["big_mistakes_per_game_change"] is None

    def test_opening_draws(self, db):
        _acc_game(db, "a", 1, result="win", opening_eco="B20")
        _acc_game(db, "b", 2, result="draw", opening_eco="B20")
        _acc_game(db, "c", 3, result="loss", opening_eco="B20")
        o = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["openings"][0]
        assert (o["wins"], o["losses"], o["draws"]) == (1, 1, 1)

    def test_mistake_pick_and_threshold(self, db):
        _acc_game(db, "a", 2)
        _acc_game(db, "b", 1)
        make_move_analysis(db, game_id="a", move_number=4, classification="blunder",
                           centipawn_loss=400)
        make_move_analysis(db, game_id="b", move_number=6, classification="blunder",
                           centipawn_loss=400)
        make_move_analysis(db, game_id="b", move_number=2, classification="blunder",
                           centipawn_loss=400)
        make_move_analysis(db, game_id="b", move_number=8, classification="blunder",
                           centipawn_loss=200)
        m = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["mistake"]
        assert m is not None
        assert m["centipawn_loss"] == 400
        assert m["game_id"] == "b"
        assert m["move_number"] == 2

    def test_mistake_null_under_150(self, db):
        _acc_game(db, "a", 1)
        make_move_analysis(db, game_id="a", move_number=0, classification="mistake",
                           centipawn_loss=149)
        d = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)
        assert d["mistake"] is None
        assert d["best"] is None

    def test_best_punishes_opponent_slip(self, db):
        _acc_game(db, "a", 1)
        # plain great, opponent played fine
        make_move_analysis(db, game_id="a", move_number=1, is_player_move=0,
                           eval_before=0, eval_after=-10)
        make_move_analysis(db, game_id="a", move_number=2, classification="great",
                           centipawn_loss=0, eval_before=-10, eval_after=500)
        # great after a 200cp opponent slip
        make_move_analysis(db, game_id="a", move_number=3, is_player_move=0,
                           eval_before=50, eval_after=250)
        make_move_analysis(db, game_id="a", move_number=4, classification="great",
                           centipawn_loss=0, eval_before=250, eval_after=260)
        b = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["best"]
        assert b is not None and b["move_number"] == 4

    def test_best_ranks_brilliant_then_opp_loss(self, db):
        _acc_game(db, "a", 1)
        make_move_analysis(db, game_id="a", move_number=1, is_player_move=0,
                           eval_before=0, eval_after=900)
        make_move_analysis(db, game_id="a", move_number=2, classification="great",
                           centipawn_loss=0)
        make_move_analysis(db, game_id="a", move_number=3, is_player_move=0,
                           eval_before=0, eval_after=200)
        make_move_analysis(db, game_id="a", move_number=4, classification="brilliant",
                           centipawn_loss=0)
        b = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["best"]
        assert b["move_number"] == 4

    def test_plain_great_without_opponent_error_not_picked(self, db):
        _acc_game(db, "a", 1)
        make_move_analysis(db, game_id="a", move_number=1, is_player_move=0,
                           eval_before=0, eval_after=100)
        make_move_analysis(db, game_id="a", move_number=2, classification="great",
                           centipawn_loss=0, eval_before=-100, eval_after=900)
        assert DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["best"] is None

    def test_best_brilliant_fallback_most_recent(self, db):
        _acc_game(db, "a", 2)
        _acc_game(db, "b", 1)
        make_move_analysis(db, game_id="a", move_number=2, classification="brilliant",
                           centipawn_loss=0)
        make_move_analysis(db, game_id="b", move_number=6, classification="brilliant",
                           centipawn_loss=0)
        b = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["best"]
        assert b["game_id"] == "b"

    def test_best_black_player(self, db):
        _acc_game(db, "a", 1, player_color="black")
        # black player: opponent (white) move is odd-numbered? ply 0 is white
        make_move_analysis(db, game_id="a", move_number=0, is_player_move=0,
                           eval_before=0, eval_after=300)
        make_move_analysis(db, game_id="a", move_number=1, classification="great",
                           centipawn_loss=0)
        b = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["best"]
        assert b is not None and b["move_number"] == 1

    def test_mistake_cap_excludes_mate_swings(self, db):
        _acc_game(db, "a", 1)
        make_move_analysis(db, game_id="a", move_number=0, classification="blunder",
                           centipawn_loss=MAX_PUZZLE_CPL + 500)
        make_move_analysis(db, game_id="a", move_number=2, classification="blunder",
                           centipawn_loss=300)
        m = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)["mistake"]
        assert m["centipawn_loss"] == 300

    def test_other_user_excluded(self, db):
        other = "00000000-0000-0000-0000-0000000000ff"
        _acc_game(db, "x", 1, 90.0, user_id=other)
        make_move_analysis(db, game_id="x", move_number=0, classification="blunder",
                           centipawn_loss=900)
        d = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)
        assert d["summary"]["total_games"] == 0
        assert d["mistake"] is None and d["best"] is None

    def test_legacy_keys_and_empty(self, db):
        d = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)
        assert d["mistake"] is None and d["best"] is None
        assert d["accuracy"]["accuracy"] is None
        _acc_game(db, "a", 1)
        make_move_analysis(db, game_id="a", move_number=0, centipawn_loss=20)
        d = DigestService(db, user_id=TEST_USER_ID).get_digest(days=7)
        assert d["accuracy"]["avg_cpl"] == 20.0
        assert "Average CPL" in d["digest_text"]
