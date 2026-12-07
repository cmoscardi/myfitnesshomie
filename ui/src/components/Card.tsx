import type { ReactNode } from 'react'

export function Card({
  title,
  right,
  children,
  className = '',
}: {
  title?: string
  right?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800 ${className}`}
    >
      {title && (
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            {title}
          </h2>
          {right && <div className="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">{right}</div>}
        </div>
      )}
      {children}
    </section>
  )
}
