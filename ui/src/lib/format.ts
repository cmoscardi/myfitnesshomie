const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const oneDp = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export const kcal = (n: number) => whole.format(Math.round(n))

/** +212 / −148 / 0 (true minus sign). */
export const signedKcal = (n: number) => {
  const r = Math.round(n)
  if (r > 0) return `+${whole.format(r)}`
  if (r < 0) return `−${whole.format(-r)}`
  return '0'
}

export const g1 = (n: number | null) => (n === null ? '–' : `${oneDp.format(n)} g`)

export const todayIso = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, local time

const parseIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const longDate = (iso: string) =>
  parseIso(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export function relativeDay(iso: string, today: string): string | null {
  const days = Math.round((parseIso(today).getTime() - parseIso(iso).getTime()) / 86_400_000)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days === -1) return 'Tomorrow'
  return null
}
