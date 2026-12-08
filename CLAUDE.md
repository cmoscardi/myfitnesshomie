# myfitnesshomie — food log

Personal calorie and macro tracker. The UI is this chat: the user describes what they ate,
you look each item up in the local food database and append rows to that day's CSV.

Everything runs offline against downloaded datasets. **Do not call the USDA FoodData Central
or Open Food Facts web APIs.** If the local database has no good match, log an estimate (below).

## Layout

```
CLAUDE.md
Makefile                  `make install` (profile + data + ui deps), `make runUI` (viewer)
by_day/YYYY-MM-DD.csv     one file per day — the log itself
by_day/exercise_YYYY-MM-DD.csv     exercise for that day (calories burned, as the user gives them)
profile.md                body weight and BMR (used for exercise conversions); if missing, ask the user and create it
by_day/assumptions_YYYY-MM-DD.md   REQUIRED companion: every assumption made for that day's log
recipes/<name>.md         saved user recipes: ingredients -> food_id + grams (log one row per ingredient, scaled)
scripts/food.py           search / show / barcode / log / exercise / day  (python stdlib only)
scripts/fetch_data.sh     download datasets + build the db (pinned versions, sha256-checked)
scripts/setup_profile.sh  asks body weight, writes profile.md (BMR estimate = 24 kcal/kg/day)
scripts/build_db.py       builds data/foods.db from the archives in data/raw
data/raw/                 downloaded archives (USDA zips, Open Food Facts csv.gz)
data/foods.db             SQLite lookup db (generated; rebuild with scripts/fetch_data.sh)
ui/                       read-only viewer (vite+react+tailwind TS): `cd ui && npm run dev` -> http://localhost:5180
                          reads by_day/ and profile.md live via ui/server/foodLogPlugin.ts; never writes
```

If `data/foods.db` is missing, run `scripts/fetch_data.sh` (downloads ~2 GB, build takes a while).

Always run python as `python3 -I scripts/food.py ...` from the repo root.

## Data sources in foods.db

All nutrient values are **per 100 g** (per 100 ml for some drinks).

| source            | what it is                                                        | use for |
|-------------------|-------------------------------------------------------------------|---------|
| `usda_foundation` | USDA lab-analyzed whole foods (small set, highest quality)       | plain whole foods |
| `usda_sr_legacy`  | USDA Standard Reference — ~7.8k generic foods, raw and cooked     | generic ingredients |
| `usda_survey`     | USDA FNDDS — foods "as eaten", incl. mixed dishes (burrito, lasagna, pad thai) | meals and prepared dishes |
| `usda_branded`    | USDA branded products (US label data)                             | named US brands |
| `off`             | Open Food Facts — crowd-sourced, global, by barcode               | named brands, barcodes, non-US products |

Search filters: `--source generic` (foundation + sr_legacy + survey), `usda`, `branded`
(usda_branded + off), `off`, `all` (default). `--country "United States"` narrows OFF results.

### USDA is canonical

The USDA datasets are the source of truth. Open Food Facts is a fallback only.

- Always search USDA first (`--source generic` or `--source usda`). Use an `off` entry only
  when USDA has no acceptable match: a non-US product, a barcode USDA does not have, or a
  product variant missing from `usda_branded`.
- If USDA and OFF both have the product and their numbers disagree, use the USDA entry.
- Precedence inside USDA for a single food: `usda_foundation` > `usda_sr_legacy` > `usda_survey`.
  For a named US product use `usda_branded`. For a mixed dish ("chicken burrito") use `usda_survey`.
- When you do log an `off` entry, compare it with the closest USDA food. Write in the
  assumptions file why USDA was not used and how the OFF values were checked.

## Workflow when the user describes food

1. **Pick the date.** Default to today. Resolve "yesterday", "last night", weekday names, etc.
   Late-night snacks belong to the day the user says, or to the day they were awake for.
2. **Split into items.** One CSV row per distinct food. A homemade dish may be one row
   (if a `usda_survey` dish fits) or several rows for its ingredients — pick whichever is
   more accurate for what the user said.
3. **Find each food.**
   - Brand named → `search "<brand> <product>" --source usda` first. Only if that has no
     acceptable match, `search ... --source off`. Barcode given → `barcode <code>` (USDA rows
     are listed first; pick a USDA row when there is one).
   - Generic food → `search "<food>" --source generic`. Match the state: raw vs cooked,
     skin on/off, drained, etc. Do not use `off` for generic foods.
   - Restaurant / mixed dish → try the restaurant name in `--source usda`, then a
     `usda_survey` dish, then `--source off`, then an estimate.
   - Try 2–3 phrasings if the first search is weak. Look at several results, not just the top one.
4. **Work out grams.** Use, in order: the weight the user gave; a USDA portion from
   `show <id>` ("1 large = 50 g", "1 cup = 240 g"); the product serving size from `show`;
   a sensible standard portion. Put a short version of any assumption in the CSV `notes`
   (e.g. "assumed 1 cup cooked") and the full detail in the assumptions file (step 7).
5. **Sanity-check** before logging: kcal/100 g plausible for that food, and
   4·P + 4·C + 9·F roughly equals kcal. Open Food Facts is crowd-sourced — if an entry looks
   off or has missing macros, choose another entry. Always cross-check OFF values against USDA.
6. **Log each item** with the script (it does the per-100 g → grams math; never hand-compute):
   ```
   python3 -I scripts/food.py log --date 2026-12-05 --meal breakfast \
       --item "2 large eggs, scrambled" --id fdc:171287 --grams 100 --notes "2 x 50 g"
   ```
   No usable match → log an estimate, and say so to the user:
   ```
   python3 -I scripts/food.py log --date 2026-12-05 --meal dinner --item "chipotle chicken bowl" \
       --kcal 950 --protein 50 --carbs 90 --fat 40 --notes "estimate: no db match"
   ```
7. **Record assumptions** in `by_day/assumptions_<date>.md` (mandatory — see below).
8. **Show the day** with `python3 -I scripts/food.py day 2026-12-05` and give the user the
   day summary table (below), plus a short list of the matches and assumptions you made, so they can correct you.

### Day summary table (report after every log)

Every time you log food or exercise (including corrections), end the reply with this table for that day,
filled from `food.py day` and `profile.md`:

```markdown
**Today so far (2026-12-08)**

| | Value |
|---|---|
| Eaten | 1,802 kcal |
| Protein | 81.9 g (1.09 g/kg) |
| Carbs | 310.9 g |
| Fat | 27.1 g |
| Burned (BMR 1,800 + bike 900) | 2,700 kcal |
| **Deficit** | **about 900 kcal** |
```

- Heading: "Today so far (<date>)" for today; "<date>" (no "so far") for a past day.
- Eaten / Protein / Carbs / Fat: the `TOTAL` row of `food.py day`.
- Protein g/kg: protein ÷ body weight from `profile.md`, 2 decimals.
- Burned = BMR from `profile.md` + each logged exercise kcal; name each activity in the label
  (e.g. "BMR 1,800 + bike 900"). No exercise logged → "Burned (BMR 1,800)".
- Deficit = Burned − Eaten, rounded to the nearest 10 and written "about N kcal".
  If Eaten > Burned, label the row **Surplus** instead.

Ask a question only when the answer would change the calories a lot (e.g. "pasta" with no
amount, or "a salad" with unknown dressing). Otherwise assume, log, and state the assumption.

### Meals

Use one of: `breakfast`, `lunch`, `dinner`, `snack`, `drink`. Infer from what the user says.

### Assumptions file (mandatory)

Every time you log to `by_day/<date>.csv`, you must also append to
`by_day/assumptions_<date>.md` (create it if missing). Never log a row without its entry here.
List every judgment call made in the conversion, for example:

- which database entry was chosen and why (and close alternatives rejected)
- quantities or weights not stated by the user (portion size, "1 cup cooked", "medium apple = 182 g")
- raw vs cooked, skin on/off, cooking fat or oil added, dressing or sauce amounts
- brand guessed when not named; restaurant items estimated without a db match
- date or meal inferred from vague wording ("last night")
- OFF entries that looked suspect and how they were cross-checked

Format — one section per logging session, one bullet per item, matching the CSV `item` text:

```markdown
# Assumptions — 2026-12-05

## Logged 08:40 — breakfast
- **2 large eggs, scrambled** → `fdc:171287` Egg, whole, raw, fresh. 2 × 50 g = 100 g (USDA "1 large").
  Used raw-egg values; cooking butter not mentioned, not added.
- **coffee with milk** → `fdc:...` Milk, 2%. Assumed 60 ml (≈ 62 g) of milk; user did not say amount or fat %.
```

If an item needed no assumption (user gave exact weight and the match is exact), still list it
with "no assumptions". When a correction changes a row, add a bullet saying what changed and why
— do not delete the earlier bullets.

### Corrections

To change or remove an entry, edit `by_day/<date>.csv` directly: delete the wrong row, then
`log` the corrected item. Do not hand-edit the numbers in a row that has a `food_id` from the db.
Record the correction in the assumptions file.

## Exercise

The user gives the calories burned for each activity explicitly (from a watch or app).
Do not estimate exercise calories (no MET tables). If the user gives no calorie number, ask for it.

```
python3 -I scripts/food.py exercise --date 2026-12-05 --activity "45 min run" --kcal 520 --minutes 45 \
    --notes "Apple Watch active kcal"
```

- One row per activity in `by_day/exercise_<date>.csv`: `activity,minutes,kcal,notes`.
  `activity` is in the user's words; `kcal` is calories burned as a positive whole number.
- Log the number exactly as given. If the user says which kind it is (e.g. "active" vs "total"
  calories), put that in `notes`.
- Store `kcal` as active calories: burn above resting. If the user gives a total/gross number,
  subtract resting burn = BMR / 24 × hours, with BMR from `profile.md`.
- Cycling power-meter **kJ** (mechanical work): use 1 kJ ≈ 1 kcal gross (human efficiency ≈ 24 %
  cancels the 4.184 kJ/kcal factor), then subtract resting burn for the ride duration.
  Example: 2100 kJ, 3.5 h, BMR 1800 → 2100 − 1800/24 × 3.5 = 1838 kcal. Put the math in `notes`.
- Add a bullet under an `## Exercise` heading in `by_day/assumptions_<date>.md`
  (date inferred, minutes not given, etc.; "kcal given by user, no assumptions" if none).
- `food.py day` shows food and exercise. Report the day summary table (see "Day summary table") to the user.
- Corrections: edit the exercise CSV directly, as for food.

## CSV format (`by_day/YYYY-MM-DD.csv`)

```
meal,item,food_id,food_name,grams,calories,protein_g,carbs_g,fat_g,fiber_g,sugar_g,notes
```

- `item` — what the user said, in their words
- `food_id` — `fdc:<id>`, `off:<barcode>`, or `estimate`
- `food_name` — the matched database entry (with brand)
- `calories` whole kcal; macros in grams, 1 decimal; blank = unknown
- No totals row; `food.py day` computes totals.

## Other commands

```
python3 -I scripts/food.py search "greek yogurt plain nonfat" --source generic --limit 10
python3 -I scripts/food.py show fdc:171287          # per-100 g values + household portions
python3 -I scripts/food.py barcode 0894700010045
python3 -I scripts/food.py day                       # today
```

For questions across days (weekly averages, protein trends), read the CSVs in `by_day/`
with a short python stdlib script.
