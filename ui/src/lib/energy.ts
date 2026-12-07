import type { DayData } from '../types'
import { sumBy } from './meals'

export interface Energy {
  eaten: number
  /** Logged exercise, net of resting burn (as stored in exercise_<date>.csv). */
  exercise: number
  bmr: number | null
  /** Extra baseline burn from everyday movement: BMR × (factor − 1). */
  movement: number
  /** Total burn for the day: BMR × factor + exercise. */
  out: number
  /** eaten − out. Positive = surplus, negative = deficit. */
  balance: number
}

export function computeEnergy(day: DayData, factor: number): Energy {
  const eaten = sumBy(day.food, (r) => r.calories)
  const exercise = sumBy(day.exercise, (r) => r.kcal)
  const bmr = day.profile.bmr
  const movement = bmr === null ? 0 : bmr * (factor - 1)
  const out = (bmr ?? 0) + movement + exercise
  return { eaten, exercise, bmr, movement, out, balance: eaten - out }
}
