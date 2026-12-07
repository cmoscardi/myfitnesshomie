import type { Energy } from '../lib/energy'
import { kcal } from '../lib/format'

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800">
      <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</div>
      <div className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-xs text-zinc-500 dark:text-zinc-400">{sub}</div>}
    </div>
  )
}

export function StatGrid({ energy, factor }: { energy: Energy; factor: number }) {
  const { eaten, exercise, bmr, movement, out } = energy
  return (
    <div className="grid grid-cols-2 gap-3">
      <Stat label="Eaten" value={kcal(eaten)} sub="kcal from food" />
      <Stat label="Exercise" value={kcal(exercise)} sub="kcal burned (net)" />
      <Stat
        label="BMR"
        value={bmr === null ? '–' : kcal(bmr)}
        sub={factor > 1 ? `+ ${kcal(movement)} movement` : 'kcal at rest'}
      />
      <Stat label="Total burned" value={kcal(out)} sub={factor > 1 ? 'BMR × 1.2 + exercise' : 'BMR + exercise'} />
    </div>
  )
}
