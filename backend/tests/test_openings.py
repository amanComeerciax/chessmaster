"""Opening tree: colour split, sample moves, first mistake, query count."""

from datetime import datetime

from sqlalchemy import event

from app.models import Game
from app.services.opening_service import OpeningService

from .conftest import TEST_USER_ID, TEST_ENGINE, make_game, make_move_analysis

OTHER_USER = "00000000-0000-0000-0000-000000000002"
PGN = '[Event "T"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 *'


def _svc(db, user=TEST_USER_ID):
    return OpeningService(db, user_id=user)


def _row(tree, eco, color):
    return next(r for r in tree if r["eco"] == eco and r["color"] == color)


def _game(db, gid, **kw):
    return make_game(db, id=gid, platform_id=gid, **kw)


def test_colour_split(db):
    _game(db, "a", player_color="white", opening_eco="C60")
    _game(db, "b", player_color="black", opening_eco="C60")
    _game(db, "c", player_color="white", opening_eco="C60", result="loss")
    tree = _svc(db).get_tree()
    assert len(tree) == 2
    w = _row(tree, "C60", "white")
    assert (w["games"], w["wins"], w["losses"], w["draws"]) == (2, 1, 1, 0)
    assert _row(tree, "C60", "black")["games"] == 1
    assert tree[0]["color"] == "white"  # sorted games desc


def test_sample_moves_most_recent_and_eight_plies(db):
    old = _game(db, "old", played_at=datetime(2025, 1, 1))
    new = _game(db, "new", played_at=datetime(2025, 9, 1))
    old.pgn = '[Event "T"]\n\n1. d4 d5 *'
    new.pgn = PGN
    db.commit()
    row = _svc(db).get_tree()[0]
    assert row["sample_moves_san"] == ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6"]


def test_bad_pgn_no_crash(db):
    g = _game(db, "bad")
    g.pgn = "not a pgn at all ###"
    db.commit()
    row = _svc(db).get_tree()[0]
    assert row["sample_moves_san"] == []
    g.pgn = '[Event "T"]\n\n1. e4 e5 2. Qxz9 *'
    db.commit()
    assert _svc(db).get_tree()[0]["sample_moves_san"] == ["e4", "e5"]


def test_first_mistake_picks_highest_opening_loss(db):
    _game(db, "g1")
    _game(db, "g2")
    make_move_analysis(db, game_id="g1", move_number=2, centipawn_loss=80)
    top = make_move_analysis(db, game_id="g2", move_number=4, centipawn_loss=200)
    make_move_analysis(db, game_id="g1", move_number=30, centipawn_loss=900, game_phase="middlegame")
    make_move_analysis(db, game_id="g1", move_number=3, centipawn_loss=900, is_player_move=0)
    row = _svc(db).get_tree()[0]
    assert row["first_mistake"]["move_analysis_id"] == top.id
    assert row["first_mistake"]["game_id"] == "g2"


def test_first_mistake_tie_lowest_move_number(db):
    _game(db, "g1")
    make_move_analysis(db, game_id="g1", move_number=8, centipawn_loss=100)
    early = make_move_analysis(db, game_id="g1", move_number=4, centipawn_loss=100)
    row = _svc(db).get_tree()[0]
    assert row["first_mistake"]["move_analysis_id"] == early.id


def test_first_mistake_null_below_threshold(db):
    _game(db, "g1")
    make_move_analysis(db, game_id="g1", move_number=2, centipawn_loss=49)
    assert _svc(db).get_tree()[0]["first_mistake"] is None


def test_avg_cpl_player_moves_only(db):
    _game(db, "g1")
    make_move_analysis(db, game_id="g1", move_number=0, centipawn_loss=10)
    make_move_analysis(db, game_id="g1", move_number=2, centipawn_loss=21)
    make_move_analysis(db, game_id="g1", move_number=1, centipawn_loss=999, is_player_move=0)
    assert _svc(db).get_tree()[0]["avg_cpl"] == 15.5


def test_other_users_excluded(db):
    _game(db, "mine")
    make_game(db, id="theirs", platform_id="theirs", user_id=OTHER_USER)
    make_move_analysis(db, game_id="theirs", move_number=2, centipawn_loss=300)
    tree = _svc(db).get_tree()
    assert len(tree) == 1 and tree[0]["games"] == 1
    assert tree[0]["first_mistake"] is None
    assert _svc(db, OTHER_USER).get_tree()[0]["first_mistake"] is not None


def test_filters(db):
    _game(db, "a", platform="chesscom", time_class="rapid")
    _game(db, "b", platform="lichess", time_class="blitz", opening_eco="B20")
    assert [r["eco"] for r in _svc(db).get_tree(platform="lichess")] == ["B20"]
    assert [r["eco"] for r in _svc(db).get_tree(time_class="rapid")] == ["B12"]


def test_legacy_keys_unchanged(db):
    _game(db, "a")
    row = _svc(db).get_tree()[0]
    assert {"eco", "name", "games", "wins", "losses", "draws", "avg_cpl"} <= set(row)
    assert row["name"] == "Caro-Kann Defense"


def _count_queries(db, n_openings):
    for i in range(n_openings):
        gid = f"q{n_openings}_{i}"
        _game(db, gid, opening_eco=f"A{i:02d}")
        make_move_analysis(db, game_id=gid, move_number=2, centipawn_loss=120)
    stmts = []

    def hook(conn, cursor, statement, *a):
        stmts.append(statement)

    event.listen(TEST_ENGINE, "before_cursor_execute", hook)
    try:
        _svc(db).get_tree()
    finally:
        event.remove(TEST_ENGINE, "before_cursor_execute", hook)
    return len(stmts)


def test_query_count_constant(db):
    two = _count_queries(db, 2)
    db.query(Game).delete()
    db.commit()
    six = _count_queries(db, 6)
    assert two == six
