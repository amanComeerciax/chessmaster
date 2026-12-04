"""Report priorities, cited positions and report language (brief 15a). Anthropic is mocked."""

import asyncio
import json
import uuid
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.models import Report
from app.services import report_generator as rg
from app.services.report_generator import ReportGenerator
from tests.conftest import TEST_USER_ID, make_game

PROSE = "Report text.\n[[pos:11]]\nMore."
OTHER = str(uuid.uuid4())


def _mistake(mid, **kw):
    d = dict(
        move_analysis_id=mid, game_id="g1", move_number=20, player_color="white",
        fen_before="8/8/8/8/8/8/8/8 w - - 0 1", move_uci="e2e4", move_san="e4",
        best_move_uci="d2d4", best_move_san="d4", refutation_uci=None,
        eval_before=50.0, eval_after=-200.0, centipawn_loss=250.0,
        classification="blunder", game_phase="middlegame", tactical_motifs=["fork"],
        opponent="x", played_at=None,
    )
    d.update(kw)
    return d


PATTERNS_STUB = {
    "example_positions": [
        _mistake(11, fen_before="FENSECRET w - - 0 10"),
        _mistake(12, fen_before="FENSECRET2 w - - 0 11"),
    ],
    "motif_examples": {"fork": _mistake(11), "pin": _mistake(13, move_number=31)},
}


def _msg(text, stop_reason="end_turn"):
    m = MagicMock()
    m.content = [MagicMock(text=text)]
    m.stop_reason = stop_reason
    return m


def _prio(*items):
    return _msg(json.dumps({"priorities": list(items)}))


def _p(title="Fix forks", why="You miss forks.", key="puzzles", eid=11):
    return {"title": title, "why": why, "action_key": key, "example_move_analysis_id": eid}


def _run(db, responses, locale="en", patterns=None):
    make_game(db, id="lichess_prio1", user_id=TEST_USER_ID, platform="lichess", platform_id="prio1")
    client = MagicMock()
    client.messages.create = AsyncMock(side_effect=responses)
    gen = ReportGenerator(db, user_id=TEST_USER_ID, locale=locale)
    real = rg.PatternEngine
    with patch("app.services.report_generator.anthropic.AsyncAnthropic", return_value=client), \
         patch("app.services.report_generator.settings") as s, \
         patch("app.services.report_generator.notify_error") as ne, \
         patch.object(rg, "PatternEngine") as pe:
        s.anthropic_api_key = "k"
        s.report_model = "m"
        base = real(db, user_id=TEST_USER_ID).generate_report()
        base.update(patterns if patterns is not None else PATTERNS_STUB)
        pe.return_value.generate_report.return_value = base
        report = asyncio.run(gen.generate())
    return report, client, ne


def _stored(report):
    return json.loads(report.report_json)


def test_happy_path(db):
    r, client, ne = _run(db, [_msg(PROSE), _prio(_p(), _p("Time", "Slow down.", "time_management", 12))])
    d = _stored(r)
    assert [p["action_key"] for p in d["priorities"]] == ["puzzles", "time_management"]
    assert d["priorities"][1]["example_move_analysis_id"] == 12
    assert d["locale"] == "en"
    assert r.report_text == PROSE
    ne.assert_not_called()
    first, second = client.messages.create.call_args_list
    assert first.kwargs["max_tokens"] == 16000
    assert "FENSECRET" not in first.kwargs["messages"][0]["content"]
    assert "id 11:" in first.kwargs["messages"][0]["content"]
    assert "id 13:" in first.kwargs["messages"][0]["content"]  # motif line
    assert first.kwargs["messages"][0]["content"].count("id 11:") == 1  # dup skipped
    assert "[[pos:<id>]]" in first.kwargs["system"]
    assert "output_config" not in first.kwargs
    assert second.kwargs["max_tokens"] == 4000
    fmt = second.kwargs["output_config"]["format"]
    assert fmt["type"] == "json_schema"
    sch = fmt["schema"]
    item = sch["properties"]["priorities"]["items"]
    assert sch["additionalProperties"] is False and item["additionalProperties"] is False
    assert set(item["required"]) == {"title", "why", "action_key", "example_move_analysis_id"}
    assert PROSE in second.kwargs["messages"][0]["content"]


def test_unknown_id_nulled(db):
    r, _, _ = _run(db, [_msg(PROSE), _prio(_p(eid=999))])
    assert _stored(r)["priorities"][0]["example_move_analysis_id"] is None


def test_duplicate_id_second_nulled(db):
    r, _, _ = _run(db, [_msg(PROSE), _prio(_p(eid=11), _p("B", "b why", "openings", 11))])
    ids = [p["example_move_analysis_id"] for p in _stored(r)["priorities"]]
    assert ids == [11, None]


def test_more_than_three_truncated_and_empty_dropped(db):
    items = [_p("  ", "x"), _p("A", "a"), _p("B", "b"), _p("C", "c"), _p("D", "d")]
    r, _, _ = _run(db, [_msg(PROSE), _prio(*items)])
    assert [p["title"] for p in _stored(r)["priorities"]] == ["A", "B", "C"]


def test_unknown_action_key(db):
    r, _, _ = _run(db, [_msg(PROSE), _prio(_p(key="dance"))])
    assert _stored(r)["priorities"][0]["action_key"] == "weaknesses"


def test_invalid_json_twice_saves_prose(db):
    r, client, ne = _run(db, [_msg(PROSE), _msg("nope"), _msg("still nope")])
    assert r.report_text == PROSE
    assert _stored(r)["priorities"] == []
    assert client.messages.create.call_count == 3
    ne.assert_called_once()


def test_retry_succeeds(db):
    r, client, ne = _run(db, [_msg(PROSE), _msg("nope"), _prio(_p())])
    assert len(_stored(r)["priorities"]) == 1
    assert client.messages.create.call_count == 3
    ne.assert_not_called()


def test_refusal_on_second_call(db):
    r, _, ne = _run(db, [_msg(PROSE), _msg("", "refusal"), _msg("", "refusal")])
    assert r.report_text == PROSE and _stored(r)["priorities"] == []
    ne.assert_called_once()


def test_max_tokens_on_priorities_retries(db):
    r, _, _ = _run(db, [_msg(PROSE), _msg("{", "max_tokens"), _prio(_p())])
    assert len(_stored(r)["priorities"]) == 1


def test_api_exception_on_second_call(db):
    r, _, _ = _run(db, [_msg(PROSE), RuntimeError("boom"), RuntimeError("boom")])
    assert r.report_text == PROSE and _stored(r)["priorities"] == []


def test_first_call_refusal_saves_nothing(db):
    before = db.query(Report).count()
    with pytest.raises(RuntimeError, match="declined"):
        _run(db, [_msg("", "refusal")])
    assert db.query(Report).count() == before


@pytest.mark.parametrize("text", ["", "   \n\t "])
@pytest.mark.parametrize("stop", ["end_turn", "max_tokens"])
def test_empty_report_saves_nothing(db, text, stop):
    before = db.query(Report).count()
    with pytest.raises(RuntimeError, match="empty"):
        _run(db, [_msg(text, stop)])
    assert db.query(Report).count() == before


@pytest.mark.parametrize("locale,marker", [
    ("en", "Report truncated"), ("hi", "रिपोर्ट अधूरी"), ("gu", "રિપોર્ટ અધૂરો"),
])
def test_truncation_note_localised(db, locale, marker):
    r, _, _ = _run(db, [_msg(PROSE, "max_tokens"), _prio(_p())], locale=locale)
    assert r.report_text.startswith(PROSE) and marker in r.report_text
    if locale != "en":
        assert "Report truncated" not in r.report_text


@pytest.mark.parametrize("locale,expect", [("hi", "Hindi"), ("gu", "Gujarati")])
def test_locale_prompt_hi_gu(db, locale, expect):
    r, client, _ = _run(db, [_msg(PROSE), _prio(_p())], locale=locale)
    system = client.messages.create.call_args_list[0].kwargs["system"]
    assert expect in system and "SAN" in system and "Latin script" in system
    assert _stored(r)["locale"] == locale
    second = client.messages.create.call_args_list[1].kwargs["messages"][0]["content"]
    assert expect in second


def test_locale_en_and_unknown(db):
    r, client, _ = _run(db, [_msg(PROSE), _prio(_p())], locale="fr")
    system = client.messages.create.call_args_list[0].kwargs["system"]
    assert "Hindi" not in system and "Gujarati" not in system
    assert _stored(r)["locale"] == "en"


def test_normalize_locale():
    assert [rg.normalize_locale(x) for x in ("hi", "gu", "en", "xx", None, 5)] == [
        "hi", "gu", "en", "en", "en", "en"]


# ── Router ───────────────────────────────────────────────────────────────────

def _post(client, **kw):
    with patch("app.routers.report._run_report_generation", new=AsyncMock()) as run, \
         patch("app.routers.report._report_status", {}):
        resp = client.post("/api/report/generate", **kw)
    return resp, run


def test_post_without_body(verified_user_client):
    resp, run = _post(verified_user_client)
    assert resp.status_code == 200
    assert run.call_args.args[1] == "en"


@pytest.mark.parametrize("sent,exp", [("gu", "gu"), ("hi", "hi"), ("de", "en"), (None, "en")])
def test_post_locale_whitelist(verified_user_client, sent, exp):
    resp, run = _post(verified_user_client, json={"locale": sent})
    assert resp.status_code == 200
    assert run.call_args.args[1] == exp


def _uid(client):
    return client.get("/api/users/me").json()["id"]


def _seed(db, user_id, data):
    r = Report(user_id=user_id, generated_at=datetime.utcnow(), games_count=1,
               report_json=data if isinstance(data, str) else json.dumps(data), report_text="t")
    db.add(r)
    db.commit()
    return r


def test_latest_with_priorities(verified_user_client, db):
    _seed(db, _uid(verified_user_client), {
        **PATTERNS_STUB, "locale": "hi",
        "priorities": [
            {"title": "A", "why": "w", "action_key": "puzzles", "example_move_analysis_id": 13},
            {"title": "B", "why": "w", "action_key": "openings", "example_move_analysis_id": None},
        ]})
    d = verified_user_client.get("/api/report/latest").json()
    assert d["locale"] == "hi"
    assert d["priorities"][0]["example"]["move_analysis_id"] == 13
    assert d["priorities"][1]["example"] is None
    assert set(d["positions"]) == {"11", "12", "13"}


def test_latest_old_row(verified_user_client, db):
    _seed(db, _uid(verified_user_client), {"opening_stats": []})
    d = verified_user_client.get("/api/report/latest").json()
    assert d["priorities"] == [] and d["positions"] == {} and d["locale"] == "en"


def test_latest_legacy_examples_without_mistake_fields(verified_user_client, db):
    _seed(db, _uid(verified_user_client), {"example_positions": [{"fen": "x", "move_analysis_id": 5}],
                             "priorities": [{"title": "A", "why": "w", "action_key": "puzzles",
                                             "example_move_analysis_id": 5}]})
    d = verified_user_client.get("/api/report/latest").json()
    assert d["positions"] == {} and d["priorities"][0]["example"] is None


@pytest.mark.parametrize("raw", ["not json", "[1,2]", json.dumps({"priorities": "x", "example_positions": 3,
                                                                 "motif_examples": [1], "locale": 7})])
def test_latest_malformed_row(verified_user_client, db, raw):
    _seed(db, _uid(verified_user_client), raw)
    resp = verified_user_client.get("/api/report/latest")
    assert resp.status_code == 200
    d = resp.json()
    assert d["priorities"] == [] and d["positions"] == {} and d["locale"] == "en"


def test_latest_other_users_data_not_visible(verified_user_client, db):
    _seed(db, OTHER, {**PATTERNS_STUB, "priorities": [
        {"title": "A", "why": "w", "action_key": "puzzles", "example_move_analysis_id": 11}]})
    assert verified_user_client.get("/api/report/latest").json() is None


# ---- brief 15c: prompt content ----

_DATA_PATTERNS = {
    **PATTERNS_STUB,
    "phase_accuracy": {"opening": 34.0, "middlegame": 51.0, "endgame": 120.0},
    "opening_stats": [{"eco": "B01", "name": "Scandi", "games": 4, "wins": 2, "avg_cpl": 47.0}],
    "white_stats": {"win_rate": 50, "avg_cpl": 38.0, "games": 5},
    "black_stats": {"win_rate": 40, "avg_cpl": 62.0, "games": 5},
    "missed_tactics": {"fork": 7},
}


def _prompts(db, locale="en"):
    _, client, _ = _run(db, [_msg(PROSE), _prio(_p())], locale=locale, patterns=_DATA_PATTERNS)
    first, second = client.messages.create.call_args_list
    return first.kwargs, second.kwargs


def test_missed_tactics_are_players_own_chances(db):
    first, second = _prompts(db)
    for system in (first["system"], second["system"]):
        assert "could have played" in system.lower() or "COULD HAVE PLAYED" in system
        assert "never as threats by the opponent" in system or "never that the opponent forks" in system
    assert "detected in positions where" not in first["system"]
    assert "pattern" in first["system"] and "detector" in first["system"]
    user = first["messages"][0]["content"]
    assert "could have played and did not" in user
    assert "missed chance: fork: 7 times" in user
    assert "Missed chance (tactic the player could have played): fork" in user
    assert "[missed chance: pin]" in user
    assert "Motifs detected" not in user


def test_motif_line_uses_full_move_number(db):
    # move_number is a 1-based ply: ply 36 is Black's move 18, ply 31 is White's move 16.
    patterns = {**_DATA_PATTERNS, "motif_examples": {
        "fork": _mistake(15, move_number=36), "pin": _mistake(13, move_number=31)}}
    _, client, _ = _run(db, [_msg(PROSE), _prio(_p())], patterns=patterns)
    user = client.messages.create.call_args_list[0].kwargs["messages"][0]["content"]
    assert "move 18." in user
    assert "move 16." in user and "move 19." not in user


def test_losses_in_pawns_not_centipawns(db):
    first, second = _prompts(db)
    user = first["messages"][0]["content"]
    assert "Opening: 0.34 pawns" in user and "Endgame: 1.20 pawns" in user
    assert "average loss per move 0.47 pawns" in user  # openings
    assert "average loss per move 0.38 pawns" in user and "0.62 pawns" in user  # colours
    assert "average loss per move, in pawns" in user
    assert "CPL" not in user and "avg CPL" not in user
    assert "never quote centipawn-scale numbers" in first["system"]
    assert "centipawn-scale" in second["system"]


@pytest.mark.parametrize("locale,piece,address", [("hi", "मोहरा", "आप"), ("gu", "મહોરું", "તમે")])
def test_language_instruction_both_calls(db, locale, piece, address):
    first, second = _prompts(db, locale)
    for system in (first["system"], second["system"]):
        assert piece in system and address in system
        assert "do NOT add English translations in brackets" in system
        assert "entirely in" in system and "gendered" in system
        assert "headings, terms or labels" in system and "Use 0-9 digits" in system
        assert ("स्क्यूअर" if locale == "hi" else "સ્ક્યૂઅર") in system
        assert 'Do not mention a "detector"' in system
    assert "title and why fields" in second["system"]


def test_priorities_one_number_and_actionable_title(db):
    _, second = _prompts(db)
    s = second["system"]
    assert "at most ONE percentage or number" in s
    assert "something the player can DO" in s


def test_priorities_english_has_no_language_block(db):
    _, second = _prompts(db)
    assert "Language:" not in second["system"]


def test_latest_old_row_with_removed_legacy_keys_still_loads(verified_user_client, db):
    old = {**_mistake(11), "side_to_move": "White", "fullmove": 10, "fen": "x",
           "player_move": "e4", "best_move": "d4", "date": ""}
    _seed(db, _uid(verified_user_client), {"example_positions": [old], "priorities": [
        {"title": "A", "why": "w", "action_key": "puzzles", "example_move_analysis_id": 11}]})
    d = verified_user_client.get("/api/report/latest").json()
    assert d["positions"]["11"]["move_san"] == "e4"
    assert "fen" not in d["positions"]["11"]
    assert d["priorities"][0]["example"]["move_analysis_id"] == 11
