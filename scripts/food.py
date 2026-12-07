#!/usr/bin/env python3
"""Food lookup and daily log tool. Standard library only.

  python3 -I scripts/food.py search "greek yogurt plain" [--source generic|usda|branded|off|all] [--limit 15]
  python3 -I scripts/food.py show fdc:171287
  python3 -I scripts/food.py barcode 0894700010045
  python3 -I scripts/food.py log --date 2026-12-05 --meal breakfast --item "2 large eggs" --id fdc:171287 --grams 100
  python3 -I scripts/food.py log --date 2026-12-05 --meal dinner --item "chipotle bowl" --kcal 950 --protein 50 --carbs 90 --fat 40
  python3 -I scripts/food.py exercise --date 2026-12-05 --activity "45 min run" --kcal 520 --minutes 45
  python3 -I scripts/food.py day [2026-12-05]
"""
import argparse
import csv
import datetime as dt
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "data" / "foods.db"
DAYS = ROOT / "by_day"

FIELDS = ["meal", "item", "food_id", "food_name", "grams", "calories", "protein_g", "carbs_g",
          "fat_g", "fiber_g", "sugar_g", "notes"]
MACROS = ["calories", "protein_g", "carbs_g", "fat_g", "fiber_g", "sugar_g"]
EX_FIELDS = ["activity", "minutes", "kcal", "notes"]
DB_COLS = ["kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sugar_g"]

SOURCE_FILTERS = {
    "generic": ("usda_foundation", "usda_sr_legacy", "usda_survey"),
    "usda": ("usda_foundation", "usda_sr_legacy", "usda_survey", "usda_branded"),
    "branded": ("usda_branded", "off"),
    "off": ("off",),
}


def connect():
    if not DB.exists():
        sys.exit(f"{DB} not found. Run scripts/fetch_data.sh first.")
    db = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    return db


def fmt(v, nd=1):
    return "-" if v is None else f"{v:.{nd}f}"


def print_foods(rows):
    if not rows:
        print("no matches")
        return
    print(f"{'id':<22} {'source':<16} {'kcal':>5} {'P':>5} {'C':>5} {'F':>5}  name [brand] {{serving}}   (per 100 g)")
    for r in rows:
        brand = f" [{r['brand']}]" if r["brand"] else ""
        serving = f" {{{r['serving_label']} = {r['serving_g']:g} g}}" if r["serving_g"] else ""
        print(f"{r['id']:<22} {r['source']:<16} {fmt(r['kcal'], 0):>5} {fmt(r['protein_g']):>5} "
              f"{fmt(r['carbs_g']):>5} {fmt(r['fat_g']):>5}  {r['name']}{brand}{serving}")


def fts_query(text):
    # quote each word so punctuation in user text does not break FTS5 syntax; prefix-match the last
    words = [w.replace('"', "") for w in text.split() if w.replace('"', "")]
    return " ".join(f'"{w}"' for w in words[:-1]) + (f' "{words[-1]}"*' if words else "")


def cmd_search(a):
    db = connect()
    sql = ("SELECT f.* FROM foods_fts JOIN foods f ON f.rowid = foods_fts.rowid "
           "WHERE foods_fts MATCH ?")
    params = [fts_query(a.query)]
    if a.source != "all":
        srcs = SOURCE_FILTERS[a.source]
        sql += f" AND f.source IN ({','.join('?' * len(srcs))})"
        params += srcs
    if a.country:
        sql += " AND f.countries LIKE ?"
        params.append(f"%{a.country}%")
    sql += " ORDER BY bm25(foods_fts, 10.0, 2.0) + length(f.name) / 40.0 LIMIT ?"
    params.append(a.limit)
    print_foods(db.execute(sql, params).fetchall())


def get_food(db, food_id):
    r = db.execute("SELECT * FROM foods WHERE id = ?", (food_id,)).fetchone()
    if r is None:
        sys.exit(f"unknown food id {food_id}")
    return r


def cmd_show(a):
    db = connect()
    r = get_food(db, a.id)
    print_foods([r])
    if r["countries"]:
        print(f"countries: {r['countries']}")
    portions = db.execute("SELECT label, gram_weight FROM portions WHERE food_id = ?", (a.id,)).fetchall()
    if portions:
        print("portions:")
        for p in portions:
            print(f"  {p['label']} = {p['gram_weight']:g} g")


def cmd_barcode(a):
    db = connect()
    code = a.code.strip().lstrip("0")
    variants = {code} | {code.zfill(n) for n in (8, 12, 13, 14)}
    # USDA is canonical: list its rows before Open Food Facts rows
    q = (f"SELECT * FROM foods WHERE barcode IN ({','.join('?' * len(variants))}) "
         "ORDER BY source = 'off', source")
    print_foods(db.execute(q, sorted(variants)).fetchall())


def day_path(date):
    dt.date.fromisoformat(date)  # validate
    return DAYS / f"{date}.csv"


def exercise_path(date):
    dt.date.fromisoformat(date)  # validate
    return DAYS / f"exercise_{date}.csv"


def read_day(path):
    if not path.exists():
        return []
    with open(path, newline="") as f:
        return list(csv.DictReader(f))


def write_day(path, rows, fields=FIELDS):
    DAYS.mkdir(exist_ok=True)
    with open(path, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)


def cmd_log(a):
    if a.id:
        if a.grams is None:
            sys.exit("--grams is required with --id")
        db = connect()
        food = get_food(db, a.id)
        k = a.grams / 100.0
        vals = [None if food[c] is None else food[c] * k for c in DB_COLS]
        row = {"food_id": food["id"], "food_name": food["name"] + (f" [{food['brand']}]" if food["brand"] else ""),
               "grams": f"{a.grams:g}"}
    else:
        if a.kcal is None:
            sys.exit("give --id and --grams, or --kcal (and optional --protein/--carbs/--fat) for an estimate")
        vals = [a.kcal, a.protein, a.carbs, a.fat, a.fiber, a.sugar]
        row = {"food_id": "estimate", "food_name": "", "grams": "" if a.grams is None else f"{a.grams:g}"}

    for col, v in zip(MACROS, vals):
        row[col] = "" if v is None else (f"{v:.0f}" if col == "calories" else f"{v:.1f}")
    row.update(meal=a.meal, item=a.item, notes=a.notes or "")

    path = day_path(a.date)
    rows = read_day(path)
    rows.append(row)
    write_day(path, rows)
    print(f"logged to {path.relative_to(ROOT)}: {row['item']} -> {row['calories']} kcal, "
          f"P {row['protein_g']} C {row['carbs_g']} F {row['fat_g']}")


def cmd_exercise(a):
    if a.kcal < 0:
        sys.exit("--kcal must be the calories burned, as a positive number")
    row = {"activity": a.activity, "minutes": "" if a.minutes is None else f"{a.minutes:g}",
           "kcal": f"{a.kcal:.0f}", "notes": a.notes or ""}
    path = exercise_path(a.date)
    rows = read_day(path)
    rows.append(row)
    write_day(path, rows, EX_FIELDS)
    print(f"logged to {path.relative_to(ROOT)}: {row['activity']} -> {row['kcal']} kcal burned")


def cmd_day(a):
    date = a.date or dt.date.today().isoformat()
    path = day_path(date)
    rows = read_day(path)
    ex_rows = read_day(exercise_path(date))
    if not rows and not ex_rows:
        print(f"nothing logged for {date}")
        return
    print(f"{date}")
    print(f"{'#':>2} {'meal':<10} {'kcal':>5} {'P':>6} {'C':>6} {'F':>6}  item -> food")
    totals = dict.fromkeys(MACROS, 0.0)
    for i, r in enumerate(rows, 1):
        for m in MACROS:
            totals[m] += float(r[m] or 0)
        print(f"{i:>2} {r['meal']:<10} {r['calories']:>5} {r['protein_g']:>6} {r['carbs_g']:>6} "
              f"{r['fat_g']:>6}  {r['item']} -> {r['food_name'] or r['food_id']}")
    print(f"   {'TOTAL':<10} {totals['calories']:>5.0f} {totals['protein_g']:>6.1f} {totals['carbs_g']:>6.1f} "
          f"{totals['fat_g']:>6.1f}  (fiber {totals['fiber_g']:.1f} g, sugar {totals['sugar_g']:.1f} g)")

    burned = 0.0
    if ex_rows:
        print()
        print(f"{'#':>2} {'exercise':<10} {'kcal':>5} {'min':>6}  activity")
        for i, r in enumerate(ex_rows, 1):
            burned += float(r["kcal"] or 0)
            print(f"{i:>2} {'':<10} {r['kcal']:>5} {r['minutes'] or '-':>6}  {r['activity']}")
        print(f"   {'BURNED':<10} {burned:>5.0f}")
    print()
    print(f"   {'EATEN':<10} {totals['calories']:>5.0f}")
    print(f"   {'BURNED':<10} {burned:>5.0f}")
    print(f"   {'NET':<10} {totals['calories'] - burned:>5.0f}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("search")
    s.add_argument("query")
    s.add_argument("--source", choices=["all", *SOURCE_FILTERS], default="all")
    s.add_argument("--country", help="substring of the OFF countries field, e.g. 'United States'")
    s.add_argument("--limit", type=int, default=15)
    s.set_defaults(fn=cmd_search)

    s = sub.add_parser("show")
    s.add_argument("id")
    s.set_defaults(fn=cmd_show)

    s = sub.add_parser("barcode")
    s.add_argument("code")
    s.set_defaults(fn=cmd_barcode)

    s = sub.add_parser("log")
    s.add_argument("--date", default=dt.date.today().isoformat())
    s.add_argument("--meal", required=True)
    s.add_argument("--item", required=True, help="what was eaten, in the user's words")
    s.add_argument("--id", help="food id from search/show, e.g. fdc:171287 or off:3017620422003")
    s.add_argument("--grams", type=float)
    for n in ("kcal", "protein", "carbs", "fat", "fiber", "sugar"):
        s.add_argument(f"--{n}", type=float, help="manual estimate (when no --id)")
    s.add_argument("--notes")
    s.set_defaults(fn=cmd_log)

    s = sub.add_parser("exercise")
    s.add_argument("--date", default=dt.date.today().isoformat())
    s.add_argument("--activity", required=True, help="what the user did, in the user's words")
    s.add_argument("--kcal", type=float, required=True, help="calories burned, as the user gave them")
    s.add_argument("--minutes", type=float)
    s.add_argument("--notes")
    s.set_defaults(fn=cmd_exercise)

    s = sub.add_parser("day")
    s.add_argument("date", nargs="?")
    s.set_defaults(fn=cmd_day)

    a = p.parse_args()
    a.fn(a)


if __name__ == "__main__":
    main()
