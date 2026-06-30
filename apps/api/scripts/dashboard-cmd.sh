#!/usr/bin/env bash
#
# dashboard-cmd.sh — miner-side forced command for the Connito dashboard SSH key.
#
# This is what makes the push model safe: the dashboard's dedicated SSH key is bound
# to THIS script via an authorized_keys forced command, so the only thing that key can
# ever do is run one of the allow-listed actions below. The requested action arrives in
# $SSH_ORIGINAL_COMMAND as a fixed token; anything not in the allow-list is rejected and
# logged. There is NO passthrough to a shell and NO argument interpolation.
#
# Install (on the miner):
#   1. sudo install -m 0755 dashboard-cmd.sh /opt/dashboard-cmd.sh
#   2. Set TRAINER_SERVICE / MANAGER below (or via /etc/default/dashboard-cmd).
#   3. Add the dashboard's PUBLIC key to the control user's ~/.ssh/authorized_keys with
#      a forced command + restrictions (replace <BACKEND_IP> and the key):
#
#        command="/opt/dashboard-cmd.sh",no-port-forwarding,no-X11-forwarding,no-pty,no-agent-forwarding,from="<BACKEND_IP>" ssh-ed25519 AAAA...dashboard-key
#
#   4. Restrict inbound SSH on the miner to <BACKEND_IP> at the firewall.
#
set -euo pipefail

# Optional config override file.
[ -r /etc/default/dashboard-cmd ] && . /etc/default/dashboard-cmd

# Process manager: "systemd" (default), "pm2", or "docker".
MANAGER="${MANAGER:-systemd}"
# Service / process / container name of the trainer.
TRAINER_SERVICE="${TRAINER_SERVICE:-connito-trainer}"

LOG_TAG="dashboard-cmd"

log() { logger -t "$LOG_TAG" -- "$1" 2>/dev/null || echo "[$LOG_TAG] $1" >&2; }

# The action is whatever the backend asked to "run". We trust ONLY the allow-list.
ACTION="${SSH_ORIGINAL_COMMAND:-}"

reject() {
  log "REJECTED action='${ACTION}' from='${SSH_CLIENT:-?}'"
  echo "rejected: unrecognized action" >&2
  exit 42
}

# Map an allow-listed action token to the real manager command. No user input is ever
# placed on the command line — only the constants below.
run_manager() {
  local verb="$1" # start|stop|restart|status
  case "$MANAGER" in
    systemd)
      case "$verb" in
        start)   systemctl start   "$TRAINER_SERVICE" ;;
        stop)    systemctl stop    "$TRAINER_SERVICE" ;;
        restart) systemctl restart "$TRAINER_SERVICE" ;;
        status)  systemctl is-active "$TRAINER_SERVICE" || true ;;
      esac
      ;;
    pm2)
      case "$verb" in
        start)   pm2 start   "$TRAINER_SERVICE" ;;
        stop)    pm2 stop    "$TRAINER_SERVICE" ;;
        restart) pm2 restart "$TRAINER_SERVICE" ;;
        status)  pm2 jlist | grep -q "\"name\":\"$TRAINER_SERVICE\".*\"status\":\"online\"" && echo active || echo inactive ;;
      esac
      ;;
    docker)
      case "$verb" in
        start)   docker start   "$TRAINER_SERVICE" ;;
        stop)    docker stop    "$TRAINER_SERVICE" ;;
        restart) docker restart "$TRAINER_SERVICE" ;;
        status)  docker inspect -f '{{.State.Status}}' "$TRAINER_SERVICE" 2>/dev/null | grep -q running && echo active || echo inactive ;;
      esac
      ;;
    *) echo "bad manager: $MANAGER" >&2; exit 50 ;;
  esac
}

case "$ACTION" in
  start_trainer)
    log "start_trainer"
    run_manager start
    echo "started ${TRAINER_SERVICE}"
    ;;
  stop_trainer)
    log "stop_trainer"
    run_manager stop
    echo "stopped ${TRAINER_SERVICE}"
    ;;
  restart_trainer)
    log "restart_trainer"
    run_manager restart
    echo "restarted ${TRAINER_SERVICE}"
    ;;
  get_status)
    state="$(run_manager status)"
    # Normalize to a line the backend parser understands.
    if echo "$state" | grep -qi active; then
      echo "trainer: active"
    else
      echo "trainer: inactive"
    fi
    # Best-effort extra detail (never fatal).
    if [ "$MANAGER" = "systemd" ]; then
      systemctl show "$TRAINER_SERVICE" -p ActiveState -p SubState -p ActiveEnterTimestamp 2>/dev/null || true
    fi
    ;;
  *)
    reject
    ;;
esac
