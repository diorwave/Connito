"""Per-user pins: auth-gated, hotkey from session, idempotent, persistent."""

from __future__ import annotations


async def test_pins_require_auth(client):
    assert (await client.get("/pins")).status_code == 401
    assert (await client.post("/pins", json={"miner_uid": 5})).status_code == 401
    assert (await client.delete("/pins/5")).status_code == 401


async def test_pin_lifecycle_idempotent(client, auth_headers):
    assert (await client.get("/pins", headers=auth_headers)).json() == []

    # add
    r = await client.post("/pins", json={"miner_uid": 84}, headers=auth_headers)
    assert r.status_code == 200
    assert r.json() == [84]

    # idempotent add — no duplicate
    r = await client.post("/pins", json={"miner_uid": 84}, headers=auth_headers)
    assert r.json() == [84]

    # second pin
    await client.post("/pins", json={"miner_uid": 156}, headers=auth_headers)
    assert set((await client.get("/pins", headers=auth_headers)).json()) == {84, 156}

    # delete (idempotent)
    assert (await client.delete("/pins/84", headers=auth_headers)).json() == [156]
    assert (await client.delete("/pins/84", headers=auth_headers)).json() == [156]


async def test_pins_scoped_to_hotkey(client, auth_headers, session_factory):
    """A pin made by one hotkey is invisible to another (body cannot set hotkey)."""
    from datetime import datetime, timedelta, timezone

    from app.core.security import issue_token
    from app.db.models import Session as SessionModel

    await client.post("/pins", json={"miner_uid": 7}, headers=auth_headers)

    # a different operator session
    async with session_factory() as s:
        row = SessionModel(
            hotkey="5DifferentOperator", expires_at=datetime.now(timezone.utc) + timedelta(hours=1)
        )
        s.add(row)
        await s.commit()
        await s.refresh(row)
        other_token, _ = issue_token("5DifferentOperator", row.id)
    other = {"Authorization": f"Bearer {other_token}"}

    assert (await client.get("/pins", headers=other)).json() == []  # not visible
