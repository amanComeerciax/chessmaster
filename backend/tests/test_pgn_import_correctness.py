"""Import correctness: dedupe, unfinished games, name matching, broken moves."""

import uuid
from unittest.mock import patch

from sqlalchemy.exc import IntegrityError

from app.models import Game
from app.services.pgn_import import import_pgn

U1 = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1")
U2 = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2")


def pgn(white="me", black="opp", result="1-0", moves="1. e4 e5 2. Nf3 Nc6", extra=""):
    return (
        f'[Event "x"]\n[Date "2025.06.15"]\n[Round "1"]\n[White "{white}"]\n'
        f'[Black "{black}"]\n[Result "{result}"]\n{extra}\n{moves} {result}\n\n'
    )


class TestDedupe:
    def test_same_file_twice(self, db):
        r1 = import_pgn(db, pgn(), ["me"], U1)
        r2 = import_pgn(db, pgn(), ["me"], U1)
        assert (r1["imported"], r2["imported"], r2["skipped"]) == (1, 0, 1)
        assert db.query(Game).count() == 1

    def test_duplicate_inside_one_file(self, db):
        r = import_pgn(db, pgn() + pgn(), ["me"], U1)
        assert r["imported"] == 1 and r["skipped"] == 1
        assert len(r["imported_ids"]) == 1

    def test_different_users_get_different_ids(self, db):
        r1 = import_pgn(db, pgn(), ["me"], U1)
        r2 = import_pgn(db, pgn(), ["me"], U2)
        assert r1["imported"] == 1 and r2["imported"] == 1
        assert r1["imported_ids"] != r2["imported_ids"]

    def test_old_random_id_row_is_matched_and_untouched(self, db):
        import_pgn(db, pgn(), ["me"], U1)
        g = db.query(Game).one()
        old_id = "11111111-2222-3333-4444-555555555555"
        db.query(Game).filter_by(id=g.id).update({"id": old_id, "platform_id": "abcdef123456"})
        db.commit()
        r = import_pgn(db, pgn(), ["me"], U1)
        assert r["imported"] == 0 and r["skipped"] == 1
        row = db.query(Game).one()
        assert (row.id, row.platform_id) == (old_id, "abcdef123456")

    def test_integrity_error_is_skipped_not_lost(self, db):
        two = pgn() + pgn(moves="1. d4 d5 2. c4 e6")
        real = db.flush
        calls = {"n": 0}

        def flaky(*a, **k):
            calls["n"] += 1
            if calls["n"] == 1:
                raise IntegrityError("x", {}, Exception("dup"))
            return real(*a, **k)

        with patch.object(db, "flush", side_effect=flaky):
            r = import_pgn(db, two, ["me"], U1)
        assert r["skipped"] == 1 and r["imported"] == 1
        assert db.query(Game).count() == 1


class TestUnfinished:
    def test_star_result_not_imported(self, db):
        r = import_pgn(db, pgn(result="*"), ["me"], U1)
        assert r["imported"] == 0 and r["unfinished"] == 1

    def test_missing_result_not_imported(self, db):
        text = '[White "me"]\n[Black "opp"]\n\n1. e4 e5\n'
        r = import_pgn(db, text, ["me"], U1)
        assert r["unfinished"] == 1 and r["imported"] == 0

    def test_checkmate_overrides_star(self, db):
        r = import_pgn(db, pgn(result="*", moves="1. f3 e5 2. g4 Qh4#"), ["me"], U1)
        assert r["imported"] == 1
        g = db.query(Game).one()
        assert g.result == "loss"

    def test_stalemate_overrides_star(self, db):
        fen_game = (
            '[White "me"]\n[Black "opp"]\n[Result "*"]\n'
            '[SetUp "1"]\n[FEN "7k/5Q2/8/8/8/8/8/K7 w - - 0 1"]\n\n1. Qg6 *\n'
        )
        r = import_pgn(db, fen_game, ["me"], U1)
        assert r["imported"] == 1
        assert db.query(Game).one().result == "draw"


class TestNames:
    def test_unmatched_not_imported_and_names_listed(self, db):
        text = pgn("A", "B") + pgn("A", "C", moves="1. d4 d5") + pgn("A", "D", moves="1. c4 c5")
        r = import_pgn(db, text, ["me"], U1)
        assert r["imported"] == 0 and r["unmatched"] == 3
        assert r["names"][0] == "A"
        assert set(r["names"]) == {"A", "B", "C", "D"}

    def test_names_capped_at_twenty(self, db):
        text = "".join(
            f'[White "w{i}"]\n[Black "b{i}"]\n[Result "1-0"]\n\n1. e4 1-0\n\n' for i in range(15)
        )
        r = import_pgn(db, text, ["me"], U1)
        assert len(r["names"]) == 20

    def test_player_name_matches_case_insensitive_trimmed(self, db):
        r = import_pgn(db, pgn("Alice", "B"), ["me"], U1, player_name="  aLICE ")
        assert r["imported"] == 1
        assert db.query(Game).one().player_color == "white"

    def test_player_name_black(self, db):
        r = import_pgn(db, pgn("B", "Alice"), [], U1, player_name="alice")
        assert r["imported"] == 1
        g = db.query(Game).one()
        assert (g.player_color, g.result) == ("black", "loss")

    def test_both_sides_linked_without_player_name_is_unmatched(self, db):
        r = import_pgn(db, pgn("me", "me2"), ["me", "me2"], U1)
        assert r["imported"] == 0 and r["unmatched"] == 1

    def test_both_sides_linked_prefers_player_name(self, db):
        r = import_pgn(db, pgn("me", "me2"), ["me", "me2"], U1, player_name="me2")
        assert r["imported"] == 1
        assert db.query(Game).one().player_color == "black"

    def test_api_player_name_json_and_form(self, verified_user_client, db):
        r = verified_user_client.post("/api/import/pgn-text", json={"pgn": pgn("Zed", "B")})
        assert r.json()["unmatched"] == 1 and r.json()["names"][0] == "Zed"
        r = verified_user_client.post(
            "/api/import/pgn-text", json={"pgn": pgn("Zed", "B"), "player_name": "zed"}
        )
        assert r.json()["imported"] == 1 and len(r.json()["imported_ids"]) == 1
        r = verified_user_client.post(
            "/api/import/pgn",
            files={"file": ("a.pgn", pgn("Zed", "Q").encode(), "text/plain")},
            data={"player_name": "ZED"},
        )
        assert r.json()["imported"] == 1


class TestBrokenAndRatings:
    def test_illegal_first_move_is_a_problem(self, db):
        r = import_pgn(db, pgn(moves="1. Ke5 e5"), ["me"], U1)
        assert r["imported"] == 0
        assert len(r["errors"]) == 1
        assert db.query(Game).count() == 0

    def test_late_illegal_move_keeps_legal_part(self, db):
        r = import_pgn(db, pgn(moves="1. e4 e5 2. Ke5"), ["me"], U1)
        assert r["imported"] == 1

    def test_missing_rating_stored_as_zero(self, db):
        import_pgn(db, pgn(extra='[WhiteElo "?"]\n[BlackElo "1500"]'), ["me"], U1)
        g = db.query(Game).one()
        assert (g.player_rating, g.opponent_rating) == (0, 1500)
