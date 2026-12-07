"""Admin dashboard endpoints: access control + aggregates."""

import asyncio
import itertools
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.auth.models import User
from app.main import app
from app.models import Payment

from .conftest import AsyncTestSession, make_game

_order = itertools.count(1)


def _mutate(email, **fields):
    async def _go():
        async with AsyncTestSession() as s:
            u = (await s.execute(select(User).where(func.lower(User.email) == email.lower()))).scalar_one()
            for k, v in fields.items():
                setattr(u, k, v)
            await s.commit()
            return str(u.id)

    return asyncio.run(_go())


def make_admin(email):
    return _mutate(email, is_superuser=True, is_verified=True)


def add_user(client, email, **fields):
    r = client.post("/api/auth/register", json={"email": email, "password": "pw12345678"})
    assert r.status_code == 201, r.text
    return _mutate(email, **fields)


def add_payment(db, user_id, status, amount_paise=49900, created_at=None):
    import uuid

    n = next(_order)
    db.add(
        Payment(
            user_id=uuid.UUID(user_id),
            razorpay_order_id=f"order_{n}",
            amount_paise=amount_paise,
            currency="INR",
            status=status,
            created_at=created_at or datetime.utcnow(),
        )
    )
    db.commit()


@pytest.fixture()
def admin_client(client):
    client.post("/api/auth/register", json={"email": "admin@test.com", "password": "pw12345678"})
    make_admin("admin@test.com")
    with TestClient(app) as c:
        r = c.post("/api/auth/login", data={"username": "admin@test.com", "password": "pw12345678"})
        assert r.status_code in (200, 204), r.text
        yield c


@pytest.fixture()
def seeded(admin_client, client, db):
    """admin + paid(active) + created-only + paid(expired)."""
    yesterday = datetime.utcnow() - timedelta(days=1)
    paid = add_user(
        client, "paid@test.com", is_premium=True,
        premium_expires_at=datetime.utcnow() + timedelta(days=30),
        signup_source={"utm_source": "reddit", "ref": "google.com"},
    )
    created = add_user(client, "created@test.com", signup_source={"ref": "google.com"})
    expired = add_user(client, "expired@test.com", is_premium=True, premium_expires_at=yesterday)
    add_payment(db, paid, "paid")
    add_payment(db, created, "created")
    add_payment(db, expired, "paid")
    return {"paid": paid, "created": created, "expired": expired}


def test_summary_404_anonymous(client):
    assert client.get("/api/admin/summary").status_code == 404


def test_summary_404_non_admin(verified_user_client):
    assert verified_user_client.get("/api/admin/summary").status_code == 404


def test_summary_counts(admin_client, seeded):
    d = admin_client.get("/api/admin/summary").json()
    assert d["total_users"] == 4
    assert d["paying_users_ever"] == 2
    assert d["paying_users_active"] == 1
    assert d["revenue_paise"] == 99800
    assert d["abandoned_checkouts"] == 1
    assert d["conversion_pct"] == 50.0


def test_summary_source_buckets(admin_client, client):
    add_user(client, "s1@test.com", signup_source={"utm_source": "reddit", "ref": "google.com"})
    add_user(client, "s2@test.com", signup_source={"ref": "google.com"})
    add_user(client, "s3@test.com", signup_source=None)
    add_user(client, "s4@test.com", signup_source={})
    d = admin_client.get("/api/admin/summary").json()
    got = {r["source"]: r["signups"] for r in d["signups_by_source"]}
    assert got["reddit"] == 1 and got["google.com"] == 1
    assert got["unknown"] == 3  # s3, s4 + the admin (no source)
    assert [r["signups"] for r in d["signups_by_source"]] == sorted(
        (r["signups"] for r in d["signups_by_source"]), reverse=True
    )


def test_summary_weekly_shape(admin_client):
    w = admin_client.get("/api/admin/summary").json()["weekly"]
    assert len(w) == 8
    starts = [r["week_start"] for r in w]
    assert starts == sorted(starts)
    assert w[-1]["signups"] >= 1


def test_summary_has_no_secret_fields(admin_client, seeded):
    text = admin_client.get("/api/admin/summary").text
    for bad in ("hashed_password", "verification_code_hash", "encrypted"):
        assert bad not in text


# ── Task 2: /api/admin/users ─────────────────────────────────────────────────

def _emails(resp):
    return {i["email"] for i in resp.json()["items"]}


def test_users_404_non_admin(verified_user_client):
    assert verified_user_client.get("/api/admin/users").status_code == 404


def test_users_filters(admin_client, client, db, seeded):
    both = add_user(client, "both@test.com")
    add_payment(db, both, "created", created_at=datetime.utcnow() - timedelta(hours=2))
    add_payment(db, both, "paid")
    r = admin_client.get("/api/admin/users?filter=paid")
    assert _emails(r) == {"paid@test.com", "expired@test.com", "both@test.com"}
    r = admin_client.get("/api/admin/users?filter=abandoned")
    assert _emails(r) == {"created@test.com"}
    r = admin_client.get("/api/admin/users?filter=free")
    assert _emails(r) == {"admin@test.com", "created@test.com"}
    assert admin_client.get("/api/admin/users?filter=bogus").status_code == 422


def test_users_search_case_insensitive(admin_client, client):
    add_user(client, "mag@test.com", lichess_username="MagnusFan")
    add_user(client, "chess@test.com", chesscom_username="HikaruX")
    assert _emails(admin_client.get("/api/admin/users?q=magnus")) == {"mag@test.com"}
    assert _emails(admin_client.get("/api/admin/users?q=hikaru")) == {"chess@test.com"}
    assert _emails(admin_client.get("/api/admin/users?q=MAG@TEST")) == {"mag@test.com"}
    assert len(admin_client.get("/api/admin/users?q=TEST.COM").json()["items"]) == 3


def test_users_counts(admin_client, client, db, seeded):
    import uuid

    make_game(db, id="g1", platform_id="g1", user_id=uuid.UUID(seeded["paid"]))
    make_game(db, id="g2", platform_id="g2", user_id=uuid.UUID(seeded["paid"]))
    rows = {i["email"]: i for i in admin_client.get("/api/admin/users").json()["items"]}
    assert rows["paid@test.com"]["games_count"] == 2
    assert rows["paid@test.com"]["paid_total_paise"] == 49900
    assert rows["paid@test.com"]["payments_paid"] == 1
    assert rows["created@test.com"]["payments_created"] == 1
    assert rows["expired@test.com"]["premium_active"] is False
    assert rows["paid@test.com"]["premium_active"] is True


def test_users_pagination(admin_client, seeded):
    d = admin_client.get("/api/admin/users?page_size=2").json()
    assert len(d["items"]) == 2 and d["total"] == 4
    d2 = admin_client.get("/api/admin/users?page_size=2&page=2").json()
    assert len(d2["items"]) == 2
    assert not _emails_set(d) & _emails_set(d2)
    assert admin_client.get("/api/admin/users?page_size=500").status_code == 422


def _emails_set(d):
    return {i["email"] for i in d["items"]}


def test_users_no_secret_fields(admin_client, seeded):
    text = admin_client.get("/api/admin/users").text
    for bad in ("hashed_password", "verification_code_hash", "encrypted"):
        assert bad not in text
