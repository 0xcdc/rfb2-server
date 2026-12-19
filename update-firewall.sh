#!/usr/bin/env bash
set -euo pipefail

export EXPORT_TO_SHELL="
PROJECT_ID:google.projectName
INSTANCE_NAME:prodMysqlConfig.instanceName
RULE_NAME:prodMysqlConfig.devFirewallName
"
eval "$(node ./credentials.js)"

: "${PROJECT_ID:?ERROR: Missing credentials.google.projectName in credentials.js}"
: "${INSTANCE_NAME:?ERROR: Missing credentials.prodMysqlConfig.instanceName in credentials.js}"
: "${RULE_NAME:?ERROR: Missing credentials.prodMysqlConfig.devFirewallName in credentials.js}"

STATE_FILE="$HOME/.local/state/cloudsql-ip-${INSTANCE_NAME}.txt"

FORCE=0
if [[ "${1:-}" == "--force" ]]; then
  FORCE=1
fi

# 1. Detect current public IPv4 address (Starlink CGNAT egress)
CURRENT_IP="$(curl -4 -fsS --max-time 5 https://api.ipify.org || curl -4 -fsS --max-time 5 https://ifconfig.me/ip)"
if [[ ! "$CURRENT_IP" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]; then
  echo "ERROR: Failed to determine a valid IPv4 address (got: '$CURRENT_IP')" >&2
  exit 1
fi
CURRENT_CIDR="${CURRENT_IP}/32"

mkdir -p "$(dirname "$STATE_FILE")"
LAST_IP=""
if [[ -f "$STATE_FILE" ]]; then
  LAST_IP="$(<"$STATE_FILE")"
fi

if [[ "$FORCE" -eq 0 && "$CURRENT_IP" == "$LAST_IP" ]]; then
  echo "IP unchanged ($CURRENT_CIDR); skipping update for '$RULE_NAME'."
  exit 0
fi

# 2. Fetch existing authorizedNetworks and update ONLY $RULE_NAME
ACCESS_TOKEN="$(gcloud auth print-access-token)"
API_URL="https://sqladmin.googleapis.com/v1/projects/${PROJECT_ID}/instances/${INSTANCE_NAME}"

EXISTING_JSON="$(curl -fsS -H "Authorization: Bearer ${ACCESS_TOKEN}" "$API_URL" \
  | jq -c '.settings.ipConfiguration.authorizedNetworks // []')"

UPDATED_JSON="$(printf '%s' "$EXISTING_JSON" | jq -c --arg name "$RULE_NAME" --arg cidr "$CURRENT_CIDR" '
  if any(.[]; .name == $name) then
    map(if .name == $name then .value = $cidr else . end)
  else
    . + [{"name": $name, "value": $cidr}]
  end
')"

# Skip the PATCH if the rule already has the exact IP on the server
CURRENT_SERVER_CIDR="$(printf '%s' "$EXISTING_JSON" | jq -r --arg name "$RULE_NAME" '.[] | select(.name == $name) | .value // empty')"
if [[ "$FORCE" -eq 0 && "$CURRENT_SERVER_CIDR" == "$CURRENT_CIDR" ]]; then
  printf '%s\n' "$CURRENT_IP" > "$STATE_FILE"
  echo "Cloud SQL already has '$RULE_NAME' set to $CURRENT_CIDR."
  exit 0
fi

echo "Updating '$RULE_NAME' on $INSTANCE_NAME to $CURRENT_CIDR..."
PAYLOAD="$(jq -n --argjson nets "$UPDATED_JSON" '{
  settings: {
    ipConfiguration: {
      authorizedNetworks: $nets
    }
  }
}')"

curl -fsS -X PATCH \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD" \
  "$API_URL" > /dev/null

printf '%s\n' "$CURRENT_IP" > "$STATE_FILE"
echo "Updated '$RULE_NAME' to $CURRENT_CIDR."
