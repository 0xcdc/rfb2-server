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
trap 'unset MYSQL_PWD' EXIT

mysql -u$DB_USER --prompt=$'\033[32mDEV-foodbank\033[0m (\d)> ' foodbank
