import logging
from contextlib import asynccontextmanager

import traceback

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .routers import admin, analysis, awards, digest, email_verification, endgame, export, games, opening_book, openings, patterns, payments, peer_comparison, pgn_import, position, puzzles, rating_predictor, report, scouting, stats, sync, tilt, time_management
from .services.notify import notify_error
from .auth.users import fastapi_users, auth_backend
from .auth.schemas import UserRead, UserCreate, UserUpdate

logger = logging.getLogger(__name__)

_INSECURE_DEFAULT_KEY = "CHANGE_ME_DEV_ONLY"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Schema is managed by Alembic migrations — no create_all here
    if settings.secret_key == _INSECURE_DEFAULT_KEY:
        logger.warning(
            "SECURITY: SECRET_KEY is the insecure dev default — "
            "set SECRET_KEY in the environment for any non-local deployment."
        )
    elif not settings.cookie_secure:
        logger.warning(
            "SECURITY: COOKIE_SECURE is False but SECRET_KEY has been changed — "
            "set COOKIE_SECURE=true for any non-local deployment."
        )
    yield


app = FastAPI(title="ChessMaster", version="0.1.0", lifespan=lifespan)

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Catch-all for unhandled errors: tell the owner on Telegram, show the
    user nothing but a generic 500. HTTPException is handled by FastAPI's own
    handler and never reaches this."""
    try:
        tb = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))[-1200:]
        notify_error(
            f"500:{request.url.path}:{type(exc).__name__}",
            f"{request.method} {request.url.path} {repr(exc)[:500]}\n{tb}",
        )
    except Exception:  # noqa: BLE001
        pass
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse({"detail": "Internal Server Error"}, status_code=500)


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sync.router, prefix="/api")
app.include_router(games.router, prefix="/api")
app.include_router(analysis.router, prefix="/api")
app.include_router(patterns.router, prefix="/api")
app.include_router(openings.router, prefix="/api")
app.include_router(stats.router, prefix="/api")
app.include_router(report.router, prefix="/api")
app.include_router(puzzles.router, prefix="/api")
app.include_router(tilt.router, prefix="/api")
app.include_router(time_management.router, prefix="/api")
app.include_router(scouting.router, prefix="/api")
app.include_router(endgame.router, prefix="/api")
app.include_router(rating_predictor.router, prefix="/api")
app.include_router(digest.router, prefix="/api")
app.include_router(peer_comparison.router, prefix="/api")
app.include_router(pgn_import.router, prefix="/api")
app.include_router(export.router, prefix="/api")
app.include_router(opening_book.router, prefix="/api")
app.include_router(position.router, prefix="/api")
app.include_router(payments.router, prefix="/api")
app.include_router(awards.router, prefix="/api")
app.include_router(admin.router, prefix="/api")

# Auth routers
app.include_router(
    fastapi_users.get_auth_router(auth_backend, requires_verification=True),
    prefix="/api/auth",
    tags=["auth"],
)
app.include_router(fastapi_users.get_register_router(UserRead, UserCreate), prefix="/api/auth", tags=["auth"])
app.include_router(fastapi_users.get_verify_router(UserRead), prefix="/api/auth", tags=["auth"])
app.include_router(fastapi_users.get_reset_password_router(), prefix="/api/auth", tags=["auth"])
app.include_router(fastapi_users.get_users_router(UserRead, UserUpdate), prefix="/api/users", tags=["users"])
app.include_router(email_verification.router, prefix="/api")


@app.get("/api/health")
@app.head("/api/health")
def health():
    # HEAD must work here too, not just GET — uptime monitors (UptimeRobot,
    # load balancers, etc.) commonly default to HEAD for health checks, and a
    # 405 there reads as "down" to them even though the app is fine.
    return {"status": "ok"}
