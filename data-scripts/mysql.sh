#!/usr/bin/env bash
set -euo pipefail

export EXPORT_TO_SHELL="
DB_USER:mysql.user
DB_PASS:mysql.password
"
eval "$(node ./credentials.js)"
unset EXPORT_TO_SHELL

: "${DB_USER:?ERROR: Missing mysql.user in credentials.js}"
: "${DB_PASS:?ERROR: Missing mysql.password in credentials.js}"

export MYSQL_PWD="$DB_PASS"
cleanup() {
  unset MYSQL_PWD
  printf '\033[0m'
}
trap cleanup EXIT

printf '\033[32m'
mysql -u"$DB_USER" --prompt='DEV-foodbank (\d)> ' foodbank
