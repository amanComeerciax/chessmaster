"""Rating 0 means unknown (imported PGN without Elo). Readers must ignore it."""

from datetime import datetime, timedelta

from app.services.digest_service import DigestService
from app.services.export_service import ExportService
from app.services.peer_comparison import PeerComparisonService
from app.services.rating_predictor import RatingPredictor
from app.services.report_generator import ReportGenerator
from app.services.tilt_detector import TiltDetector
from tests.conftest import TEST_USER_ID, make_game

BASE = datetime(2025, 6, 15, 12, 0)


def games(db, specs):
    """specs: list of (player_rating, opponent_rating, result)."""
    for i, (pr, orr, res) in enumerate(specs):
        make_game(
            db, id=f"g{i}", platform_id=f"g{i}", player_rating=pr, opponent_rating=orr,
            result=res, played_at=BASE + timedelta(minutes=10 * i),
        )


def test_report_prompt_range_ignores_zero_and_says_unknown(db):
    gen = ReportGenerator(db, user_id=TEST_USER_ID)
    base = dict(total_games=2, platforms={"pgn": 2}, first_game="a", last_game="b", patterns={})
    p = gen._build_prompt(min_rating=1200, max_rating=1400, **base)
    assert "Rating range: 1200-1400" in p
    p = gen._build_prompt(min_rating=None, max_rating=None, **base)
    assert "Rating range: unknown" in p


def test_digest_best_win_ignores_unknown_opponent(db):
    games(db, [(1500, 0, "win"), (1500, 1400, "win"), (1500, 1700, "loss")])
    hl = DigestService(db, user_id=TEST_USER_ID)._highlights(
        DigestService(db, user_id=TEST_USER_ID)._get_games(datetime(2020, 1, 1), None, None)
    )
    best = [h for h in hl if h["type"] == "best_win"][0]
    assert best["opponent_rating"] == 1400


def test_digest_no_best_win_when_all_unknown(db):
    games(db, [(0, 0, "win"), (0, 0, "win")])
    svc = DigestService(db, user_id=TEST_USER_ID)
    hl = svc._highlights(svc._get_games(datetime(2020, 1, 1), None, None))
    assert not [h for h in hl if h["type"] in ("best_win", "upset")]


def test_digest_upset_ignores_unknown(db):
    games(db, [(0, 1800, "win"), (1500, 0, "win")])
    svc = DigestService(db, user_id=TEST_USER_ID)
    hl = svc._highlights(svc._get_games(datetime(2020, 1, 1), None, None))
    assert not [h for h in hl if h["type"] == "upset"]


def test_tilt_session_change_and_drops_skip_zero(db):
    games(db, [(1500, 0, "win"), (0, 0, "loss"), (1400, 0, "loss"), (0, 0, "loss"), (1380, 0, "loss")])
    t = TiltDetector(db, user_id=TEST_USER_ID)
    rep = t.analyze()
    assert rep["sessions"][0]["rating_change"] == -120
    assert rep["rating_drops"][0]["peak_rating"] == 1500
    assert rep["rating_drops"][0]["low_rating"] == 1380
    ratings = [g["rating"] for g in rep["sessions"][0]["games"]] if "games" in rep["sessions"][0] else []
    assert 0 not in ratings


def test_tilt_all_unknown_has_no_drops_or_change(db):
    games(db, [(0, 0, "win"), (0, 0, "loss"), (0, 0, "loss")])
    rep = TiltDetector(db, user_id=TEST_USER_ID).analyze()
    assert rep["rating_drops"] == []
    assert rep["sessions"][0]["rating_change"] == 0


def test_stats_overview_rating_history_skips_zero(verified_user_client, db):
    uid = verified_user_client.get("/api/users/me").json()["id"]
    for i, pr in enumerate([1500, 0, 1520]):
        make_game(db, id=f"s{i}", platform_id=f"s{i}", user_id=uid, player_rating=pr,
                  played_at=BASE + timedelta(days=i))
    data = verified_user_client.get("/api/stats/overview").json()
    assert [r["rating"] for r in data["rating_history"]] == [1500, 1520]
    assert data["total_games"] == 3


def test_peer_comparison_ignores_zero_rated_pool(db):
    games(db, [(0, 0, "win")] * 12)
    assert PeerComparisonService(db, user_id=TEST_USER_ID)._build_peer(None, None) == (None, None)


def test_rating_predictor_ignores_zero(db):
    games(db, [(1500, 0, "win"), (0, 0, "win"), (1510, 0, "loss"), (0, 0, "win"),
               (1505, 0, "win"), (1520, 0, "win"), (0, 0, "loss"), (1512, 0, "win")])
    rep = RatingPredictor(db, user_id=TEST_USER_ID).get_prediction(now=BASE + timedelta(days=1))
    assert rep["trajectory"]["current_rating"] == 1512
    assert rep["trajectory"]["starting_rating"] == 1500
    assert rep["trajectory"]["valley_rating"] == 1500
    assert rep["trajectory"]["peak_rating"] == 1520


def test_export_summary_ignores_zero(db):
    games(db, [(1500, 0, "win"), (0, 0, "win"), (1520, 0, "loss"), (0, 0, "win")])
    s = ExportService(db, user_id=TEST_USER_ID).export_summary()
    assert s["current_rating"] == 1520 and s["peak_rating"] == 1520
