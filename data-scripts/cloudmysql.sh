#!/usr/bin/env bash
set -euo pipefail

export EXPORT_TO_SHELL="
DB_USER:prodMysqlConfig.user
DB_PASS:prodMysqlConfig.password
DB_HOST:prodMysqlConfig.publicIP
"
eval "$(node ./credentials.js)"
unset EXPORT_TO_SHELL

: "${DB_USER:?ERROR: Missing mysql.user in credentials.js}"
: "${DB_PASS:?ERROR: Missing mysql.password in credentials.js}"
: "${DB_HOST:?ERROR: Missing productionMysqlConfig.publicIP in credentials.js}"

export MYSQL_PWD="$DB_PASS"
trap 'unset MYSQL_PWD' EXIT

mysql  \
  -h "$DB_HOST" \
  -u "$DB_USER" \
  --prompt=$'\033[31mPROD-foodbank\033[0m (\d)> ' \
  --ssl-mode=VERIFY_CA \
  --ssl-ca=server-ca.pem \
  --ssl-cert=client-cert.pem \
  --ssl-key=client-key.pem \
  foodbank
