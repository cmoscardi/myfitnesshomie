import type { Energy } from '../lib/energy'
import { kcal } from '../lib/format'
import { mealColor, mealLabel, type Meal } from '../lib/meals'
import { Card } from './Card'

interface Segment {
  label: string
  value: number
  color: string
}

function Bar({ label, total, scale, segments }: { label: string; total: number; scale: number; segments: Segment[] }) {
  const shown = segments.filter((s) => s.value > 0)
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-zinc-500 tabular-nums dark:text-zinc-400">{kcal(total)} kcal</span>
      </div>
      <div className="h-4 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="flex h-full" style={{ width: `${(total / scale) * 100}%` }}>
          {shown.map((s) => (
            <div
              key={s.label}
              className={`${s.color} h-full border-r-2 border-white last:border-r-0 dark:border-zinc-900`}
              style={{ width: `${(s.value / total) * 100}%` }}
              title={`${s.label}: ${kcal(s.value)} kcal`}
            />
          ))}
        </div>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
        {shown.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-full ${s.color}`} />
            {s.label} <span className="text-zinc-500 tabular-nums dark:text-zinc-400">{kcal(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function EnergyBars({ energy, meals }: { energy: Energy; meals: Meal[] }) {
  const scale = Math.max(energy.eaten, energy.out, 1)
  return (
    <Card title="In vs out">
      <div className="space-y-4">
        <Bar
          label="Eaten"
          total={energy.eaten}
          scale={scale}
          segments={meals.map((m) => ({ label: mealLabel(m.meal), value: m.kcal, color: mealColor(m.meal) }))}
        />
        <Bar
          label="Burned"
          total={energy.out}
          scale={scale}
          segments={[
            { label: 'BMR', value: energy.bmr ?? 0, color: 'bg-zinc-400 dark:bg-zinc-500' },
            { label: 'Movement', value: energy.movement, color: 'bg-zinc-300 dark:bg-zinc-600' },
            { label: 'Exercise', value: energy.exercise, color: 'bg-orange-500' },
          ]}
        />
      </div>
    </Card>
  )
}
