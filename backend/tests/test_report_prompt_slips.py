"""Prompt tells the coach to fit advice to the time control and to respect small samples."""

from types import SimpleNamespace

from app.services.report_generator import (
    MIN_GAMES_TO_JUDGE_OPENING,
    SYSTEM_PROMPT,
    ReportGenerator,
)


def _prompt(time_controls):
    gen = ReportGenerator(None, user_id="u")
    return gen._build_prompt(
        total_games=3, platforms={"pgn": 3}, first_game="a", last_game="b",
        min_rating=None, max_rating=None, patterns=dict(opening_stats=[]),
        time_controls=time_controls,
    )


def test_threshold_is_ten():
    assert MIN_GAMES_TO_JUDGE_OPENING == 10


def test_system_prompt_small_sample_rule():
    assert "fewer than 10 games" in SYSTEM_PROMPT
    assert "suggest playing it more" in SYSTEM_PROMPT


def test_system_prompt_time_rule():
    assert "actual time controls" in SYSTEM_PROMPT
    assert "under 60 seconds" in SYSTEM_PROMPT


def test_time_controls_in_data():
    games = [SimpleNamespace(time_class="bullet", time_control="30")] * 3 + [
        SimpleNamespace(time_class="blitz", time_control="180+2")
    ]
    tcs = ReportGenerator._time_controls(games)
    assert tcs[0] == ("bullet", "30", 3)
    p = _prompt(tcs)
    assert "## Time Controls Played" in p
    assert "bullet (30" in p and "3 games" in p


def test_time_controls_missing_is_unknown():
    assert "Unknown" in _prompt(None)


def test_opening_sections_flag_small_samples():
    p = _prompt([])
    assert "fewer than 10 games is too small a sample" in p
