"""Tests for Peer Comparison feature."""

import pytest

from app.services.peer_comparison import PeerComparisonService, _get_rating_band

from .conftest import TEST_USER_ID, make_game, make_move_analysis


class TestRatingBand:
    def test_low_rating(self):
        assert _get_rating_band(400) == "0-600"

    def test_mid_rating(self):
        assert _get_rating_band(1100) == "1000-1200"

    def test_high_rating(self):
        assert _get_rating_band(2100) == "2000+"

    def test_boundary(self):
        assert _get_rating_band(1000) == "1000-1200"
        assert _get_rating_band(999) == "800-1000"


class TestPeerComparison:
    def _setup_games(self, db, count=6, rating=1100, blunder_pct=0.3):
        for i in range(count):
            gid = f"g{i}"
            make_game(
                db, id=gid, platform_id=gid,
                player_rating=rating,
                result="win" if i < count // 2 else "loss",
            )
            # Add some moves
            make_move_analysis(
                db, game_id=gid, move_number=5,
                game_phase="opening", centipawn_loss=20.0,
                classification="good",
            )
            make_move_analysis(
                db, game_id=gid, move_number=15,
                game_phase="middlegame", centipawn_loss=40.0,
                classification="good" if i < count * (1 - blunder_pct) else "blunder",
            )
            make_move_analysis(
                db, game_id=gid, move_number=30,
                game_phase="endgame", centipawn_loss=60.0,
                classification="good",
            )

    def test_returns_comparison(self, db):
        self._setup_games(db)

        service = PeerComparisonService(db, user_id=TEST_USER_ID)
        report = service.get_comparison()

        assert report["rating_band"] == "1000-1200"
        assert report["games_analyzed"] == 6
        assert len(report["comparisons"]) == 7  # 7 metrics

    def test_identifies_strengths(self, db):
        # Create games with very low blunder rate (better than peers)
        for i in range(6):
            gid = f"g{i}"
            make_game(db, id=gid, platform_id=gid, player_rating=1100)
            make_move_analysis(
                db, game_id=gid, move_number=10,
                game_phase="middlegame", centipawn_loss=5.0,
                classification="good",
            )

        service = PeerComparisonService(db, user_id=TEST_USER_ID)
        report = service.get_comparison()

        # With 0% blunder rate and 5 CPL, should have strengths
        assert len(report["strengths"]) > 0

    def test_identifies_weaknesses(self, db):
        # Create games with very high CPL (worse than peers)
        for i in range(6):
            gid = f"g{i}"
            make_game(db, id=gid, platform_id=gid, player_rating=1100)
            make_move_analysis(
                db, game_id=gid, move_number=10,
                game_phase="middlegame", centipawn_loss=200.0,
                classification="blunder",
            )

        service = PeerComparisonService(db, user_id=TEST_USER_ID)
        report = service.get_comparison()

        assert len(report["weaknesses"]) > 0

    def test_not_enough_games(self, db):
        make_game(db, id="g0", platform_id="g0", player_rating=1100)

        service = PeerComparisonService(db, user_id=TEST_USER_ID)
        report = service.get_comparison()

        assert report["games_analyzed"] == 0
        assert "Not enough" in report["recommendations"][0]

    def test_recommendations_generated(self, db):
        self._setup_games(db)

        service = PeerComparisonService(db, user_id=TEST_USER_ID)
        report = service.get_comparison()

        assert len(report["recommendations"]) > 0

    def test_verdicts_correct(self, db):
        # Create games where user CPL is much lower than benchmark
        for i in range(6):
            gid = f"g{i}"
            make_game(db, id=gid, platform_id=gid, player_rating=1100)
            make_move_analysis(
                db, game_id=gid, move_number=5,
                game_phase="opening", centipawn_loss=5.0,
                classification="good",
            )

        service = PeerComparisonService(db, user_id=TEST_USER_ID)
        report = service.get_comparison()

        cpl_comp = next(c for c in report["comparisons"] if c["metric"] == "Average CPL")
        assert cpl_comp["verdict"] == "better"  # lower CPL is better


class TestPeerFilters:
    def test_platform_filter(self, db):
        for i in range(6):
            make_game(db, id=f"cc{i}", platform_id=f"cc{i}",
                      platform="chesscom", player_rating=1100)
            make_move_analysis(db, game_id=f"cc{i}", move_number=5,
                              game_phase="opening", centipawn_loss=20.0)
        for i in range(6):
            make_game(db, id=f"li{i}", platform_id=f"li{i}",
                      platform="lichess", player_rating=1500)
            make_move_analysis(db, game_id=f"li{i}", move_number=5,
                              game_phase="opening", centipawn_loss=20.0)

        service = PeerComparisonService(db, user_id=TEST_USER_ID)
        cc = service.get_comparison(platform="chesscom")
        li = service.get_comparison(platform="lichess")

        assert cc["rating_band"] == "1000-1200"
        assert li["rating_band"] == "1400-1600"


class TestPeerAPI:
    def test_get_comparison_empty(self, verified_user_client):
        resp = verified_user_client.get("/api/peer-comparison")
        assert resp.status_code == 200
        data = resp.json()
        assert data["games_analyzed"] == 0

    def test_get_comparison_with_data(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        for i in range(6):
            gid = f"g{i}"
            make_game(db, id=gid, platform_id=gid, player_rating=1100, user_id=uid)
            make_move_analysis(db, game_id=gid, move_number=5,
                              game_phase="opening", centipawn_loss=20.0)

        resp = verified_user_client.get("/api/peer-comparison")
        assert resp.status_code == 200
        data = resp.json()
        assert data["rating_band"] == "1000-1200"
        assert len(data["comparisons"]) == 7

    def test_get_comparison_with_filters(self, verified_user_client, db):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        for i in range(6):
            gid = f"g{i}"
            make_game(db, id=gid, platform_id=gid, player_rating=1100,
                      time_class="blitz", user_id=uid)
            make_move_analysis(db, game_id=gid, move_number=5,
                              game_phase="opening", centipawn_loss=20.0)

        resp = verified_user_client.get("/api/peer-comparison?time_class=rapid")
        assert resp.status_code == 200
        assert resp.json()["games_analyzed"] == 0



# ── Pool-aware peer rows ──

from datetime import datetime, timedelta  # noqa: E402

from sqlalchemy import event  # noqa: E402

BASE = datetime(2025, 6, 15, 12, 0)


def _games(db, n, *, prefix="p", platform="chesscom", time_class="rapid",
           rating=1100, wins=0, start=0, other_user=None, moves=None):
    """n games; the first `wins` are wins. moves: (phase, cpl, classification, count) per game."""
    kw = {"user_id": other_user} if other_user else {}
    for i in range(n):
        gid = f"{prefix}{i}"
        make_game(
            db, id=gid, platform_id=gid, platform=platform,
            time_class=time_class, player_rating=rating,
            result="win" if i < wins else "loss",
            played_at=BASE + timedelta(days=start + i), **kw,
        )
        n_mv = 0
        for phase, cpl, cls, count in (moves or []):
            for _ in range(count):
                make_move_analysis(
                    db, game_id=gid, move_number=n_mv, game_phase=phase,
                    centipawn_loss=cpl, classification=cls,
                )
                n_mv += 1


def _row(report, key):
    return next(r for r in report["peer"]["rows"] if r["key"] == key)


def _svc(db):
    return PeerComparisonService(db, user_id=TEST_USER_ID)


class TestPeerPool:
    def test_pool_is_most_games_in_window(self, db):
        _games(db, 8, prefix="a", platform="chesscom", time_class="rapid", rating=1100)
        _games(db, 6, prefix="b", platform="lichess", time_class="blitz", rating=1700, start=8)
        rep = _svc(db).get_comparison()
        assert rep["pool"] == {"platform": "chesscom", "time_class": "rapid"}
        assert rep["peer"]["rating"] == 1100
        assert rep["peer"]["games"] == 8
        assert rep["peer"]["band"] == "1000-1200"
        assert (rep["peer"]["band_low"], rep["peer"]["band_high"]) == (1000, 1200)
        assert rep["peer"]["source"] == "estimate"

    def test_old_games_outside_window_excluded(self, db):
        _games(db, 10, prefix="old", platform="chesscom", rating=900)
        _games(db, 6, prefix="new", platform="lichess", rating=1500, start=400)
        rep = _svc(db).get_comparison()
        assert rep["pool"]["platform"] == "lichess"
        assert rep["peer"]["games"] == 6
        assert rep["peer"]["band"] == "1400-1600"

    def test_tie_goes_to_latest(self, db):
        _games(db, 6, prefix="a", platform="chesscom", rating=1100)
        _games(db, 6, prefix="b", platform="lichess", rating=1500, start=10)
        assert _svc(db).get_comparison()["pool"]["platform"] == "lichess"

    def test_small_pool_peer_null(self, db):
        _games(db, 4, prefix="a", platform="chesscom", rating=1100)
        _games(db, 4, prefix="b", platform="lichess", rating=1500, start=10)
        rep = _svc(db).get_comparison()
        assert rep["peer"] is None
        assert rep["pool"] is not None

    def test_empty_report_has_null_peer(self, db):
        rep = _svc(db).get_comparison()
        assert rep["peer"] is None and rep["pool"] is None

    def test_top_band_has_null_high(self, db):
        _games(db, 6, rating=2150)
        peer = _svc(db).get_comparison()["peer"]
        assert peer["band"] == "2000+"
        assert (peer["band_low"], peer["band_high"]) == (2000, None)

    def test_other_user_excluded(self, db, verified_user_client):
        uid = verified_user_client.get("/api/users/me").json()["id"]
        _games(db, 10, prefix="o", rating=1900, other_user=uid)
        _games(db, 6, prefix="m", rating=1100)
        peer = _svc(db).get_comparison()["peer"]
        assert peer["games"] == 6
        assert peer["rating"] == 1100


class TestPeerRows:
    # 1100 band: blunder 8.5, opening 35, middlegame 65, endgame 80
    def _moves(self, ocpl, mcpl, ecpl, blunder_cls="good", count=34):
        return [
            ("opening", ocpl, blunder_cls, count),
            ("middlegame", mcpl, "good", count),
            ("endgame", ecpl, "good", count),
        ]

    def test_verdicts(self, db):
        # opening 20 (ahead), middlegame 65 (same), endgame 120 (behind)
        _games(db, 6, rating=1100, moves=self._moves(20, 65, 120))
        rep = _svc(db).get_comparison()
        assert _row(rep, "opening")["verdict"] == "ahead"
        assert _row(rep, "middlegame")["verdict"] == "same"
        assert _row(rep, "endgame")["verdict"] == "behind"
        assert [r["key"] for r in rep["peer"]["rows"]] == [
            "blunder_rate", "opening", "middlegame", "endgame", "win_rate",
        ]

    def test_direction_flip_lower_cpl_positive(self, db):
        _games(db, 6, rating=1100, moves=self._moves(17.5, 65, 160))
        rep = _svc(db).get_comparison()
        assert _row(rep, "opening")["score"] == 1.0  # 50% lower, clamped
        assert _row(rep, "endgame")["score"] == -1.0  # 100% higher, clamped
        assert _row(rep, "middlegame")["score"] == 0.0
        assert _row(rep, "opening")["higher_is_better"] is False

    def test_score_scaling(self, db):
        # opening 28 vs 35 -> -20% rel -> +0.4
        _games(db, 6, rating=1100, moves=self._moves(28, 65, 80))
        assert _row(_svc(db).get_comparison(), "opening")["score"] == 0.4

    def test_below_move_threshold_not_enough(self, db):
        _games(db, 6, rating=1100, moves=self._moves(20, 65, 120, count=5))  # 30 per phase, 90 total
        rep = _svc(db).get_comparison()
        for k in ("blunder_rate", "opening", "middlegame", "endgame"):
            r = _row(rep, k)
            assert r["your_value"] is None and r["score"] is None
            assert r["verdict"] == "not_enough"
        assert rep["peer"]["edge"] == [] and rep["peer"]["gap"] == []

    def test_no_move_data_never_zero(self, db):
        _games(db, 6, rating=1100)
        rep = _svc(db).get_comparison()
        assert rep["peer"]["analyzed_games"] == 0
        assert all(r["your_value"] is None for r in rep["peer"]["rows"] if r["key"] != "win_rate")

    def test_win_rate_needs_20_games(self, db):
        _games(db, 19, rating=1100, wins=19)
        assert _row(_svc(db).get_comparison(), "win_rate")["verdict"] == "not_enough"

    def test_win_rate_verdicts(self, db):
        _games(db, 20, rating=1100, wins=14)  # 70%
        r = _row(_svc(db).get_comparison(), "win_rate")
        assert (r["verdict"], r["peer_value"], r["your_value"]) == ("ahead", 50.0, 70.0)
        assert r["score"] == 0.8

    def test_win_rate_same_within_3_points(self, db):
        _games(db, 40, rating=1100, wins=21)  # 52.5%
        assert _row(_svc(db).get_comparison(), "win_rate")["verdict"] == "same"

    def test_win_rate_behind(self, db):
        _games(db, 20, rating=1100, wins=6)  # 30%
        assert _row(_svc(db).get_comparison(), "win_rate")["verdict"] == "behind"

    def test_blunder_rate_from_pool(self, db):
        # 34 opening moves per game all blunders -> large rate, behind
        _games(db, 6, rating=1100, moves=self._moves(20, 65, 80, blunder_cls="blunder"))
        r = _row(_svc(db).get_comparison(), "blunder_rate")
        assert r["verdict"] == "behind" and r["your_value"] == 33.3

    def test_edge_gap_order(self, db):
        # blunder 0% (+1.0), opening 17.5 (+1.0), middlegame 52 (+0.4), endgame 100 (-0.5)
        _games(db, 6, rating=1100, moves=self._moves(17.5, 52, 100))
        peer = _svc(db).get_comparison()["peer"]
        assert peer["edge"] == ["blunder_rate", "opening", "middlegame"]
        assert peer["gap"] == ["endgame"]

    def test_legacy_values_unchanged(self, db):
        _games(db, 6, rating=1100, wins=3, moves=self._moves(20, 40, 60))
        rep = _svc(db).get_comparison()
        assert rep["rating_band"] == "1000-1200"
        assert rep["avg_rating"] == 1100
        assert rep["games_analyzed"] == 6
        by = {c["metric"]: c for c in rep["comparisons"]}
        assert by["Opening CPL"]["your_value"] == 20.0
        assert by["Opening CPL"]["peer_average"] == 35
        assert by["Opening CPL"]["verdict"] == "better"
        assert by["Win Rate"]["your_value"] == 50.0
        assert by["Opening CPL"]["key"] == "opening_cpl"
        assert by["Opening CPL"]["higher_is_better"] is False
        assert by["Win Rate"]["higher_is_better"] is True
        assert by["Avg Game Length"]["higher_is_better"] is None


class TestPeerHardening:
    def test_per_move_loss_capped_at_500(self, db):
        # 100 moves per game: 99 at 0 loss + ... use one huge move per phase set
        _games(db, 6, rating=1100, moves=[("opening", 0.0, "good", 33)])
        for i in range(6):
            make_move_analysis(
                db, game_id=f"p{i}", move_number=99, game_phase="opening",
                centipawn_loss=100000.0, classification="good",
            )
        # 6*34 = 204 moves; capped sum = 6*500 = 3000 -> 14.7
        assert _row(_svc(db).get_comparison(), "opening")["your_value"] == 14.7


class TestPeerQueryCount:
    def _count(self, db, n):
        _games(db, n, prefix=f"q{n}_", rating=1100,
               moves=[("opening", 20.0, "good", 2), ("middlegame", 40.0, "good", 2)])
        stmts = []

        def _cb(conn, cursor, statement, *a):
            stmts.append(statement)

        engine = db.get_bind()
        event.listen(engine, "before_cursor_execute", _cb)
        try:
            _svc(db).get_comparison()
        finally:
            event.remove(engine, "before_cursor_execute", _cb)
        return len(stmts)

    def test_query_count_constant(self, db):
        small = self._count(db, 10)
        # reuse same db with more games: counts must not scale with game count
        large = self._count(db, 40)
        assert small == large
