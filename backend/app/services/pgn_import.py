"""PGN Import: parse and import PGN files (for OTB or other platform games)."""

import hashlib
import io
import uuid
from collections import Counter
from datetime import datetime

import chess.pgn
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models import Game


_ID_NAMESPACE = uuid.UUID("6f1c2f0e-5b1a-4a53-9a57-1d6f0b7c9a10")
_FINGERPRINT_LEN = 32
_RESULTS = ("1-0", "0-1", "1/2-1/2")


def import_pgn(
    db: Session,
    pgn_text: str,
    usernames: list[str] | str,
    user_id: uuid.UUID,
    player_name: str | None = None,
) -> dict:
    """Parse a PGN string (potentially multi-game) and import games.

    Args:
        db: Database session.
        pgn_text: Raw PGN text (may contain multiple games).
        usernames: One or more player usernames used for color/result detection.
                   Accepts a list (preferred) or a single string for backward compat.
        user_id: The authenticated user's UUID. All imported games are stamped with this.
        player_name: Optional name the user says they play under in this file.

    Games are never guessed: a game where neither side is the user is not
    imported (counted in ``unmatched``); a game without a finished result is
    not imported (counted in ``unfinished``); a game seen before is skipped.
    """
    if isinstance(usernames, str):
        usernames = [usernames]

    stream = io.StringIO(pgn_text)
    ctx = _ImportContext(db, user_id)
    imported = 0
    skipped = 0
    unfinished = 0
    unmatched = 0
    unmatched_names: Counter = Counter()
    imported_ids: list[str] = []
    errors: list[str] = []
    index = 0

    while True:
        try:
            game = chess.pgn.read_game(stream)
        except Exception as e:
            errors.append(f"Parse error: {e}")
            break

        if game is None:
            break
        index += 1

        outcome = _import_single_game(ctx, game, usernames, player_name, index)
        kind = outcome[0]
        if kind == "imported":
            imported += 1
            imported_ids.append(outcome[1])
        elif kind == "skipped":
            skipped += 1
        elif kind == "unfinished":
            unfinished += 1
        elif kind == "unmatched":
            unmatched += 1
            for name in outcome[1]:
                unmatched_names[name] += 1
        else:
            errors.append(outcome[1])

    db.commit()

    return {
        "imported": imported,
        "skipped": skipped,
        "unfinished": unfinished,
        "unmatched": unmatched,
        "names": [n for n, _ in unmatched_names.most_common(20)],
        "imported_ids": imported_ids,
        "errors": errors,
    }


class _ImportContext:
    """Per-import state: fingerprints already known for this user."""

    def __init__(self, db: Session, user_id: uuid.UUID):
        self.db = db
        self.user_id = user_id
        self._known: set[str] | None = None

    @property
    def known(self) -> set[str]:
        if self._known is None:
            self._known = _load_known_fingerprints(self.db, self.user_id)
        return self._known


def _load_known_fingerprints(db: Session, user_id: uuid.UUID) -> set[str]:
    """Fingerprints of this user's existing pgn games (read-only).

    New rows store the fingerprint as platform_id. Older rows have a random
    platform_id, so their stored PGN is parsed and fingerprinted the same way.
    """
    known: set[str] = set()
    rows = (
        db.query(Game.platform_id, Game.pgn)
        .filter(Game.user_id == user_id, Game.platform == "pgn")
        .all()
    )
    for platform_id, pgn in rows:
        if platform_id and len(platform_id) == _FINGERPRINT_LEN:
            known.add(platform_id)
            continue
        try:
            old = chess.pgn.read_game(io.StringIO(pgn or ""))
        except Exception:
            continue
        if old is None:
            continue
        info = _read_game(old)
        if info["result_str"] in _RESULTS:
            known.add(_fingerprint(old.headers, info))
    return known


def _read_game(game: chess.pgn.Game) -> dict:
    """Mainline moves, final board and the finished result (or None)."""
    board = game.board()
    ucis: list[str] = []
    for move in game.mainline_moves():
        ucis.append(move.uci())
        board.push(move)
    result_str = (game.headers.get("Result") or "*").strip()
    if result_str not in _RESULTS:
        if board.is_checkmate():
            result_str = "0-1" if board.turn == chess.WHITE else "1-0"
        elif board.is_stalemate():
            result_str = "1/2-1/2"
        else:
            result_str = "*"
    return {"ucis": ucis, "result_str": result_str}


def _fingerprint(headers, info: dict) -> str:
    def norm(key: str) -> str:
        return (headers.get(key) or "").strip().lower()

    raw = "|".join(
        [
            norm("White"),
            norm("Black"),
            norm("Date"),
            norm("Round"),
            info["result_str"],
            " ".join(info["ucis"]),
        ]
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:_FINGERPRINT_LEN]


def _detect_color(white: str, black: str, usernames: list[str], player_name: str | None):
    """'white' / 'black', or None when the user cannot be told apart."""
    w = white.strip().lower()
    b = black.strip().lower()
    typed = (player_name or "").strip().lower()
    linked = {u.strip().lower() for u in usernames if u and u.strip()}
    names = set(linked)
    if typed:
        names.add(typed)
    w_hit = w in names
    b_hit = b in names
    if w_hit and b_hit:
        if typed and (w == typed) != (b == typed):
            return "white" if w == typed else "black"
        return None
    if w_hit:
        return "white"
    if b_hit:
        return "black"
    return None


def _import_single_game(
    ctx: "_ImportContext",
    game: chess.pgn.Game,
    usernames: list[str],
    player_name: str | None,
    index: int,
) -> tuple:
    """Import one parsed game. Returns (kind, payload)."""
    headers = game.headers
    info = _read_game(game)

    if game.errors and not info["ucis"]:
        return ("error", f"Game {index}: could not read any moves ({game.errors[0]})")

    result_str = info["result_str"]
    if result_str not in _RESULTS:
        return ("unfinished", None)

    fingerprint = _fingerprint(headers, info)
    if fingerprint in ctx.known:
        return ("skipped", None)

    white = headers.get("White", "Unknown")
    black = headers.get("Black", "Unknown")

    player_color = _detect_color(white, black, usernames, player_name)
    if player_color is None:
        names = [
            n.strip()
            for n in (white, black)
            if n and n.strip() and n.strip() not in ("?", "Unknown")
        ]
        return ("unmatched", names)

    if result_str == "1-0":
        result = "win" if player_color == "white" else "loss"
    elif result_str == "0-1":
        result = "win" if player_color == "black" else "loss"
    else:
        result = "draw"

    game_id = str(uuid.uuid5(_ID_NAMESPACE, f"{ctx.user_id}:{fingerprint}"))
    platform_id = fingerprint

    # Parse date
    date_str = headers.get("Date", headers.get("UTCDate", ""))
    time_str = headers.get("Time", headers.get("UTCTime", ""))
    played_at = _parse_date(date_str, time_str)

    # Parse ratings (0 = unknown; every reader ignores it)
    white_elo = _safe_int(headers.get("WhiteElo", "0"))
    black_elo = _safe_int(headers.get("BlackElo", "0"))
    player_rating = white_elo if player_color == "white" else black_elo
    opponent_rating = black_elo if player_color == "white" else white_elo

    # Parse opening
    eco = headers.get("ECO", "")
    opening_name = headers.get("Opening", headers.get("ECOUrl", ""))

    # Parse time control
    time_control = headers.get("TimeControl", "-")
    time_class = _classify_time_control(time_control)

    num_moves = (len(info["ucis"]) + 1) // 2  # plies to full moves

    # Build PGN string
    exporter = chess.pgn.StringExporter(headers=True, variations=True, comments=True)
    pgn_str = game.accept(exporter)

    # Result detail
    termination = headers.get("Termination", "")
    result_detail = termination if termination else result_str

    db_game = Game(
        id=game_id,
        user_id=ctx.user_id,
        platform="pgn",
        platform_id=platform_id,
        pgn=pgn_str,
        white_username=white,
        black_username=black,
        player_color=player_color,
        time_class=time_class,
        time_control=time_control,
        result=result,
        result_detail=result_detail,
        player_rating=max(player_rating, 0),
        opponent_rating=max(opponent_rating, 0),
        opening_eco=eco or None,
        opening_name=opening_name or None,
        num_moves=max(num_moves, 1),
        played_at=played_at,
        platform_accuracy=None,
    )
    try:
        with ctx.db.begin_nested():
            ctx.db.add(db_game)
            ctx.db.flush()
    except IntegrityError:
        ctx.known.add(fingerprint)
        return ("skipped", None)
    ctx.known.add(fingerprint)
    return ("imported", game_id)


def _parse_date(date_str: str, time_str: str) -> datetime:
    """Parse PGN date format (YYYY.MM.DD) into datetime."""
    if not date_str or date_str == "????.??.??":
        return datetime.now()

    date_str = date_str.replace(".", "-")
    full = f"{date_str} {time_str}" if time_str else date_str

    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            return datetime.strptime(full, fmt)
        except ValueError:
            continue

    return datetime.now()


def _safe_int(s: str) -> int:
    try:
        return int(s)
    except (ValueError, TypeError):
        return 0


def _classify_time_control(tc: str) -> str:
    """Classify time control string into time class."""
    if tc == "-" or not tc:
        return "classical"

    try:
        # Format: "300" or "300+5" or "180+2"
        parts = tc.split("+")
        base = int(parts[0])
        increment = int(parts[1]) if len(parts) > 1 else 0
        total = base + 40 * increment  # estimated total time

        if total < 180:
            return "bullet"
        elif total < 600:
            return "blitz"
        elif total < 1800:
            return "rapid"
        else:
            return "classical"
    except (ValueError, IndexError):
        return "classical"
