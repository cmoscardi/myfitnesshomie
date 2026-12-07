import { kcal } from '../lib/format'
import { sumBy } from '../lib/meals'
import type { ExerciseRow } from '../types'
import { Card } from './Card'

export function ExerciseCard({ rows }: { rows: ExerciseRow[] }) {
  return (
    <Card title="Exercise" right={rows.length ? `${kcal(sumBy(rows, (r) => r.kcal))} kcal` : undefined}>
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">No exercise logged.</p>
      ) : (
        <ul>
          {rows.map((r, i) => (
            <li key={i} className="border-t border-zinc-100 py-2.5 first:border-t-0 dark:border-zinc-800">
              <div className="flex items-start gap-2">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-orange-500" />
                <div className="min-w-0 flex-1">
                  <p className="leading-snug">{r.activity}</p>
                  {r.minutes !== null && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{r.minutes} min</p>
                  )}
                </div>
                <span className="shrink-0 font-semibold tabular-nums">{r.kcal === null ? '–' : kcal(r.kcal)}</span>
              </div>
              {r.notes && <p className="mt-1 pl-4.5 text-sm text-zinc-500 italic dark:text-zinc-400">{r.notes}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
