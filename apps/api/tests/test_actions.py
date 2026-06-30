"""Action enum validation: only the four v2 actions are accepted."""

from __future__ import annotations

import pytest

from app.control.actions import ALLOWED_ACTIONS, ControlAction, parse_action


def test_known_actions_parse():
    assert parse_action("restart_trainer") is ControlAction.RESTART_TRAINER
    assert parse_action("stop_trainer") is ControlAction.STOP_TRAINER
    assert parse_action("start_trainer") is ControlAction.START_TRAINER
    assert parse_action("get_status") is ControlAction.GET_STATUS


@pytest.mark.parametrize(
    "bad", ["", "set_hyperparameter", "restart", "RESTART_TRAINER", "rm -rf /", "get_status; ls"]
)
def test_unknown_actions_rejected(bad):
    with pytest.raises(ValueError):
        parse_action(bad)


def test_v2_excludes_config_mutation():
    # set_hyperparameter is explicitly out of scope for v2.
    assert "set_hyperparameter" not in ALLOWED_ACTIONS
    assert ALLOWED_ACTIONS == {
        "restart_trainer",
        "stop_trainer",
        "start_trainer",
        "get_status",
    }
