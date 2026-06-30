"""The SSH executor is never reached with unvalidated input or without a configured
VPS connection, and a valid action flows through audit -> SSH -> audit."""

from __future__ import annotations

import app.control.ssh as ssh_mod
from app.control.connection import connection_store
from app.control.ssh import SshResult

CONN_BODY = {"host": "10.0.0.5", "port": 22, "user": "connito", "private_key": "DUMMY-KEY"}


def _fake_runner_factory():
    calls: list = []

    async def runner(action, conn):
        calls.append((action, conn))
        return SshResult(exit_code=0, stdout="trainer: active", stderr="")

    return runner, calls


async def _set_connection(client, headers):
    return await client.put("/control/connection", headers=headers, json=CONN_BODY)


async def test_unknown_action_never_hits_ssh(client, auth_headers, monkeypatch):
    runner, calls = _fake_runner_factory()
    monkeypatch.setattr(ssh_mod, "run_action", runner)
    await _set_connection(client, auth_headers)

    resp = await client.post("/control/set_hyperparameter", headers=auth_headers)

    assert resp.status_code == 400
    assert resp.json()["error"]["code"] == "unknown_action"
    assert calls == []  # SSH layer never invoked


async def test_action_without_connection_rejected(client, auth_headers, monkeypatch):
    runner, calls = _fake_runner_factory()
    monkeypatch.setattr(ssh_mod, "run_action", runner)
    # No connection configured for this session.

    resp = await client.post("/control/restart_trainer", headers=auth_headers)

    assert resp.status_code == 409
    assert resp.json()["error"]["code"] == "no_connection"
    assert calls == []


async def test_unauthenticated_control_rejected(client, monkeypatch):
    runner, calls = _fake_runner_factory()
    monkeypatch.setattr(ssh_mod, "run_action", runner)

    resp = await client.post("/control/restart_trainer")  # no auth header

    assert resp.status_code == 401
    assert calls == []


async def test_valid_action_flows_through_audit(client, auth_headers, monkeypatch):
    runner, calls = _fake_runner_factory()
    monkeypatch.setattr(ssh_mod, "run_action", runner)

    info = await _set_connection(client, auth_headers)
    assert info.status_code == 200
    assert info.json()["configured"] is True
    assert info.json()["host"] == "10.0.0.5"

    resp = await client.post("/control/restart_trainer", headers=auth_headers)

    assert resp.status_code == 200
    body = resp.json()
    assert body["action"] == "restart_trainer"
    assert body["status"] == "DONE"
    assert len(calls) == 1
    assert calls[0][0].value == "restart_trainer"

    audit = await client.get("/audit", headers=auth_headers)
    assert audit.status_code == 200
    assert any(e["action"] == "restart_trainer" and e["status"] == "DONE" for e in audit.json())


async def test_status_endpoint(client, auth_headers, monkeypatch):
    runner, _ = _fake_runner_factory()
    monkeypatch.setattr(ssh_mod, "run_action", runner)
    await _set_connection(client, auth_headers)

    resp = await client.get("/control/status", headers=auth_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["reachable"] is True
    assert body["trainer_up"] is True


async def test_connection_lifecycle(client, auth_headers):
    # Starts unconfigured.
    r = await client.get("/control/connection", headers=auth_headers)
    assert r.json()["configured"] is False

    await _set_connection(client, auth_headers)
    r = await client.get("/control/connection", headers=auth_headers)
    assert r.json()["configured"] is True

    await client.delete("/control/connection", headers=auth_headers)
    r = await client.get("/control/connection", headers=auth_headers)
    assert r.json()["configured"] is False

    # Clean module-level store so other tests start fresh.
    connection_store._by_session.clear()
