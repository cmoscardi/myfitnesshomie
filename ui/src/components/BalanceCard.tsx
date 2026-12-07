import type { Energy } from '../lib/energy'
import { kcal, signedKcal } from '../lib/format'
import { ACTIVITY_FACTORS } from '../lib/hooks'

const FACTOR_LABEL: Record<number, string> = { 1: 'BMR only', 1.2: 'BMR × 1.2' }

export function BalanceCard({
  energy,
  factor,
  onFactor,
}: {
  energy: Energy
  factor: number
  onFactor: (f: number) => void
}) {
  const { balance, eaten, out, bmr } = energy
  const r = Math.round(balance)
  const kind = r > 0 ? 'surplus' : r < 0 ? 'deficit' : 'balanced'
  const color =
    r > 0 ? 'text-amber-600 dark:text-amber-400' : r < 0 ? 'text-emerald-600 dark:text-emerald-400' : ''

  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800">
      <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
        Energy balance
      </h2>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`text-5xl font-bold tracking-tight tabular-nums ${color}`}>{signedKcal(balance)}</span>
        <span className="text-lg font-medium text-zinc-600 dark:text-zinc-300">kcal {kind}</span>
      </div>
      <p className="mt-2 text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
        {kcal(eaten)} eaten − {kcal(out)} burned
      </p>

      {bmr === null && (
        <p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          No BMR in profile.md. Burned shows exercise only.
        </p>
      )}

      <div className="mt-4" role="radiogroup" aria-label="Baseline burn">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
          {ACTIVITY_FACTORS.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={factor === f}
              onClick={() => onFactor(f)}
              className={`min-h-10 rounded-lg text-sm font-medium transition ${
                factor === f
                  ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-600 dark:text-white'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {FACTOR_LABEL[f]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {factor === 1
            ? 'Baseline = BMR only. This counts no movement outside logged exercise.'
            : 'Baseline = BMR × 1.2. This adds everyday walking, standing, and digestion.'}
        </p>
      </div>
    </section>
  )
}
