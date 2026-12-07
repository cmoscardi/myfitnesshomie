/** One row of by_day/YYYY-MM-DD.csv. Numbers are null when the cell is blank. */
export interface FoodRow {
  meal: string
  item: string
  foodId: string
  foodName: string
  grams: number | null
  calories: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  fiber: number | null
  sugar: number | null
  notes: string
}

/** One row of by_day/exercise_YYYY-MM-DD.csv. kcal is net (active) calories. */
export interface ExerciseRow {
  activity: string
  minutes: number | null
  kcal: number | null
  notes: string
}

export interface Profile {
  bmr: number | null
  weightKg: number | null
}

export interface DayData {
  date: string
  food: FoodRow[]
  exercise: ExerciseRow[]
  assumptions: string | null
  profile: Profile
}
