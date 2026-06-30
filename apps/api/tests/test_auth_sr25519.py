"""sr25519 signature verification + nonce lifecycle (valid / invalid / expired)."""

from __future__ import annotations

import time

import pytest

from app.auth.service import NonceStore, verify_sr25519


def test_nonce_single_use_and_binding():
    store = NonceStore()
    nonce, _ = store.issue("5Hotkey", ttl_seconds=60)
    # Wrong hotkey is rejected.
    assert store.consume(nonce, "5Other") is False
    # Correct hotkey consumes once...
    assert store.consume(nonce, "5Hotkey") is True
    # ...and only once (single-use).
    assert store.consume(nonce, "5Hotkey") is False


def test_nonce_expiry():
    store = NonceStore()
    nonce, _ = store.issue("5Hotkey", ttl_seconds=0)
    time.sleep(0.01)
    assert store.consume(nonce, "5Hotkey") is False


def test_unknown_nonce_rejected():
    store = NonceStore()
    assert store.consume("never-issued", "5Hotkey") is False


def test_sr25519_valid_and_invalid():
    substrate = pytest.importorskip("substrateinterface")
    keypair = substrate.Keypair.create_from_mnemonic(substrate.Keypair.generate_mnemonic())

    message = "connito-auth:test-nonce"
    sig = keypair.sign(message.encode("utf-8"))
    sig_hex = "0x" + sig.hex()

    # Valid signature verifies against the signer's hotkey.
    assert verify_sr25519(keypair.ss58_address, message, sig_hex) is True

    # Tampered message fails.
    assert verify_sr25519(keypair.ss58_address, message + "x", sig_hex) is False

    # Different hotkey fails.
    other = substrate.Keypair.create_from_mnemonic(substrate.Keypair.generate_mnemonic())
    assert verify_sr25519(other.ss58_address, message, sig_hex) is False

    # Garbage signature fails without raising.
    assert verify_sr25519(keypair.ss58_address, message, "0xdeadbeef") is False
