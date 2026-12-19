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

mysqldump \
  -u "$DB_USER" \
  foodbank \
  --no-tablespaces \
  --no-data \
  --skip-add-drop-table \
  --skip-quote-names \
  --ignore-table=foodbank.household_visit |
  perl -n -e 'if(!/!\d{5}/) { print; };'  > schema.sql
