import { useCallback, useEffect, useState } from 'react'
import type { DayData } from '../types'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const CHANGE_EVENT = 'food-log:changed' // sent by server/foodLogPlugin.ts

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  return res.json() as Promise<T>
}

/** Loads the list of logged days and one day's data; reloads when the log files change. */
export function useFoodLog(date: string) {
  const [days, setDays] = useState<string[]>([])
  const [day, setDay] = useState<DayData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const reload = () => setVersion((v) => v + 1)
    const onVisible = () => document.visibilityState === 'visible' && reload()
    import.meta.hot?.on(CHANGE_EVENT, reload)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      import.meta.hot?.off(CHANGE_EVENT, reload)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    let live = true
    getJson<{ days: string[] }>('/api/days')
      .then((r) => live && setDays(r.days))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [version])

  useEffect(() => {
    let live = true
    getJson<DayData>(`/api/day/${date}`)
      .then((d) => {
        if (!live) return
        setDay(d)
        setError(null)
      })
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      live = false
    }
  }, [date, version])

  return { days, day: day?.date === date ? day : null, error }
}

const readHash = (fallback: string) => {
  const h = window.location.hash.slice(1)
  return DATE_RE.test(h) ? h : fallback
}

/** The selected date lives in the URL hash (#2026-12-05) so a reload keeps it. */
export function useHashDate(fallback: string) {
  const [date, setDate] = useState(() => readHash(fallback))
  useEffect(() => {
    const onHash = () => setDate(readHash(fallback))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [fallback])
  const select = useCallback((next: string) => {
    window.history.replaceState(null, '', `#${next}`)
    setDate(next)
  }, [])
  return [date, select] as const
}

export const ACTIVITY_FACTORS = [1, 1.2] as const
const FACTOR_KEY = 'myfitnesshomie.activityFactor'

/** Baseline multiplier on BMR: 1 = BMR only, 1.2 = BMR plus everyday movement. */
export function useActivityFactor() {
  const [factor, setFactor] = useState<number>(() => {
    const saved = Number(localStorage.getItem(FACTOR_KEY))
    return (ACTIVITY_FACTORS as readonly number[]).includes(saved) ? saved : 1
  })
  const select = useCallback((f: number) => {
    localStorage.setItem(FACTOR_KEY, String(f))
    setFactor(f)
  }, [])
  return [factor, select] as const
}
