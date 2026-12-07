import json
import logging
from datetime import datetime

import anthropic
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..config import settings
from ..models import Game, Report
from .notify import notify_error
from .pattern_engine import PatternEngine

logger = logging.getLogger(__name__)

SUPPORTED_LOCALES = ("en", "hi", "gu")
_LANGUAGE_NAMES = {"hi": "Hindi", "gu": "Gujarati"}

_TRUNCATION_NOTES = {
    "en": "_Report truncated — regenerate for the full plan._",
    "hi": "_रिपोर्ट अधूरी रह गई — पूरी योजना के लिए दोबारा बनाएँ।_",
    "gu": "_રિપોર્ટ અધૂરો રહી ગયો — પૂરી યોજના માટે ફરીથી બનાવો._",
}

# Closed set; each maps to a real frontend route (see frontend/src/lib/nextStep.ts).
ACTION_KEYS = (
    "puzzles",
    "openings",
    "endgame",
    "time_management",
    "weaknesses",
    "games",
)
DEFAULT_ACTION_KEY = "weaknesses"
MAX_PRIORITIES = 3
MIN_GAMES_TO_JUDGE_OPENING = 10
MAX_LISTED_TIME_CONTROLS = 4
MAX_LISTED_EXAMPLES = 8

PRIORITIES_SCHEMA = {
    "type": "object",
    "properties": {
        "priorities": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "why": {"type": "string"},
                    "action_key": {"type": "string", "enum": list(ACTION_KEYS)},
                    "example_move_analysis_id": {"type": ["integer", "null"]},
                },
                "required": ["title", "why", "action_key", "example_move_analysis_id"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["priorities"],
    "additionalProperties": False,
}

PRIORITIES_SYSTEM_PROMPT = """You turn a chess coaching report into a short list of what the
player should work on first. Output at most 3 priorities, most important first.
- title: at most 8 words.
- why: at most 2 short, plain sentences. No jargon, no "CPL" or "centipawns". Never quote
  centipawn-scale numbers such as "34 avg loss"; talk in pawns or plain words.
- Use at most ONE percentage or number per priority (title and why together). The title is
  something the player can DO (start with a verb), not a topic label.
- Missed tactics: the "Tactical Blind Spots" counts are tactics the player COULD HAVE PLAYED
  and did not, found by a pattern detector in the best move they missed. Describe them as the
  player's own missed chances, never as threats by the opponent and never as the player's own
  pieces being forked, pinned or skewered. The fix is looking for your own forcing moves.
- action_key: the best next step. One of: puzzles (tactics practice), openings (opening
  repertoire), endgame (endgame practice), time_management (clock and time trouble),
  weaknesses (overall weakness breakdown), games (review their own games).
- example_move_analysis_id: the id of ONE listed example position that illustrates the
  priority, or null. Use only ids listed in the data; do not reuse an id across priorities.
Stay grounded in the data and the report; do not invent facts."""


def normalize_locale(locale) -> str:
    return locale if isinstance(locale, str) and locale in SUPPORTED_LOCALES else "en"


_PIECE_WORDS = {"hi": "मोहरा", "gu": "મહોરું"}
_ADDRESS_WORDS = {"hi": "आप", "gu": "તમે"}
# Same spellings as the app's own glossary and puzzle pages.
_TERM_WORDS = {
    "hi": "skewer = स्क्यूअर, fork = फोर्क, pawn = प्यादा, puzzle = पहेली, "
    "game = खेल, opponent = प्रतिद्वंद्वी",
    "gu": "skewer = સ્ક્યૂઅર, fork = ફોર્ક, pawn = પ્યાદું, puzzle = કોયડો, "
    "game = રમત, opponent = પ્રતિસ્પર્ધી",
}


def _language_instruction(locale: str, what: str = "the entire report") -> str:
    lang = _LANGUAGE_NAMES.get(locale)
    if not lang:
        return ""
    return (
        f"\n\nLanguage: write {what} in plain, everyday {lang}, the way a friendly "
        f"coach would speak. Keep chess moves in SAN (e.g. Nf3, exd5) and opening names in "
        f"Latin script, unchanged. Keep the [[pos:<id>]] tokens exactly as specified. "
        f"The word for a chess piece is {_PIECE_WORDS[locale]}; never use the word for a "
        f"fragment or chunk for a piece. Write section headings entirely in {lang}; do NOT "
        f"add English translations in brackets after headings, terms or labels. Use these terms: "
        f"{_TERM_WORDS[locale]}. Use 0-9 digits everywhere, including headings. Do not mention "
        f"a \"detector\"; say the analysis found it. Address the player as "
        f"{_ADDRESS_WORDS[locale]} (gender-neutral) and avoid gendered verb forms for the player: prefer "
        f"imperatives and impersonal phrasing about the player's moves and games."
    )


class _RawPriority(BaseModel):
    title: str
    why: str
    action_key: str
    example_move_analysis_id: int | None = None


class _RawPriorities(BaseModel):
    priorities: list[_RawPriority]


def clean_priorities(raw: list[_RawPriority], sent_ids: set[int]) -> list[dict]:
    """Server-side validation of model output (never trust the model)."""
    out: list[dict] = []
    used: set[int] = set()
    for p in raw:
        title = p.title.strip()
        why = p.why.strip()
        if not title or not why:
            continue
        key = p.action_key if p.action_key in ACTION_KEYS else DEFAULT_ACTION_KEY
        eid = p.example_move_analysis_id
        if eid is not None and (eid not in sent_ids or eid in used):
            eid = None
        if eid is not None:
            used.add(eid)
        out.append(
            {"title": title, "why": why, "action_key": key, "example_move_analysis_id": eid}
        )
        if len(out) >= MAX_PRIORITIES:
            break
    return out


def _response_text(response) -> str:
    return "".join(
        b.text for b in response.content if isinstance(getattr(b, "text", None), str)
    )

SYSTEM_PROMPT = """You are an experienced chess coach analyzing a player's game history.
You will receive structured data about a player's performance patterns across many games.
Your job is to produce a personalized coaching report that identifies their 3-5 most
significant recurring weaknesses and provides actionable training advice.

Be specific: reference exact openings by name and exact game phases, and use positions
from their actual games as examples. Avoid generic advice like "practice tactics" — instead
say exactly WHAT type of tactic they miss and in WHAT positions.

Focus on PATTERNS that repeat across multiple games, not one-off mistakes.

Structure your response as:
1. **Player Profile Summary** — brief overview of their style and level
2. **Top Weaknesses** — 3-5 systemic issues, each with:
   - Clear description of the pattern
   - Specific example from their games (cite the position, see below)
   - Why this keeps happening (root cause)
   - Concrete training exercise to fix it
3. **Opening Repertoire Advice** — which openings to keep, drop, or add
4. **Strengths to Build On** — what they do well
5. **30-Day Training Plan** — week-by-week focus areas (exactly 4 weeks, concise)

Length: keep the whole report under ~2500 words.

Citing positions: each example position in the data has an id. To show one, put the token
[[pos:<id>]] alone on its own line (for example [[pos:123]]), using ONLY ids listed in the
data. Never print a FEN, and never invent an id.

Plain words: write for a club player. Do not use the terms "CPL" or "centipawns" in the
report, and never quote centipawn-scale numbers (like "34 avg loss"); the data gives average
loss in pawns per move, so quote that or say things like "you lost about 2 pawns of advantage" or "a big mistake" instead.

Grounding rules (strict):
- Do NOT describe piece placement, pins, or lines that are not stated in the data. You only
  see references to positions; do not invent what is attacked or pinned.
- Explain an example position ONLY via the provided fields: move played, best move, eval
  swing, side to move, move number, and detected motifs.
- Never invent opening variation names, book titles, or chapters. If unsure, name the
  opening only.
- Tactic counts are heuristic detector counts. They were counted by a pattern
  detector and may be imperfect: hedge ("the detector counted", "appears"), not exact facts.
- Missed-tactic motifs (fork, pin, back_rank, discovered_attack, skewer) describe the BEST
  move the player missed, i.e. a tactic the player could have played and did not. Say "you
  missed a chance to play a fork", never that the opponent forks you, never that your own
  pieces are forked, pinned or skewered. Root causes and exercises must follow from this:
  looking for your own forcing moves (checks, captures, threats) before every move.
- Do not call pawn-endgame mistakes "back-rank" mistakes.
- Time advice must fit the player's actual time controls (see "Time Controls Played" in the
  data). Never suggest a fixed number of seconds or minutes per move or per check (such as
  "take a one-minute check") that would not fit inside their games: in a game with a total
  clock of under 60 seconds, talk about habits that cost no time, not about pausing.
- Small samples: the data lists how many games each opening has. Do NOT tell the player to
  drop, abandon or switch away from an opening with fewer than {min_games} games; the
  sample is too small to judge. Instead say the sample is small and suggest playing it more
  before deciding. Only openings with {min_games} or more games can be called a problem.""".replace("{min_games}", str(MIN_GAMES_TO_JUDGE_OPENING))


def _side_and_fullmove(e: dict) -> tuple[str | None, int]:
    """Side to move and full-move number, derived from fen_before and the ply."""
    parts = (e.get("fen_before") or "").split()
    side = {"w": "White", "b": "Black"}.get(parts[1] if len(parts) > 1 else "", None)
    try:
        fullmove = int(parts[5])
    except (IndexError, ValueError):
        fullmove = ((e.get("move_number") or 0) + 1) // 2
    return side, fullmove


def _pawns(cpl) -> str:
    """Average centipawn loss as pawns per move, 2dp (never shown in centipawns)."""
    try:
        return f"{float(cpl) / 100:.2f}"
    except (TypeError, ValueError):
        return "n/a"


def _fmt_eval(cp) -> str:
    """Format a player-POV centipawn eval as '+1.5' pawns, or 'mate' for mate scores."""
    if cp is None:
        return "n/a"
    if abs(cp) >= 9000:
        return "mate for you" if cp > 0 else "mate against you"
    return f"{cp / 100:+.1f}"


class ReportGenerator:
    def __init__(self, db: Session, user_id=None, locale: str = "en"):
        if user_id is None:
            raise ValueError("user_id is required for tenant scoping")
        self.db = db
        self._user_id = user_id
        self._locale = normalize_locale(locale)

    async def generate(self) -> Report:
        if not settings.anthropic_api_key:
            raise RuntimeError("ANTHROPIC_API_KEY not set in .env")

        # PatternEngine already requires user_id and is scoped — pass through.
        pattern_engine = PatternEngine(self.db, user_id=self._user_id)
        patterns = pattern_engine.generate_report()

        # Scope Game query to the authenticated user only.
        games = self.db.query(Game).filter(Game.user_id == self._user_id).all()
        total_games = len(games)
        if total_games == 0:
            raise RuntimeError("No games found. Sync games first.")

        ratings = [g.player_rating for g in games if g.player_rating]
        platforms = {}
        for g in games:
            platforms[g.platform] = platforms.get(g.platform, 0) + 1

        sorted_games = sorted(games, key=lambda g: g.played_at)
        first_game = sorted_games[0].played_at.strftime("%Y-%m-%d")
        last_game = sorted_games[-1].played_at.strftime("%Y-%m-%d")

        user_prompt = self._build_prompt(
            total_games=total_games,
            min_rating=min(ratings) if ratings else None,
            max_rating=max(ratings) if ratings else None,
            platforms=platforms,
            first_game=first_game,
            last_game=last_game,
            patterns=patterns,
            time_controls=self._time_controls(games),
        )

        client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
        response = await client.messages.create(
            model=settings.report_model,
            max_tokens=16000,
            system=SYSTEM_PROMPT + _language_instruction(self._locale),
            messages=[{"role": "user", "content": user_prompt}],
        )

        # Haiku 5.5 has no server-side fallback: a refusal must fail cleanly,
        # before any Report row is saved (so no quota is consumed).
        if response.stop_reason == "refusal":
            raise RuntimeError(
                "The AI coach declined to generate this report. Please try again."
            )

        report_text = "".join(
            b.text for b in response.content if isinstance(getattr(b, "text", None), str)
        )
        # An empty report must not be saved (it would consume quota for nothing).
        if not report_text.strip():
            raise RuntimeError("The AI coach returned an empty report. Please try again.")
        if response.stop_reason == "max_tokens":
            note = _TRUNCATION_NOTES.get(self._locale, _TRUNCATION_NOTES["en"])
            report_text = report_text.rstrip() + "\n\n" + note

        # Second call: structured priorities. Never allowed to lose the prose report.
        _, _, sent_ids = self._listed_examples(patterns)
        priorities = await self._generate_priorities(
            client, user_prompt, report_text, sent_ids
        )

        stored = dict(patterns)
        stored["priorities"] = priorities
        stored["locale"] = self._locale

        # Stamp the Report row with the authenticated user's id.
        report = Report(
            user_id=self._user_id,
            generated_at=datetime.utcnow(),
            games_count=total_games,
            report_json=json.dumps(stored),
            report_text=report_text,
        )
        self.db.add(report)
        self.db.commit()
        self.db.refresh(report)
        return report

    async def _generate_priorities(
        self, client, user_prompt: str, report_text: str, sent_ids: set[int]
    ) -> list[dict]:
        language = _LANGUAGE_NAMES.get(self._locale, "English")
        content = (
            f"{user_prompt}\n\n## Coaching report\n{report_text}\n\n"
            f"Write the title and why fields in plain {language}."
        )
        last_error = "unknown"
        for _attempt in range(2):
            try:
                response = await client.messages.create(
                    model=settings.report_model,
                    max_tokens=4000,
                    system=PRIORITIES_SYSTEM_PROMPT
                    + _language_instruction(self._locale, "the title and why fields"),
                    messages=[{"role": "user", "content": content}],
                    output_config={
                        "format": {"type": "json_schema", "schema": PRIORITIES_SCHEMA}
                    },
                )
                if response.stop_reason in ("refusal", "max_tokens"):
                    raise RuntimeError(f"priorities stop_reason={response.stop_reason}")
                parsed = _RawPriorities.model_validate_json(_response_text(response))
                return clean_priorities(parsed.priorities, sent_ids)
            except Exception as e:  # noqa: BLE001
                last_error = repr(e)[:300]
        logger.warning("priorities generation failed: %s", last_error)
        notify_error(
            "report:priorities",
            f"AI report priorities failed after retry: user={self._user_id} {last_error}",
        )
        return []

    @staticmethod
    def _time_controls(games) -> list[tuple[str, str, int]]:
        """Most-played (time_class, time_control, count), at most MAX_LISTED_TIME_CONTROLS."""
        counts: dict[tuple[str, str], int] = {}
        for g in games:
            key = (g.time_class or "unknown", g.time_control or "unknown")
            counts[key] = counts.get(key, 0) + 1
        ranked = sorted(counts.items(), key=lambda kv: -kv[1])[:MAX_LISTED_TIME_CONTROLS]
        return [(tc_class, tc, n) for (tc_class, tc), n in ranked]

    @staticmethod
    def _time_control_lines(time_controls) -> str:
        if not time_controls:
            return "  Unknown"
        return "\n".join(
            f"  {cls} ({tc}, starting clock in seconds plus increment): {n} games"
            for cls, tc, n in time_controls
        )

    @staticmethod
    def _listed_examples(patterns: dict):
        """(examples, motif_examples, ids) actually shown to the model."""
        examples = [
            e
            for e in (patterns.get("example_positions") or [])[:MAX_LISTED_EXAMPLES]
            if isinstance(e, dict)
        ]
        ids = {e["move_analysis_id"] for e in examples if isinstance(e.get("move_analysis_id"), int)}
        motifs = []
        motif_map = patterns.get("motif_examples") or {}
        for motif, m in motif_map.items():
            if len(motifs) >= MAX_LISTED_EXAMPLES:
                break
            mid = m.get("move_analysis_id") if isinstance(m, dict) else None
            if not isinstance(mid, int) or mid in ids:
                continue
            ids.add(mid)
            motifs.append((motif, m))
        return examples, motifs, ids

    def _build_prompt(self, **kwargs) -> str:
        patterns = kwargs["patterns"]

        # Format opening stats
        opening_lines = []
        for o in patterns.get("opening_stats", [])[:15]:
            wr = (o["wins"] / o["games"] * 100) if o["games"] > 0 else 0
            cpl = o.get("avg_cpl", "N/A")
            opening_lines.append(
                f"  {o['eco']} {o['name']}: {o['games']} games, "
                f"{wr:.0f}% win rate, average loss per move {_pawns(cpl)} pawns"
            )

        # Format missed tactics
        tactics = patterns.get("missed_tactics", {})
        tactic_lines = [f"  missed chance: {k}: {v} times" for k, v in sorted(tactics.items(), key=lambda x: -x[1])]

        # Format example positions
        examples, motif_list, _ids = self._listed_examples(patterns)
        example_lines = []
        for e in examples:
            side, fullmove = _side_and_fullmove(e)
            eid = e.get("move_analysis_id")
            tag = f"id {eid}: " if eid is not None else ""
            example_lines.append(
                f"  {tag}Player ({side or '?'}) to move, move {fullmove}. "
                f"Played: {e.get('move_san')}, Best: {e.get('best_move_san')}, "
                f"Eval before: {_fmt_eval(e.get('eval_before'))}, after: {_fmt_eval(e.get('eval_after'))} "
                f"(player POV), loss on this move: {_pawns(e.get('centipawn_loss') or 0)} pawns, Phase: {e.get('game_phase')}, "
                f"Missed chance (tactic the player could have played): "
                f"{', '.join(e.get('tactical_motifs') or []) or 'none'}"
            )
        for motif, m in motif_list:
            ply = m.get("move_number") or 0
            example_lines.append(
                f"  id {m['move_analysis_id']}: [missed chance: {motif}] Player "
                f"({m.get('player_color') or '?'}) to move, move {(ply + 1) // 2}. "
                f"Played: {m.get('move_san')}, Best: {m.get('best_move_san')}, "
                f"Eval before: {_fmt_eval(m.get('eval_before'))}, after: {_fmt_eval(m.get('eval_after'))} "
                f"(player POV)"
            )

        phase = patterns.get("phase_accuracy", {})
        phase_blunder = patterns.get("phase_blunder_rate", {})
        white = patterns.get("white_stats", {})
        black = patterns.get("black_stats", {})
        blunder_buckets = patterns.get("blunder_by_move_bucket", {})

        if kwargs.get("min_rating") and kwargs.get("max_rating"):
            rating_range = f"{kwargs['min_rating']}-{kwargs['max_rating']}"
        else:
            rating_range = "unknown"

        return f"""## Player Profile
- Rating range: {rating_range}
- Games analyzed: {kwargs['total_games']} ({', '.join(f'{p}: {c}' for p, c in kwargs['platforms'].items())})
- Date range: {kwargs['first_game']} to {kwargs['last_game']}

## Time Controls Played (most played first)
{self._time_control_lines(kwargs.get('time_controls'))}

## Opening Performance (sorted by frequency; fewer than {MIN_GAMES_TO_JUDGE_OPENING} games is too small a sample to judge)
{chr(10).join(opening_lines)}

## Worst Openings (min 3 games, by win rate; fewer than {MIN_GAMES_TO_JUDGE_OPENING} games is too small a sample to judge)
{chr(10).join(f"  {o['eco']} {o['name']}: {o['games']} games, {o['wins']}/{o['losses']}/{o['draws']} W/L/D" for o in patterns.get('worst_openings', []))}

## Phase-by-Phase Accuracy (average loss per move, in pawns)
- Opening: {_pawns(phase.get('opening', 0))} pawns
- Middlegame: {_pawns(phase.get('middlegame', 0))} pawns
- Endgame: {_pawns(phase.get('endgame', 0))} pawns

## Phase Blunder Rates (% of player moves that are blunders)
- Opening: {phase_blunder.get('opening', 0)}%
- Middlegame: {phase_blunder.get('middlegame', 0)}%
- Endgame: {phase_blunder.get('endgame', 0)}%

## Tactical Blind Spots (tactics the player could have played and did not: a pattern detector counted these in the best move the player missed; they are the player's own chances, not opponent threats)
{chr(10).join(tactic_lines) if tactic_lines else '  No tactical data yet'}

## Time Trouble Analysis
- Blunder rate with normal time (>=60s): {patterns.get('blunder_rate_normal', 0)}%
- Blunder rate in time trouble (<60s): {patterns.get('blunder_rate_time_trouble', 0)}%

## Color Performance
- As White: {white.get('win_rate', 0)}% win rate, average loss per move {_pawns(white.get('avg_cpl', 0))} pawns ({white.get('games', 0)} games)
- As Black: {black.get('win_rate', 0)}% win rate, average loss per move {_pawns(black.get('avg_cpl', 0))} pawns ({black.get('games', 0)} games)

## Endgame Conversion
- Won positions entering endgame successfully converted: {patterns.get('endgame_conversion_rate', 0)}%

## Blunder Distribution by Move Number
{chr(10).join(f'  Moves {k}: {v}% blunder rate' for k, v in blunder_buckets.items())}

## Worst Blunders (example positions showing recurring issues)
{chr(10).join(example_lines) if example_lines else '  No analysis data yet'}
"""
