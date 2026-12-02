"""GET /api/stats/focus: dashboard focus, mistake of the week, puzzles due."""

from datetime import datetime, timedelta

from app.models import PuzzleProgress
from tests.conftest import make_blunder, make_game, make_move_analysis

OTHER = "22222222-2222-2222-2222-222222222222"
NOW = datetime.utcnow()


def _uid(c):
    return c.get("/api/users/me").json()["id"]


def _game(db, gid, uid, days_ago):
    return make_game(db, id=gid, user_id=uid, platform_id=gid, played_at=NOW - timedelta(days=days_ago))


def test_requires_auth(client):
    assert client.get("/api/stats/focus").status_code == 401


def test_empty_user(verified_user_client):
    d = verified_user_client.get("/api/stats/focus").json()
    assert d["weakness"] is None and d["mistake"] is None
    assert d["mistake_window_days"] is None
    assert d["puzzles_due"] == 0 and d["games_analyzed"] == 0


def test_seven_day_pick_highest_cpl(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, "a", uid, 2)
    _game(db, "b", uid, 20)
    make_blunder(db, game_id="a", move_number=4, centipawn_loss=200)
    make_blunder(db, game_id="a", move_number=8, centipawn_loss=400)
    make_blunder(db, game_id="b", move_number=2, centipawn_loss=900)  # older, bigger
    d = verified_user_client.get("/api/stats/focus").json()
    assert d["mistake_window_days"] == 7
    assert d["mistake"]["game_id"] == "a" and d["mistake"]["move_number"] == 8
    assert d["mistake"]["best_move_uci"]
    assert d["games_analyzed"] == 2
    assert d["weakness"] is not None


def test_thirty_day_fallback(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, "b", uid, 20)
    _game(db, "c", uid, 60)
    make_blunder(db, game_id="b", move_number=2, centipawn_loss=300)
    make_blunder(db, game_id="c", move_number=2, centipawn_loss=900)
    d = verified_user_client.get("/api/stats/focus").json()
    assert d["mistake_window_days"] == 30
    assert d["mistake"]["game_id"] == "b"


def test_null_when_nothing_big_enough(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, "a", uid, 1)
    make_blunder(db, game_id="a", move_number=2, centipawn_loss=149)
    d = verified_user_client.get("/api/stats/focus").json()
    assert d["mistake"] is None and d["mistake_window_days"] is None
    assert d["weakness"] is not None  # analyzed game exists


def test_tie_goes_to_most_recent_game_then_lowest_move(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, "old", uid, 5)
    _game(db, "new", uid, 1)
    make_blunder(db, game_id="old", move_number=2, centipawn_loss=300)
    make_blunder(db, game_id="new", move_number=10, centipawn_loss=300)
    make_blunder(db, game_id="new", move_number=6, centipawn_loss=300)
    m = verified_user_client.get("/api/stats/focus").json()["mistake"]
    assert (m["game_id"], m["move_number"]) == ("new", 6)


def test_mistake_needs_best_move(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, "a", uid, 1)
    mv = make_blunder(db, game_id="a", move_number=2, centipawn_loss=500)
    mv.best_move_uci = None
    db.commit()
    assert verified_user_client.get("/api/stats/focus").json()["mistake"] is None


def test_other_user_excluded(verified_user_client, db):
    _game(db, "theirs", OTHER, 1)
    make_blunder(db, game_id="theirs", move_number=2, centipawn_loss=800)
    pm = make_move_analysis(db, game_id="theirs", move_number=4, centipawn_loss=100)
    db.add(PuzzleProgress(user_id=OTHER, move_analysis_id=pm.id, next_review=NOW - timedelta(days=1)))
    db.commit()
    d = verified_user_client.get("/api/stats/focus").json()
    assert d["mistake"] is None and d["puzzles_due"] == 0
    assert d["games_analyzed"] == 0 and d["weakness"] is None


def test_puzzles_due_counts_only_due_and_own(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, "a", uid, 1)
    ms = [make_move_analysis(db, game_id="a", move_number=i * 2, centipawn_loss=100) for i in range(3)]
    db.add_all([
        PuzzleProgress(user_id=uid, move_analysis_id=ms[0].id, next_review=NOW - timedelta(hours=1)),
        PuzzleProgress(user_id=uid, move_analysis_id=ms[1].id, next_review=NOW + timedelta(days=3)),
        PuzzleProgress(user_id=OTHER, move_analysis_id=ms[2].id, next_review=NOW - timedelta(hours=1)),
    ])
    db.commit()
    assert verified_user_client.get("/api/stats/focus").json()["puzzles_due"] == 1


def test_weakness_keys_match_selector_inputs(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, "a", uid, 1)
    make_move_analysis(db, game_id="a", move_number=0)
    w = verified_user_client.get("/api/stats/focus").json()["weakness"]
    assert set(w) == {
        "phase_accuracy", "missed_tactics", "blunder_rate_normal",
        "blunder_rate_time_trouble", "white_stats", "black_stats",
        "endgame_conversion_rate", "games_analyzed",
    }


def test_latest_game_id(verified_user_client, db):
    uid = _uid(verified_user_client)
    assert verified_user_client.get("/api/stats/focus").json()["latest_game_id"] is None
    _game(db, "older", uid, 9)
    _game(db, "newest", uid, 1)
    _game(db, "mid", uid, 4)
    _game(db, "theirs-newer", OTHER, 0)
    assert verified_user_client.get("/api/stats/focus").json()["latest_game_id"] == "newest"
