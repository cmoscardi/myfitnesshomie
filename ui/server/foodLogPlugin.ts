import fs from 'node:fs/promises'
import path from 'node:path'
import type { Connect, Plugin } from 'vite'
import type { DayData, ExerciseRow, FoodRow, Profile } from '../src/types'

const DAY_FILE = /^(?:exercise_)?(\d{4}-\d{2}-\d{2})\.csv$/
const DAY_URL = /^\/api\/day\/(\d{4}-\d{2}-\d{2})$/
export const CHANGE_EVENT = 'food-log:changed'

/** RFC 4180 CSV -> objects keyed by the header row (handles quotes, "" escapes, CRLF). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') {
        quoted = false
      } else {
        field += c
      }
    } else if (c === '"') {
      quoted = true
    } else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else {
      field += c
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  const [header, ...body] = rows.filter((r) => !(r.length === 1 && r[0] === ''))
  if (!header) return []
  return body.map((r) => Object.fromEntries(header.map((h, j) => [h, r[j] ?? ''])))
}

const num = (s: string | undefined): number | null => {
  if (s === undefined || s.trim() === '') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

async function readText(file: string): Promise<string | null> {
  try {
    return await fs.readFile(file, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
}

/** Reads "BMR: 1800 kcal/day" and "Body weight: 75 kg" from profile.md. */
export function parseProfile(md: string | null): Profile {
  const bmr = md?.match(/BMR[^0-9\n]*([\d,]+(?:\.\d+)?)\s*kcal/i)
  const weight = md?.match(/weight[^0-9\n]*(\d+(?:\.\d+)?)\s*kg/i)
  return {
    bmr: bmr ? Number(bmr[1].replace(/,/g, '')) : null,
    weightKg: weight ? Number(weight[1]) : null,
  }
}

async function listDays(byDay: string): Promise<string[]> {
  let names: string[] = []
  try {
    names = await fs.readdir(byDay)
  } catch {
    return []
  }
  const days = new Set<string>()
  for (const name of names) {
    const m = name.match(DAY_FILE)
    if (m) days.add(m[1])
  }
  return [...days].sort().reverse()
}

async function loadDay(root: string, date: string): Promise<DayData> {
  const byDay = path.join(root, 'by_day')
  const [foodCsv, exerciseCsv, assumptions, profileMd] = await Promise.all([
    readText(path.join(byDay, `${date}.csv`)),
    readText(path.join(byDay, `exercise_${date}.csv`)),
    readText(path.join(byDay, `assumptions_${date}.md`)),
    readText(path.join(root, 'profile.md')),
  ])
  const food: FoodRow[] = parseCsv(foodCsv ?? '').map((r) => ({
    meal: r.meal ?? '',
    item: r.item ?? '',
    foodId: r.food_id ?? '',
    foodName: r.food_name ?? '',
    grams: num(r.grams),
    calories: num(r.calories),
    protein: num(r.protein_g),
    carbs: num(r.carbs_g),
    fat: num(r.fat_g),
    fiber: num(r.fiber_g),
    sugar: num(r.sugar_g),
    notes: r.notes ?? '',
  }))
  const exercise: ExerciseRow[] = parseCsv(exerciseCsv ?? '').map((r) => ({
    activity: r.activity ?? '',
    minutes: num(r.minutes),
    kcal: num(r.kcal),
    notes: r.notes ?? '',
  }))
  return { date, food, exercise, assumptions, profile: parseProfile(profileMd) }
}

/**
 * Serves the food log as JSON:
 *   GET /api/days        -> { days: ["2026-12-05", ...] }  (newest first)
 *   GET /api/day/:date   -> DayData
 * In dev it also watches by_day/ and profile.md and tells the page to reload its data.
 */
export function foodLogPlugin(root: string): Plugin {
  const byDay = path.join(root, 'by_day')
  const profileFile = path.join(root, 'profile.md')

  const api: Connect.NextHandleFunction = (req, res, next) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname
    if (!pathname.startsWith('/api/')) return next()
    const send = (status: number, body: unknown) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-store')
      res.end(JSON.stringify(body))
    }
    const dayMatch = pathname.match(DAY_URL)
    const work =
      pathname === '/api/days'
        ? listDays(byDay).then((days) => ({ days }))
        : dayMatch
          ? loadDay(root, dayMatch[1])
          : null
    if (!work) return send(404, { error: 'not found' })
    work.then(
      (body) => send(200, body),
      (e: unknown) => send(500, { error: String(e) }),
    )
  }

  return {
    name: 'food-log-data',
    configureServer(server) {
      server.middlewares.use(api)
      server.watcher.add([byDay, profileFile])
      let timer: ReturnType<typeof setTimeout> | undefined
      const onFile = (file: string) => {
        if (!file.startsWith(byDay + path.sep) && file !== profileFile) return
        // food.py rewrites the whole CSV; wait for the write to settle.
        clearTimeout(timer)
        timer = setTimeout(() => server.ws.send({ type: 'custom', event: CHANGE_EVENT }), 200)
      }
      server.watcher.on('add', onFile)
      server.watcher.on('change', onFile)
      server.watcher.on('unlink', onFile)
    },
    configurePreviewServer(server) {
      server.middlewares.use(api)
    },
  }
}
