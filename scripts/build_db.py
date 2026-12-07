#!/usr/bin/env python3
"""Build data/foods.db (SQLite) from the downloaded dataset archives in data/raw.

Usage: python3 -I scripts/build_db.py data/raw data/foods.db

Reads the archives directly (no unzip needed):
  data/raw/FoodData_Central_*_csv_*.zip      USDA FoodData Central
  data/raw/en.openfoodfacts.org.products.csv.gz   Open Food Facts

Tables in the output:
  foods(id, source, name, brand, barcode, kcal, protein_g, carbs_g, fat_g, fiber_g,
        sugar_g, serving_g, serving_label, countries)
      id is "fdc:<fdc_id>" or "off:<barcode>". Nutrients are per 100 g (or 100 ml).
  portions(food_id, label, gram_weight)   -- USDA household measures ("1 cup, chopped" = 128 g)
  foods_fts                               -- FTS5 full-text index on name + brand
"""
import csv
import gzip
import io
import sqlite3
import sys
import zipfile
from pathlib import Path

csv.field_size_limit(sys.maxsize)

FDC_TYPES = {
    "foundation_food": "usda_foundation",
    "sr_legacy_food": "usda_sr_legacy",
    "survey_fndds_food": "usda_survey",
    "branded_food": "usda_branded",
}

# column -> FDC nutrient ids in priority order. The survey (FNDDS) release stores the
# old 3-digit nutrient_nbr (208, 203, ...) in food_nutrient.nutrient_id, so both appear.
NUTRIENTS = {
    "kcal": ["1008", "208", "2047", "957", "2048", "958"],
    "protein_g": ["1003", "203"],
    "carbs_g": ["1005", "205", "1050"],
    "fat_g": ["1004", "204"],
    "fiber_g": ["1079", "291"],
    "sugar_g": ["2000", "269", "1063"],
}
NUTRIENT_RANK = {nid: (col, rank) for col, ids in NUTRIENTS.items() for rank, nid in enumerate(ids)}

COLS = ["id", "source", "name", "brand", "barcode", "kcal", "protein_g", "carbs_g", "fat_g",
        "fiber_g", "sugar_g", "serving_g", "serving_label", "countries"]
INSERT_FOOD = f"INSERT OR REPLACE INTO foods VALUES ({','.join('?' * len(COLS))})"


def zip_csv(zf: zipfile.ZipFile, name: str):
    member = next((m for m in zf.namelist() if m.endswith("/" + name) or m == name), None)
    if member is None:
        return
    with zf.open(member) as raw:
        yield from csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8", newline=""))


def num(s):
    try:
        v = float(s)
    except (TypeError, ValueError):
        return None
    return v if v == v else None  # drop NaN


def load_fdc(db: sqlite3.Connection, path: Path):
    zf = zipfile.ZipFile(path)
    foods = {}
    for r in zip_csv(zf, "food.csv"):
        src = FDC_TYPES.get(r["data_type"])
        if src:
            foods[r["fdc_id"]] = [src, r["description"].strip()]
    if not foods:
        return

    # nutrients: keep the highest-priority id per (food, column)
    best = {}  # (fdc_id, col) -> (rank, amount)
    for r in zip_csv(zf, "food_nutrient.csv"):
        hit = NUTRIENT_RANK.get(r["nutrient_id"])
        if hit is None or r["fdc_id"] not in foods:
            continue
        amt = num(r["amount"])
        if amt is None:
            continue
        col, rank = hit
        key = (r["fdc_id"], col)
        if key not in best or rank < best[key][0]:
            best[key] = (rank, amt)

    branded = {}
    for r in zip_csv(zf, "branded_food.csv"):
        if r["fdc_id"] in foods:
            brand = r.get("brand_name") or r.get("brand_owner") or ""
            size, unit = num(r.get("serving_size")), (r.get("serving_size_unit") or "").lower()
            serving_g = size if size and unit in ("g", "grm", "ml", "mlt") else None
            label = (r.get("household_serving_fulltext") or "").strip()
            if size:
                label = f"{label} ({size:g} {unit})".strip()
            branded[r["fdc_id"]] = (brand.strip(), r.get("gtin_upc", "").strip(), serving_g, label)

    rows = []
    for fdc_id, (src, name) in foods.items():
        vals = [best.get((fdc_id, c), (0, None))[1] for c in NUTRIENTS]
        if vals[0] is None:
            continue  # no energy value: not useful for logging
        brand, barcode, serving_g, label = branded.get(fdc_id, ("", "", None, ""))
        rows.append((f"fdc:{fdc_id}", src, name, brand, barcode, *vals, serving_g, label, "United States"))
    db.executemany(INSERT_FOOD, rows)
    del best, branded

    units = {r["id"]: r["name"] for r in zip_csv(zf, "measure_unit.csv")}
    prow = []
    for r in zip_csv(zf, "food_portion.csv"):
        g = num(r["gram_weight"])
        if r["fdc_id"] not in foods or not g or g <= 0:
            continue
        if foods[r["fdc_id"]][0] == "usda_survey":
            label = r["portion_description"]  # survey 'modifier' is a numeric code
        else:
            unit = units.get(r["measure_unit_id"], "")
            unit = "" if unit == "undetermined" else unit
            parts = [r["amount"], unit, r["modifier"], r["portion_description"]]
            label = " ".join(p.strip() for p in parts if p and p.strip())
        prow.append((f"fdc:{r['fdc_id']}", label, g))
    db.executemany("INSERT INTO portions VALUES (?,?,?)", prow)
    db.commit()
    print(f"{path.name}: {len(rows)} foods, {len(prow)} portions", flush=True)


def load_off(db: sqlite3.Connection, path: Path):
    with gzip.open(path, "rt", encoding="utf-8", newline="", errors="replace") as f:
        reader = csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE)
        header = next(reader)
        ix = {name: i for i, name in enumerate(header)}
        want = ["code", "product_name", "brands", "countries_en", "serving_size", "serving_quantity",
                "energy-kcal_100g", "energy_100g", "proteins_100g", "carbohydrates_100g", "fat_100g",
                "fiber_100g", "sugars_100g"]
        c = {k: ix[k] for k in want}
        n_cols = len(header)
        batch, total = [], 0
        for r in reader:
            if len(r) != n_cols:
                continue
            name = r[c["product_name"]].strip()
            code = r[c["code"]].strip()
            if not name or not code:
                continue
            kcal = num(r[c["energy-kcal_100g"]])
            if kcal is None:
                kj = num(r[c["energy_100g"]])
                kcal = kj / 4.184 if kj is not None else None
            if kcal is None or not (0 <= kcal <= 950):
                continue
            vals = [num(r[c[k]]) for k in ("proteins_100g", "carbohydrates_100g", "fat_100g",
                                            "fiber_100g", "sugars_100g")]
            serving_g = num(r[c["serving_quantity"]])
            batch.append((f"off:{code}", "off", name, r[c["brands"]].strip(), code, kcal, *vals,
                          serving_g if serving_g and serving_g > 0 else None,
                          r[c["serving_size"]].strip(), r[c["countries_en"]].strip()))
            if len(batch) >= 50000:
                db.executemany(INSERT_FOOD, batch)
                total += len(batch)
                batch = []
                print(f"  off: {total} products...", flush=True)
        db.executemany(INSERT_FOOD, batch)
        total += len(batch)
    db.commit()
    print(f"{path.name}: {total} products", flush=True)


def build(raw_dir: Path, db_path: Path):
    tmp = db_path.with_suffix(".db.tmp")
    tmp.unlink(missing_ok=True)
    db = sqlite3.connect(tmp)
    db.executescript(
        """
        PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF;
        CREATE TABLE foods (
            id TEXT PRIMARY KEY, source TEXT, name TEXT, brand TEXT, barcode TEXT,
            kcal REAL, protein_g REAL, carbs_g REAL, fat_g REAL, fiber_g REAL, sugar_g REAL,
            serving_g REAL, serving_label TEXT, countries TEXT
        );
        CREATE TABLE portions (food_id TEXT, label TEXT, gram_weight REAL);
        """
    )
    for z in sorted(raw_dir.glob("FoodData_Central_*_csv_*.zip")):
        load_fdc(db, z)
    off = raw_dir / "en.openfoodfacts.org.products.csv.gz"
    if off.exists():
        load_off(db, off)

    print("indexing...", flush=True)
    db.executescript(
        """
        CREATE INDEX portions_food ON portions(food_id);
        CREATE INDEX foods_barcode ON foods(barcode);
        CREATE VIRTUAL TABLE foods_fts USING fts5(name, brand, content='foods', content_rowid='rowid');
        INSERT INTO foods_fts(rowid, name, brand) SELECT rowid, name, brand FROM foods;
        """
    )
    db.commit()
    db.close()
    tmp.replace(db_path)
    print(f"wrote {db_path}")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]))
