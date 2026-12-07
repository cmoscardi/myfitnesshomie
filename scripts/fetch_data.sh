#!/usr/bin/env bash
# Download the food datasets into data/raw and build data/foods.db.
# Standard tools only: bash, curl, shasum, python3 (stdlib). No virtualenv needed.
#
#   scripts/fetch_data.sh            # download anything missing, then build the db
#   scripts/fetch_data.sh --refresh-off   # also re-download the Open Food Facts dump
#
# USDA releases are pinned by file name + sha256. To move to a newer USDA release, change
# the file name below (see https://fdc.nal.usda.gov/download-datasets) and update its hash.
# Open Food Facts publishes one rolling daily dump with no versions; its download date is
# written to data/raw/OFF_DOWNLOADED_AT.
set -euo pipefail
cd "$(dirname "$0")/.."

USDA_BASE=https://fdc.nal.usda.gov/fdc-datasets
USDA_FILES=(
  "FoodData_Central_foundation_food_csv_2026-10-29.zip c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a"
  "FoodData_Central_sr_legacy_food_csv_2018-04.zip     b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0"
  "FoodData_Central_survey_food_csv_2024-10-31.zip     5ccc25ec2777a8982fbb61378a42f415316173eb11e48c9a8ba4cb19f5a4f29c"
  "FoodData_Central_branded_food_csv_2026-10-29.zip    8083c1ee3d64d34b2ce5339bfca691b5c46cc675e51a938a64cb7c7eb9eab5e5"
)
OFF_URL=https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz
OFF_FILE=data/raw/en.openfoodfacts.org.products.csv.gz

mkdir -p data/raw by_day

for entry in "${USDA_FILES[@]}"; do
  read -r f sha <<<"$entry"
  if [ ! -f "data/raw/$f" ]; then
    echo "Downloading $f"
    curl -fL --retry 3 -o "data/raw/$f.part" "$USDA_BASE/$f"
    mv "data/raw/$f.part" "data/raw/$f"
  fi
  echo "$sha  data/raw/$f" | shasum -a 256 -c -
done

if [ ! -f "$OFF_FILE" ] || [ "${1:-}" = "--refresh-off" ]; then
  echo "Downloading Open Food Facts dump (~1.5 GB)"
  curl -fL --retry 3 -o "$OFF_FILE.part" "$OFF_URL"
  gzip -t "$OFF_FILE.part"
  mv "$OFF_FILE.part" "$OFF_FILE"
  date -u +%Y-%m-%dT%H:%M:%SZ > data/raw/OFF_DOWNLOADED_AT
fi

python3 -I scripts/build_db.py data/raw data/foods.db
