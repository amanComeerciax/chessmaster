"""review_flag on GET /api/games: threw a win / came back from losing."""

from datetime import datetime

from sqlalchemy import event

from app.models import AnalysisJob, Game

from .conftest import TEST_ENGINE, make_game, make_move_analysis

OTHER_USER_ID = "22222222-2222-2222-2222-222222222222"


def _uid(client):
    return client.get("/api/users/me").json()["id"]


def _game(db, uid, gid, result, evals, *, opp_moves=()):
    make_game(db, id=gid, platform_id=gid, user_id=uid, result=result)
    for i, ev in enumerate(evals):
        make_move_analysis(db, game_id=gid, move_number=i * 2, eval_before=ev)
    for j, ev in enumerate(opp_moves):
        make_move_analysis(
            db, game_id=gid, move_number=j * 2 + 1, is_player_move=0, eval_before=ev
        )


def _flags(client):
    return {g["id"]: g["review_flag"] for g in client.get("/api/games").json()}


def test_threw_win_and_comeback(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, uid, "tw", "loss", [20, 450, -200])
    _game(db, uid, "cb", "win", [-10, -450, 100])
    f = _flags(verified_user_client)
    assert f["tw"] == "threw_win"
    assert f["cb"] == "comeback"


def test_thresholds_are_inclusive_and_strict_otherwise(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, uid, "at", "loss", [300])
    _game(db, uid, "below", "loss", [299.9])
    _game(db, uid, "cb_at", "win", [-300])
    _game(db, uid, "cb_above", "win", [-299.9])
    f = _flags(verified_user_client)
    assert f["at"] == "threw_win"
    assert f["below"] is None
    assert f["cb_at"] == "comeback"
    assert f["cb_above"] is None


def test_wrong_result_gets_no_flag(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, uid, "won_big", "win", [500, 600])  # winning and won: fine
    _game(db, uid, "lost_big", "loss", [-500, -600])  # losing and lost: fine
    f = _flags(verified_user_client)
    assert f["won_big"] is None and f["lost_big"] is None


def test_draw_is_never_flagged(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, uid, "d1", "draw", [800, -800])
    assert _flags(verified_user_client)["d1"] is None


def test_unanalyzed_game_has_null_flag(verified_user_client, db):
    uid = _uid(verified_user_client)
    make_game(db, id="raw", platform_id="raw", user_id=uid, result="loss")
    assert _flags(verified_user_client)["raw"] is None


def test_null_evals_ignored(verified_user_client, db):
    uid = _uid(verified_user_client)
    _game(db, uid, "nulls", "loss", [None, None])
    _game(db, uid, "mixed", "loss", [None, 350])
    f = _flags(verified_user_client)
    assert f["nulls"] is None
    assert f["mixed"] == "threw_win"


def test_only_player_moves_count(verified_user_client, db):
    uid = _uid(verified_user_client)
    # Opponent-move evals are huge but must not trigger a flag.
    _game(db, uid, "opp", "loss", [0, -50], opp_moves=[900])
    assert _flags(verified_user_client)["opp"] is None


def test_other_users_moves_do_not_leak(verified_user_client, db):
    uid = _uid(verified_user_client)
    make_game(db, id="mine", platform_id="mine", user_id=uid, result="loss")
    make_game(db, id="theirs", platform_id="theirs", user_id=OTHER_USER_ID, result="loss")
    make_move_analysis(db, game_id="theirs", move_number=0, eval_before=900)
    data = verified_user_client.get("/api/games").json()
    assert [g["id"] for g in data] == ["mine"]
    assert data[0]["review_flag"] is None


def _count(client):
    stmts = []

    def hook(conn, cursor, statement, *a):
        stmts.append(statement)

    event.listen(TEST_ENGINE, "before_cursor_execute", hook)
    try:
        assert client.get("/api/games").status_code == 200
    finally:
        event.remove(TEST_ENGINE, "before_cursor_execute", hook)
    return len(stmts)


def test_query_count_constant(verified_user_client, db):
    uid = _uid(verified_user_client)
    for i in range(2):
        _game(db, uid, f"a{i}", "loss", [400, -100])
    two = _count(verified_user_client)
    for i in range(8):
        _game(db, uid, f"b{i}", "loss", [400, -100])
        db.add(AnalysisJob(game_id=f"b{i}", user_id=uid, status="completed"))
    db.commit()
    assert _count(verified_user_client) == two


def test_analyzed_ids_limited_to_page(verified_user_client, db):
    uid = _uid(verified_user_client)
    make_game(db, id="p1", platform_id="p1", user_id=uid, played_at=datetime(2025, 1, 2))
    make_game(db, id="p2", platform_id="p2", user_id=uid, played_at=datetime(2025, 1, 1))
    db.add(AnalysisJob(game_id="p2", user_id=uid, status="completed"))
    db.commit()
    r = verified_user_client.get("/api/games?per_page=1").json()
    assert [g["id"] for g in r] == ["p1"] and r[0]["is_analyzed"] is False
    r2 = verified_user_client.get("/api/games?per_page=1&page=2").json()
    assert r2[0]["id"] == "p2" and r2[0]["is_analyzed"] is True
