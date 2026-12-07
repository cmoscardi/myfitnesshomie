import { longDate, relativeDay } from '../lib/format'

function Arrow({ dir, onClick, disabled }: { dir: 'prev' | 'next'; onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'prev' ? 'Previous day' : 'Next day'}
      className="grid size-11 shrink-0 place-items-center rounded-full text-2xl text-zinc-700 active:bg-zinc-200 disabled:opacity-25 dark:text-zinc-200 dark:active:bg-zinc-800"
    >
      {dir === 'prev' ? '‹' : '›'}
    </button>
  )
}

/** days: newest first. Prev = older day, next = newer day. */
export function DateNav({
  date,
  days,
  today,
  onChange,
}: {
  date: string
  days: string[]
  today: string
  onChange: (date: string) => void
}) {
  const i = days.indexOf(date)
  const older = days[i + 1]
  const newer = i > 0 ? days[i - 1] : undefined
  const rel = relativeDay(date, today)

  return (
    <header className="sticky top-0 z-10 border-b border-zinc-200/80 bg-zinc-100/85 pt-[env(safe-area-inset-top)] backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/85">
      <div className="mx-auto flex max-w-5xl items-center gap-1 px-2 py-1.5">
        <Arrow dir="prev" onClick={() => older && onChange(older)} disabled={!older} />
        <label className="relative flex min-h-11 flex-1 cursor-pointer flex-col items-center justify-center rounded-xl active:bg-zinc-200 dark:active:bg-zinc-800">
          <span className="text-base leading-tight font-semibold">{longDate(date)}</span>
          <span className="text-xs leading-tight text-zinc-500 dark:text-zinc-400">
            {rel ?? 'Select a day'} ▾
          </span>
          {/* Invisible native select on top: gives the phone's own picker. */}
          <select
            value={date}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Select a day"
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {days.map((d) => (
              <option key={d} value={d}>
                {longDate(d)}
                {relativeDay(d, today) ? ` (${relativeDay(d, today)})` : ''}
              </option>
            ))}
          </select>
        </label>
        <Arrow dir="next" onClick={() => newer && onChange(newer)} disabled={!newer} />
      </div>
    </header>
  )
}
