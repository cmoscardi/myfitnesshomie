import { g1, kcal } from '../lib/format'
import { groupRecipes, mealColor, mealLabel, sumBy, type Meal } from '../lib/meals'
import type { FoodRow } from '../types'
import { Card } from './Card'

const Chevron = () => (
  <span className="mt-0.5 shrink-0 text-zinc-400 transition-transform group-open:rotate-90" aria-hidden>
    ›
  </span>
)

function Badge({ children }: { children: string }) {
  return (
    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-amber-800 uppercase dark:bg-amber-900 dark:text-amber-200">
      {children}
    </span>
  )
}

function FoodDetails({ row }: { row: FoodRow }) {
  return (
    <div className="space-y-2 pb-3 pl-5 text-sm">
      <div className="grid grid-cols-5 gap-1 text-center text-xs tabular-nums">
        {(
          [
            ['P', row.protein],
            ['C', row.carbs],
            ['F', row.fat],
            ['Fiber', row.fiber],
            ['Sugar', row.sugar],
          ] as const
        ).map(([label, v]) => (
          <div key={label} className="rounded-lg bg-zinc-100 px-1 py-1.5 dark:bg-zinc-800">
            <div className="text-zinc-500 dark:text-zinc-400">{label}</div>
            <div className="font-medium">{g1(v)}</div>
          </div>
        ))}
      </div>
      <p className="text-zinc-600 dark:text-zinc-300">
        <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{row.foodId}</span>
        {row.foodName && <> · {row.foodName}</>}
      </p>
      {row.notes && <p className="text-zinc-500 italic dark:text-zinc-400">{row.notes}</p>}
    </div>
  )
}

function FoodItem({ row }: { row: FoodRow }) {
  const estimate = row.foodId === 'estimate'
  return (
    <details className="group border-t border-zinc-100 first:border-t-0 dark:border-zinc-800">
      <summary className="flex min-h-12 cursor-pointer list-none items-start gap-2 py-2.5">
        <Chevron />
        <div className="min-w-0 flex-1">
          <p className="leading-snug">
            {row.item}
            {estimate && <Badge>estimate</Badge>}
          </p>
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
            {row.grams !== null && <>{row.grams} g · </>}
            {row.foodName || row.foodId}
          </p>
        </div>
        <span className="shrink-0 font-semibold tabular-nums">{row.calories === null ? '–' : kcal(row.calories)}</span>
      </summary>
      <FoodDetails row={row} />
    </details>
  )
}

function RecipeItem({ name, rows }: { name: string; rows: FoodRow[] }) {
  const total = sumBy(rows, (r) => r.calories)
  return (
    <details className="group/recipe border-t border-zinc-100 first:border-t-0 dark:border-zinc-800">
      <summary className="flex min-h-12 cursor-pointer list-none items-start gap-2 py-2.5">
        <span
          className="mt-0.5 shrink-0 text-zinc-400 transition-transform group-open/recipe:rotate-90"
          aria-hidden
        >
          ›
        </span>
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-medium">{name}</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Recipe · {rows.length} ingredient{rows.length === 1 ? '' : 's'}
          </p>
        </div>
        <span className="shrink-0 font-semibold tabular-nums">{kcal(total)}</span>
      </summary>
      <div className="mb-2 ml-5 rounded-xl bg-zinc-50 px-3 dark:bg-zinc-800/50">
        {rows.map((r, i) => (
          <FoodItem key={i} row={r} />
        ))}
      </div>
    </details>
  )
}

export function MealsCard({ meals }: { meals: Meal[] }) {
  return (
    <Card title="Food">
      <div className="space-y-5">
        {meals.map((m) => (
          <div key={m.meal}>
            <div className="mb-1 flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${mealColor(m.meal)}`} />
              <h3 className="flex-1 font-semibold">{mealLabel(m.meal)}</h3>
              <span className="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">{kcal(m.kcal)} kcal</span>
            </div>
            <div>
              {groupRecipes(m.rows).map((e, i) =>
                e.kind === 'recipe' ? <RecipeItem key={i} name={e.name} rows={e.rows} /> : <FoodItem key={i} row={e.row} />,
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}
