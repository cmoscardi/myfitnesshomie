import { useMemo } from 'react'
import { AssumptionsCard } from './components/AssumptionsCard'
import { BalanceCard } from './components/BalanceCard'
import { Card } from './components/Card'
import { DateNav } from './components/DateNav'
import { EnergyBars } from './components/EnergyBars'
import { ExerciseCard } from './components/ExerciseCard'
import { MacroCard } from './components/MacroCard'
import { MealsCard } from './components/MealsCard'
import { StatGrid } from './components/StatGrid'
import { computeEnergy } from './lib/energy'
import { todayIso } from './lib/format'
import { useActivityFactor, useFoodLog, useHashDate } from './lib/hooks'
import { groupByMeal } from './lib/meals'
import type { DayData } from './types'

function DayView({ day, factor, onFactor }: { day: DayData; factor: number; onFactor: (f: number) => void }) {
  const energy = computeEnergy(day, factor)
  const meals = groupByMeal(day.food)

  if (day.food.length === 0 && day.exercise.length === 0) {
    return (
      <Card>
        <p className="py-8 text-center text-zinc-500 dark:text-zinc-400">Nothing logged for this day.</p>
      </Card>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
      <div className="space-y-4">
        <BalanceCard energy={energy} factor={factor} onFactor={onFactor} />
        <StatGrid energy={energy} factor={factor} />
        <EnergyBars energy={energy} meals={meals} />
        <MacroCard food={day.food} profile={day.profile} />
      </div>
      <div className="space-y-4">
        {meals.length > 0 && <MealsCard meals={meals} />}
        <ExerciseCard rows={day.exercise} />
        {day.assumptions && <AssumptionsCard source={day.assumptions} />}
      </div>
    </div>
  )
}

export default function App() {
  const today = todayIso()
  const [date, setDate] = useHashDate(today)
  const [factor, setFactor] = useActivityFactor()
  const { days, day, error } = useFoodLog(date)
  const allDays = useMemo(() => [...new Set([today, date, ...days])].sort().reverse(), [today, date, days])

  return (
    <div className="min-h-dvh pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <DateNav date={date} days={allDays} today={today} onChange={setDate} />
      <main className="mx-auto max-w-5xl space-y-4 px-3 pt-3 sm:px-4 sm:pt-4">
        {error && (
          <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
            Could not load data: {error}
          </p>
        )}
        {day ? (
          <DayView day={day} factor={factor} onFactor={setFactor} />
        ) : (
          !error && <p className="py-16 text-center text-zinc-500">Loading…</p>
        )}
      </main>
    </div>
  )
}
