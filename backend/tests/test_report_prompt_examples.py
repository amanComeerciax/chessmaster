"""The AI coach prompt reads MistakeOut keys only; its example lines are unchanged."""

from app.services.report_generator import ReportGenerator


def _m(mid, fen, ply, san, best):
    return dict(
        move_analysis_id=mid, game_id="g", move_number=ply, player_color="white", fen_before=fen,
        move_uci="e2e4", move_san=san, best_move_uci="d2d4", best_move_san=best,
        refutation_uci=None, eval_before=50.0, eval_after=-200.0, centipawn_loss=250.0,
        classification="blunder", game_phase="middlegame", tactical_motifs=["fork"],
        opponent="x", played_at=None,
    )


# Captured from the prompt built before the legacy keys were removed.
EXPECTED = [
    '  id 1: Player (White) to move, move 3. Played: Nf3, Best: d4, Eval before: +0.5, after: -2.0 (player POV), loss on this move: 2.50 pawns, Phase: middlegame, Missed chance (tactic the player could have played): fork',
    '  id 2: Player (Black) to move, move 41. Played: Kd2, Best: None, Eval before: +0.5, after: -2.0 (player POV), loss on this move: 2.50 pawns, Phase: middlegame, Missed chance (tactic the player could have played): fork',
    '  id 3: Player (?) to move, move 11. Played: e4, Best: d4, Eval before: +0.5, after: -2.0 (player POV), loss on this move: 2.50 pawns, Phase: middlegame, Missed chance (tactic the player could have played): fork',
    '  id 4: Player (?) to move, move 5. Played: e4, Best: d4, Eval before: +0.5, after: -2.0 (player POV), loss on this move: 2.50 pawns, Phase: middlegame, Missed chance (tactic the player could have played): fork',
    '  id 7: [missed chance: pin] Player (white) to move, move 16. Played: e4, Best: d4, Eval before: +0.5, after: -2.0 (player POV)',
]


def test_example_lines_byte_identical():
    ex = [
        _m(1, "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", 5, "Nf3", "d4"),
        _m(2, "8/8/8/8/8/8/8/8 b - - 0 41", 82, "Kd2", None),
        _m(3, "garbage", 21, "e4", "d4"),
        _m(4, "", 9, "e4", "d4"),
    ]
    patterns = dict(
        opening_stats=[], example_positions=ex,
        motif_examples={"pin": _m(7, "8/8/8/8/8/8/8/8 w - - 0 1", 31, "e4", "d4")},
    )
    gen = ReportGenerator(None, user_id="u")
    prompt = gen._build_prompt(
        total_games=2, platforms={"pgn": 2}, first_game="a", last_game="b",
        min_rating=1200, max_rating=1400, patterns=patterns,
    )
    assert [l for l in prompt.split("\n") if "to move" in l] == EXPECTED
