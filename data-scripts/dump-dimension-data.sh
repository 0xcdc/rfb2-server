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
  -u$DB_USER \
  foodbank \
  --no-tablespaces \
  --no-create-info \
  --skip-add-locks \
  --skip-disable-keys \
  --ignore-table=foodbank.visit \
  --ignore-table=foodbank.household \
  --ignore-table=foodbank.keys |
  perl -n -e 'if(!/^\/\*!\d{5}/) { print; };' > fact-tables.sql

echo "insert into \`keys\` values ('household', 1), ('visit', 1), ('client', 1);" >> dimension-data.sql
