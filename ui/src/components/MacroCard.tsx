import { g1 } from '../lib/format'
import { sumBy } from '../lib/meals'
import type { FoodRow, Profile } from '../types'
import { Card } from './Card'

export function MacroCard({ food, profile }: { food: FoodRow[]; profile: Profile }) {
  const protein = sumBy(food, (r) => r.protein)
  const carbs = sumBy(food, (r) => r.carbs)
  const fat = sumBy(food, (r) => r.fat)
  const fiber = sumBy(food, (r) => r.fiber)
  const sugar = sumBy(food, (r) => r.sugar)

  const macros = [
    { label: 'Protein', grams: protein, kcal: protein * 4, color: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
    { label: 'Carbs', grams: carbs, kcal: carbs * 4, color: 'bg-sky-500', text: 'text-sky-600 dark:text-sky-400' },
    { label: 'Fat', grams: fat, kcal: fat * 9, color: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  ]
  const macroKcal = macros.reduce((a, m) => a + m.kcal, 0) || 1
  const perKg = profile.weightKg ? protein / profile.weightKg : null

  return (
    <Card title="Macros">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        {macros.map((m) => (
          <div key={m.label} className={m.color} style={{ width: `${(m.kcal / macroKcal) * 100}%` }} />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {macros.map((m) => (
          <div key={m.label}>
            <div className={`text-xs font-medium ${m.text}`}>{m.label}</div>
            <div className="text-lg font-semibold tabular-nums">{Math.round(m.grams)} g</div>
            <div className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {Math.round((m.kcal / macroKcal) * 100)}% of kcal
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-100 pt-3 text-sm text-zinc-600 tabular-nums dark:border-zinc-800 dark:text-zinc-300">
        <span>Fiber {g1(fiber)}</span>
        <span>Sugar {g1(sugar)}</span>
        {perKg !== null && <span>Protein {perKg.toFixed(1)} g/kg</span>}
      </div>
    </Card>
  )
}
