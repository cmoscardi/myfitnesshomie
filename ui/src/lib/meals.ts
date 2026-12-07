import type { FoodRow } from '../types'

export const MEAL_ORDER = ['breakfast', 'lunch', 'dinner', 'snack', 'drink']

const MEAL_COLORS: Record<string, string> = {
  breakfast: 'bg-amber-400',
  lunch: 'bg-sky-400',
  dinner: 'bg-violet-400',
  snack: 'bg-pink-400',
  drink: 'bg-teal-400',
}

export const mealColor = (meal: string) => MEAL_COLORS[meal] ?? 'bg-zinc-400'

export const mealLabel = (meal: string) => (meal ? meal[0].toUpperCase() + meal.slice(1) : 'Other')

export const sumBy = <T,>(rows: T[], pick: (r: T) => number | null) =>
  rows.reduce((acc, r) => acc + (pick(r) ?? 0), 0)

export interface Meal {
  meal: string
  rows: FoodRow[]
  kcal: number
}

/** Rows grouped by meal, in MEAL_ORDER first, then any other meal names in log order. */
export function groupByMeal(food: FoodRow[]): Meal[] {
  const byMeal = new Map<string, FoodRow[]>()
  for (const row of food) {
    const list = byMeal.get(row.meal) ?? []
    list.push(row)
    byMeal.set(row.meal, list)
  }
  const rank = (m: string) => {
    const i = MEAL_ORDER.indexOf(m)
    return i === -1 ? MEAL_ORDER.length : i
  }
  return [...byMeal.entries()]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([meal, rows]) => ({ meal, rows, kcal: sumBy(rows, (r) => r.calories) }))
}

export type MealEntry =
  | { kind: 'single'; row: FoodRow }
  | { kind: 'recipe'; name: string; rows: FoodRow[] }

/**
 * Recipe ingredients are logged as "recipe name: ingredient" (see recipes/*.md).
 * Collapse them into one entry per recipe; other rows stay as they are.
 */
export function groupRecipes(rows: FoodRow[]): MealEntry[] {
  const entries: MealEntry[] = []
  const recipes = new Map<string, Extract<MealEntry, { kind: 'recipe' }>>()
  for (const row of rows) {
    const m = row.item.match(/^([^:]{2,80}):\s+(.+)$/)
    if (!m) {
      entries.push({ kind: 'single', row })
      continue
    }
    const [, name, ingredient] = m
    let recipe = recipes.get(name)
    if (!recipe) {
      recipe = { kind: 'recipe', name, rows: [] }
      recipes.set(name, recipe)
      entries.push(recipe)
    }
    recipe.rows.push({ ...row, item: ingredient })
  }
  return entries
}
