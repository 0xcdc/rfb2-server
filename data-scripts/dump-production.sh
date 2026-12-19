#!/usr/bin/env bash
set -euo pipefail

export EXPORT_TO_SHELL="
DB_USER:mysql.user
DB_PASS:mysql.password
DB_HOST:prodMysqlConfig.publicIP
"
eval "$(node ./credentials.js)"
unset EXPORT_TO_SHELL

: "${DB_USER:?ERROR: Missing mysql.user in credentials.js}"
: "${DB_PASS:?ERROR: Missing mysql.password in credentials.js}"
: "${DB_HOST:?ERROR: Missing productionMysqlConfig.publicIP in credentials.js}"

export MYSQL_PWD="$DB_PASS"
trap 'unset MYSQL_PWD' EXIT

mysqldump \
  -h "$DB_HOST" \
  -u "$DB_USER" \
  --no-tablespaces \
  --set-gtid-purged=OFF \
  --single-transaction \
  foodbank \
  --ssl-mode=VERIFY_CA \
  --ssl-ca=server-ca.pem \
  --ssl-cert=client-cert.pem \
  --ssl-key=client-key.pem \
  > dump.sql
