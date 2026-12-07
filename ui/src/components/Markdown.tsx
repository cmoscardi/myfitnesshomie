import type { ReactNode } from 'react'

/** Minimal markdown for the assumptions files: #-headings, "- " bullets (with indented
 * continuation lines), paragraphs, **bold** and `code`. Renders React nodes, no raw HTML. */
type Block = { type: 'h'; level: number; text: string } | { type: 'ul'; items: string[] } | { type: 'p'; text: string }

function parse(md: string): Block[] {
  const blocks: Block[] = []
  let afterBlank = true
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trimEnd()
    const last = blocks[blocks.length - 1]
    if (!line.trim()) {
      afterBlank = true
      continue
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    const bullet = line.match(/^\s*[-*]\s+(.*)$/)
    if (heading) {
      blocks.push({ type: 'h', level: heading[1].length, text: heading[2] })
    } else if (bullet) {
      if (last?.type === 'ul') last.items.push(bullet[1])
      else blocks.push({ type: 'ul', items: [bullet[1]] })
    } else if (!afterBlank && last?.type === 'ul' && /^\s/.test(raw)) {
      last.items[last.items.length - 1] += ` ${line.trim()}`
    } else if (!afterBlank && last?.type === 'p') {
      last.text += ` ${line.trim()}`
    } else {
      blocks.push({ type: 'p', text: line.trim() })
    }
    afterBlank = false
  }
  return blocks
}

function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .filter(Boolean)
    .map((part, i) => {
      if (part.length > 4 && part.startsWith('**') && part.endsWith('**'))
        return <strong key={i} className="font-semibold text-zinc-900 dark:text-zinc-100">{part.slice(2, -2)}</strong>
      if (part.length > 2 && part.startsWith('`') && part.endsWith('`'))
        return (
          <code key={i} className="rounded bg-zinc-100 px-1 font-mono text-[0.85em] dark:bg-zinc-800">
            {part.slice(1, -1)}
          </code>
        )
      return part
    })
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
      {parse(source).map((b, i) => {
        if (b.type === 'h')
          return b.level === 1 ? null : (
            <h3 key={i} className="pt-2 font-semibold text-zinc-900 dark:text-zinc-100">
              {inline(b.text)}
            </h3>
          )
        if (b.type === 'ul')
          return (
            <ul key={i} className="list-disc space-y-2 pl-5 marker:text-zinc-400">
              {b.items.map((item, j) => (
                <li key={j}>{inline(item)}</li>
              ))}
            </ul>
          )
        return <p key={i}>{inline(b.text)}</p>
      })}
    </div>
  )
}
