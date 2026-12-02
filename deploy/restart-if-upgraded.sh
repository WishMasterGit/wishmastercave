#!/bin/bash
# Runs after every dpkg invocation, which unattended-upgrade makes several times in a row.
set -uo pipefail

maps_replaced_file() {
  grep -qE ' /usr/.* \(deleted\)$' "/proc/$1/maps" 2>/dev/null
}

for unit in wishmastercave-web.service wishmastercave-tunnel.service; do
  pid=$(systemctl show --property=MainPID --value "$unit")
  if [[ $pid != 0 ]] && maps_replaced_file "$pid"; then
    systemctl restart "$unit"
  fi
done
exit 0
