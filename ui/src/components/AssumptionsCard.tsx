import { Markdown } from './Markdown'

export function AssumptionsCard({ source }: { source: string }) {
  return (
    <details className="group rounded-2xl bg-white shadow-sm ring-1 ring-zinc-200/80 dark:bg-zinc-900 dark:ring-zinc-800">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 p-4">
        <h2 className="flex-1 text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
          Assumptions
        </h2>
        <span className="text-zinc-400 transition-transform group-open:rotate-90" aria-hidden>
          ›
        </span>
      </summary>
      <div className="px-4 pb-4">
        <Markdown source={source} />
      </div>
    </details>
  )
}
