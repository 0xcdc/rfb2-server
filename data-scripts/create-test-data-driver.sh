#!/usr/bin/env bash
set -euo pipefail

run_sql() {
  local sql_file="$1"
  if [[ -s "$sql_file" ]]; then
    echo "Applying SQL: $sql_file"
    cat "$sql_file" | data-scripts/mysql.sh
  else
    echo "MISSING SQL: $sql_file"
  fi
}

run_sql "data-scripts/schema.sql"
run_sql "data-scripts/dimension-data.sql"

node data-scripts/create-test-data.js

run_sql "data-scripts/create-test-data-post.sql"
