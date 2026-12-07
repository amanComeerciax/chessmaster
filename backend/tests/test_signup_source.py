"""Signup source (first-touch attribution) — stored on the user, shown in the alert."""

import asyncio

from sqlalchemy import func, select

from app.auth import users as users_mod
from app.auth.models import User
from tests.conftest import AsyncTestSession


def _stored_source(email):
    async def _get():
        async with AsyncTestSession() as session:
            r = await session.execute(select(User).where(func.lower(User.email) == email))
            return r.scalar_one().signup_source

    return asyncio.run(_get())


def test_register_with_source_is_stored_as_dict(client):
    src = {"ref": "google.com", "utm_source": "reddit", "landing": "/learn/x", "bogus": "ignored"}
    r = client.post(
        "/api/auth/register",
        json={"email": "s1@test.com", "password": "pw12345678", "signup_source": src},
    )
    assert r.status_code == 201, r.text
    assert "signup_source" not in r.json()
    assert _stored_source("s1@test.com") == {
        "ref": "google.com",
        "utm_source": "reddit",
        "landing": "/learn/x",
    }


def test_register_without_source_is_null(client):
    r = client.post("/api/auth/register", json={"email": "s2@test.com", "password": "pw12345678"})
    assert r.status_code == 201, r.text
    assert _stored_source("s2@test.com") is None


def test_oversize_source_field_is_422(client):
    r = client.post(
        "/api/auth/register",
        json={"email": "s3@test.com", "password": "pw12345678", "signup_source": {"utm_source": "x" * 101}},
    )
    assert r.status_code == 422


def test_alert_includes_source(client, monkeypatch):
    sent = []
    monkeypatch.setattr(users_mod, "notify", lambda t: sent.append(t))
    r = client.post(
        "/api/auth/register",
        json={
            "email": "s4@test.com",
            "password": "pw12345678",
            "signup_source": {"ref": "google.com", "landing": "/learn/forks"},
        },
    )
    assert r.status_code == 201, r.text
    assert sent == ["🆕 New signup: s4@test.com · via google.com · landed /learn/forks"]


def test_format_signup_source_variants():
    f = users_mod.format_signup_source
    assert f(None) == ""
    assert f({"landing": "/"}) == " · via direct · landed /"
    assert f({"utm_source": "reddit", "utm_medium": "social"}) == " · via utm:reddit/social"
