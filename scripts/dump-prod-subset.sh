#!/usr/bin/env bash
# Dumps a subset of production data into the local Docker DB.
# Usage: PROD_DATABASE_URL="..." ./scripts/dump-prod-subset.sh [limit]
# Requires: Docker running with `docker compose up -d`

set -euo pipefail

LIMIT="${1:-200}"
DB="${PROD_DATABASE_URL:?PROD_DATABASE_URL must be set}"
CONTAINER="autoguessr-db-1"
TMPDIR_HOST="$(mktemp -d)"

cleanup() { rm -rf "$TMPDIR_HOST"; }
trap cleanup EXIT

echo "Dumping prod subset (limit=${LIMIT})..."

psql_prod() {
  docker run --rm postgres:16 psql "$DB" -t -A -F',' "$@"
}

dump_table() {
  local label="$1"
  local query="$2"
  local file="${TMPDIR_HOST}/${label}.csv"
  psql_prod -c "COPY ($query) TO STDOUT WITH CSV HEADER" > "$file"
  echo "  ✓ ${label}"
}

dump_table "Category"    'SELECT * FROM "Category"'
dump_table "Region"      'SELECT * FROM "Region"'
dump_table "FeatureFlag" 'SELECT * FROM "FeatureFlag"'
dump_table "KnownMake"   'SELECT * FROM "KnownMake"'
dump_table "KnownModel"  'SELECT * FROM "KnownModel"'

# Prod only has this table once its migration has been deployed there
HAS_CAR_STATS="$(psql_prod -c "SELECT to_regclass('\"CarStats\"') IS NOT NULL")"
if [[ "$HAS_CAR_STATS" == "t" ]]; then
  dump_table "CarStats"  'SELECT * FROM "CarStats"'
fi

# Resolve selected vehicle IDs once to avoid re-running the expensive join for every table
echo "  Resolving vehicle IDs..."
VEHICLE_IDS=$(psql_prod -c "
  SELECT string_agg(quote_literal(id), ',') FROM (
    SELECT v.id FROM \"Vehicle\" v
    JOIN \"Image\" i ON i.\"vehicleId\" = v.id
    WHERE i.\"isActive\" = true
    GROUP BY v.id
    ORDER BY COUNT(i.id) DESC
    LIMIT ${LIMIT}
  ) ids
")

if [[ -z "$VEHICLE_IDS" ]]; then
  echo "Error: no vehicles found in prod" >&2
  exit 1
fi

dump_table "Vehicle"         "SELECT * FROM \"Vehicle\" WHERE id IN (${VEHICLE_IDS})"
dump_table "VehicleAlias"    "SELECT * FROM \"VehicleAlias\" WHERE \"vehicleId\" IN (${VEHICLE_IDS})"
dump_table "VehicleCategory" "SELECT * FROM \"VehicleCategory\" WHERE \"vehicleId\" IN (${VEHICLE_IDS})"
dump_table "Image"           "SELECT * FROM \"Image\" WHERE \"vehicleId\" IN (${VEHICLE_IDS}) AND \"isActive\" = true"
dump_table "ImageStats"      "SELECT s.* FROM \"ImageStats\" s JOIN \"Image\" i ON i.id = s.\"imageId\" WHERE i.\"vehicleId\" IN (${VEHICLE_IDS}) AND i.\"isActive\" = true"

echo "Loading into local DB (container: ${CONTAINER})..."

# Truncate in dependency order before loading
docker exec "$CONTAINER" psql -U postgres autoguessr_local -c "
  TRUNCATE \"ImageStats\", \"Image\", \"VehicleCategory\", \"VehicleAlias\", \"Vehicle\",
           \"CarStats\", \"KnownModel\", \"KnownMake\", \"FeatureFlag\", \"Region\", \"Category\" CASCADE;
"

load_table() {
  local table="$1"
  local file="${TMPDIR_HOST}/${table}.csv"
  local header columns extra extra_names shared
  header="$(head -n 1 "$file" | tr -d '\r"')"
  columns="\"${header//,/\",\"}\""

  # Match columns by name: prod can have columns that this branch's schema lacks.
  extra="$(docker exec "$CONTAINER" psql -U postgres autoguessr_local -v ON_ERROR_STOP=1 -t -A -c "
    SELECT string_agg(format('ADD COLUMN %I text', c), ', ')
    FROM unnest(string_to_array('${header}', ',')) c
    WHERE c NOT IN (SELECT column_name FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = '${table}')")"
  shared="$(docker exec "$CONTAINER" psql -U postgres autoguessr_local -v ON_ERROR_STOP=1 -t -A -c "
    SELECT string_agg(format('%I', column_name), ',')
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = '${table}'
      AND column_name = ANY(string_to_array('${header}', ','))")"
  if [[ -n "$extra" ]]; then
    extra_names="${extra//ADD COLUMN /}"
    echo "  ! ${table}: skipping prod-only columns (${extra_names// text/})"
  fi

  docker exec -i "$CONTAINER" psql -q -U postgres autoguessr_local -v ON_ERROR_STOP=1 \
    -c "CREATE TEMP TABLE incoming (LIKE \"${table}\" INCLUDING DEFAULTS)" \
    -c "${extra:+ALTER TABLE incoming ${extra}}" \
    -c "COPY incoming (${columns}) FROM STDIN WITH CSV HEADER" \
    -c "INSERT INTO \"${table}\" (${shared}) SELECT ${shared} FROM incoming" < "$file"
  echo "  ✓ ${table}"
}

load_table "Category"
load_table "Region"
load_table "FeatureFlag"
load_table "KnownMake"
load_table "KnownModel"
if [[ "$HAS_CAR_STATS" == "t" ]]; then
  load_table "CarStats"
else
  echo "  ! CarStats: not in prod yet, so run scripts/import-car-stats.ts --apply to fill it"
fi
load_table "Vehicle"
load_table "VehicleAlias"
load_table "VehicleCategory"
load_table "Image"
load_table "ImageStats"

echo "Done."
