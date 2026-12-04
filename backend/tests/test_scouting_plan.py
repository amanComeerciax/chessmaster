"""Scout: colour-correct records, sample moves, plan per colour, statuses."""

from datetime import datetime
from unittest.mock import AsyncMock, patch
from uuid import UUID

import httpx
import pytest
from sqlalchemy import event

from app.services.scouting_service import ScoutingService

from .conftest import TEST_USER_ID, make_game
from .test_scouting import _opp_game

_UID = UUID(TEST_USER_ID)
E4 = '[Event "x"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 *'
D4 = '[Event "x"]\n\n1. d4 d5 2. c4 e6 *'


def _scout(db, games, platform="chesscom"):
    import asyncio

    svc = ScoutingService(db, user_id=_UID)
    with patch.object(svc._chesscom, "fetch_recent_games", AsyncMock(return_value=games)):
        return asyncio.run(svc.scout_opponent("opp", platform))


def _mine(db, n, eco, color, result):
    for i in range(n):
        make_game(db, id=f"{eco}{color}{result}{i}", platform_id=f"{eco}{color}{result}{i}",
                  opening_eco=eco, player_color=color, result=result)


def test_record_is_colour_correct(db):
    # Opponent plays White C50 -> only my BLACK C50 games count.
    _mine(db, 2, "C50", "black", "win")
    _mine(db, 1, "C50", "black", "draw")
    _mine(db, 5, "C50", "white", "loss")
    report = _scout(db, [_opp_game(eco="C50", name="Italian", color="white")])
    rec = report["opponent_white_openings"][0]["your_record"]
    assert rec == {"games": 3, "wins": 2, "draws": 1, "losses": 0, "score_pct": 83.3}
    # legacy cross-reference still ignores colour
    assert report["cross_reference"]["your_record_vs_their_white_openings"][0]["your_games"] == 8


def test_score_null_under_three_games(db):
    _mine(db, 2, "C50", "black", "win")
    report = _scout(db, [_opp_game(eco="C50", color="white")])
    rec = report["opponent_white_openings"][0]["your_record"]
    assert rec["games"] == 2 and rec["score_pct"] is None


def test_query_count_constant(db):
    def count(n_openings):
        games = [_opp_game(eco=f"C{i:02d}", color=c) for i in range(n_openings) for c in ("white", "black")]
        n = []
        eng = db.get_bind()
        cb = lambda *a, **k: n.append(1)
        event.listen(eng, "before_cursor_execute", cb)
        try:
            _scout(db, games)
        finally:
            event.remove(eng, "before_cursor_execute", cb)
        return len(n)

    assert count(1) == count(8) == 1


def test_sample_moves_from_most_recent_game(db):
    old = _opp_game(eco="C50", color="white", played_at=datetime(2025, 1, 1))
    old["pgn"] = D4
    new = _opp_game(eco="C50", color="white", played_at=datetime(2025, 6, 1))
    new["pgn"] = E4
    report = _scout(db, [old, new])
    assert report["opponent_white_openings"][0]["sample_moves_san"] == \
        ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6"]


def test_no_pgn_gives_empty_sample_and_first_moves(db):
    report = _scout(db, [_opp_game(eco="C50", color="white")])
    assert report["opponent_white_openings"][0]["sample_moves_san"] == []
    assert report["first_moves"] == {"white": []}


def test_first_moves_top3(db):
    games = []
    for pgn, n in ((E4, 3), (D4, 2)):
        for i in range(n):
            g = _opp_game(eco="C50", color="white")
            g["pgn"] = pgn
            games.append(g)
    games.append(_opp_game(eco="B20", color="black"))
    fm = _scout(db, games)["first_moves"]["white"]
    assert fm == [{"move": "e4", "games": 3, "pct": 60.0}, {"move": "d4", "games": 2, "pct": 40.0}]


def test_plan_kinds(db):
    # opponent White C50 (you Black): you score badly -> avoid. Opponent Black B20 (you White): no data -> expect.
    _mine(db, 4, "C50", "black", "loss")
    games = [_opp_game(eco="C50", name="Italian", color="white")] * 2 + \
        [_opp_game(eco="B20", name="Sicilian", color="black")]
    plan = _scout(db, games)["plan"]
    assert plan["as_black"] == {"kind": "avoid", "eco": "C50", "name": "Italian"}
    assert plan["as_white"] == {"kind": "expect", "eco": "B20", "name": "Sicilian"}


def test_plan_none_when_no_openings_of_a_colour(db):
    plan = _scout(db, [_opp_game(eco="C50", color="white")])["plan"]
    assert plan["as_white"] == {"kind": "none", "eco": "", "name": ""}


def test_plan_expect_when_record_too_small(db):
    _mine(db, 2, "C50", "black", "loss")
    plan = _scout(db, [_opp_game(eco="C50", name="Italian", color="white")])["plan"]
    assert plan["as_black"]["kind"] == "expect"


def test_other_user_excluded(db):
    other = "00000000-0000-0000-0000-0000000000ff"
    for i in range(4):
        make_game(db, id=f"o{i}", platform_id=f"o{i}", user_id=other, opening_eco="C50",
                  player_color="black", result="win")
    rec = _scout(db, [_opp_game(eco="C50", color="white")])["opponent_white_openings"][0]["your_record"]
    assert rec["games"] == 0


def test_latest_rating_separate_from_legacy_rating(db):
    games = [
        _opp_game(rating=1500, played_at=datetime(2025, 1, 1)),
        _opp_game(rating=1700, played_at=datetime(2025, 6, 1)),
    ]
    opp = _scout(db, games)["opponent"]
    assert opp["rating"] == 1500 and opp["latest_rating"] == 1700


def test_status_ok_and_no_games(db):
    assert _scout(db, [_opp_game()])["status"] == "ok"
    assert _scout(db, [])["status"] == "no_games"


def _raising(exc):
    import asyncio

    svc = ScoutingService(db_holder[0], user_id=_UID)
    with patch.object(svc._chesscom, "fetch_recent_games", AsyncMock(side_effect=exc)):
        return asyncio.run(svc.scout_opponent("opp", "chesscom"))


db_holder: list = []


def test_status_unavailable_on_network_error(db):
    db_holder[:] = [db]
    report = _raising(httpx.ConnectError("boom"))
    assert report["status"] == "unavailable"
    assert "boom" not in str(report)


def test_status_not_found_service_and_http_404(db, verified_user_client):
    db_holder[:] = [db]
    req = httpx.Request("GET", "https://x")
    exc = httpx.HTTPStatusError("nf", request=req, response=httpx.Response(404, request=req))
    assert _raising(exc)["status"] == "not_found"
    with patch("app.services.scouting_service.ChessComClient.fetch_recent_games",
               AsyncMock(side_effect=exc)):
        resp = verified_user_client.post("/api/scouting/scout", json={
            "opponent_username": "ghost", "platform": "chesscom"})
    assert resp.status_code == 404


def test_http_response_includes_new_fields(verified_user_client):
    with patch("app.services.scouting_service.ChessComClient.fetch_recent_games",
               AsyncMock(return_value=[_opp_game(eco="C50", color="white")])):
        data = verified_user_client.post("/api/scouting/scout", json={
            "opponent_username": "x", "platform": "chesscom"}).json()
    assert data["status"] == "ok"
    assert data["plan"]["as_black"]["kind"] == "expect"
    assert data["opponent_white_openings"][0]["your_record"]["games"] == 0
