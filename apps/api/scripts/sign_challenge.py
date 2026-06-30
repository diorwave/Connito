#!/usr/bin/env python3
"""Sign a dashboard login challenge with a btcli HOTKEY (headless).

Reads the hotkey straight from ~/.bittensor/wallets and signs the nonce with
sr25519. Needs only `substrate-interface` (no full `bittensor` install) — run it
with the project venv: apps/api/.venv/bin/python apps/api/scripts/sign_challenge.py …

Usage:
    python sign_challenge.py <wallet> <hotkey> "<nonce>"

<wallet> / <hotkey> may be the btcli NAMES (see `btcli wallet list`) OR the ss58
addresses — the script searches your wallets by ss58 if the names don't resolve.

This is the LOGIN key (proves who you are). It is NOT the SSH key for the miner.
Curve/bytes: signs nonce.encode("utf-8") with sr25519 — exactly what the backend verifies.
"""

from __future__ import annotations

import glob
import json
import os
import sys


def _wallet_root() -> str:
    return os.environ.get("BT_WALLET_PATH") or os.path.expanduser("~/.bittensor/wallets")


def find_hotkey_file(wallet: str, hotkey: str) -> str | None:
    root = _wallet_root()
    direct = os.path.join(root, wallet, "hotkeys", hotkey)
    if os.path.isfile(direct):
        return direct
    # Either arg may be an ss58 address — match it against each hotkey file.
    targets = {wallet, hotkey}
    for path in glob.glob(os.path.join(root, "*", "hotkeys", "*")):
        try:
            with open(path) as f:
                data = json.load(f)
        except Exception:
            continue
        if data.get("ss58Address") in targets:
            return path
    return None


def main() -> int:
    if len(sys.argv) != 4 or not sys.argv[3].strip():
        print('usage: python sign_challenge.py <wallet> <hotkey> "<nonce>"', file=sys.stderr)
        return 2

    wallet, hotkey, nonce = sys.argv[1], sys.argv[2], sys.argv[3]

    path = find_hotkey_file(wallet, hotkey)
    if not path:
        print(
            f"could not find a hotkey under {_wallet_root()} matching "
            f"{wallet!r}/{hotkey!r}.\n"
            "tip: run `btcli wallet list` to see your wallet & hotkey NAMES, or pass the "
            "hotkey ss58 address.",
            file=sys.stderr,
        )
        return 4

    with open(path) as f:
        data = json.load(f)

    # btcli stores mnemonic-created keys with secretPhrase/secretSeed; keys created from
    # a --uri (e.g. //Alice) instead carry a raw privateKey. Accept all three.
    if not (data.get("secretPhrase") or data.get("secretSeed") or data.get("privateKey")):
        print(
            f"hotkey file {path} has no secretPhrase/secretSeed/privateKey (encrypted?)",
            file=sys.stderr,
        )
        return 5

    # Use whichever sr25519 lib is present: substrate-interface OR bittensor_wallet
    # (the latter ships with btcli). Same Keypair API on both.
    Keypair = None
    try:
        from substrateinterface import Keypair as _K

        Keypair = _K
    except ImportError:
        try:
            from bittensor_wallet import Keypair as _K

            Keypair = _K
        except ImportError:
            pass
    if Keypair is None:
        print(
            "no sr25519 lib found. install one:  pip install substrate-interface\n"
            "(or run on a machine with btcli/bittensor_wallet installed)",
            file=sys.stderr,
        )
        return 3

    if data.get("secretPhrase"):
        keypair = Keypair.create_from_mnemonic(data["secretPhrase"])
    elif data.get("secretSeed"):
        keypair = Keypair.create_from_seed(data["secretSeed"])
    else:
        keypair = Keypair.create_from_private_key(
            data["privateKey"],
            ss58_address=data.get("ss58Address"),
            crypto_type=data.get("cryptoType", 1),
        )

    expected = data.get("ss58Address")
    if expected and keypair.ss58_address != expected:
        print(
            f"warning: derived address {keypair.ss58_address} != file {expected}",
            file=sys.stderr,
        )

    signature = keypair.sign(nonce.encode("utf-8"))
    print(f"hotkey:    {keypair.ss58_address}", file=sys.stderr)
    print("0x" + signature.hex())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
