"""The fixed control-action ENUM. This is the ONLY vocabulary that can reach SSH.

The token sent to the miner is exactly `ControlAction.value` — a fixed string from
this closed set. No user input is ever interpolated into an SSH command. The miner's
forced-command script maps these same tokens to real process-manager commands.
"""

from __future__ import annotations

from enum import Enum


class ControlAction(str, Enum):
    RESTART_TRAINER = "restart_trainer"
    STOP_TRAINER = "stop_trainer"
    START_TRAINER = "start_trainer"
    GET_STATUS = "get_status"


# v2 deliberately excludes set_hyperparameter / any config mutation (see spec).
ALLOWED_ACTIONS: frozenset[str] = frozenset(a.value for a in ControlAction)


def parse_action(raw: str) -> ControlAction:
    """Validate an inbound action string against the enum. Raises ValueError if unknown.

    This runs BEFORE any SSH call — an unknown action never reaches the executor.
    """
    try:
        return ControlAction(raw)
    except ValueError as exc:
        raise ValueError(f"Unknown control action: {raw!r}") from exc
