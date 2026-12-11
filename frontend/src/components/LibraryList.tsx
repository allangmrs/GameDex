import { useEffect, useRef, useState } from 'react'
import type { LibraryEntry } from '../api/library.ts'

const statusPresentation = {
  NEVER_PLAYED: { label: 'Nunca jogado', className: 'status-nunca-jogado' },
  BACKLOG: { label: 'Backlog', className: 'status-backlog' },
  PLAYING: { label: 'Jogando', className: 'status-jogando' },
  COMPLETED: { label: 'Zerado', className: 'status-zerado' },
  COMPLETED_100_PERCENT: { label: '100%', className: 'status-100' },
} satisfies Record<LibraryEntry['status'], { label: string; className: string }>

type LibraryEntryTitleProps = {
  id: string
  title: string
}

function LibraryEntryTitle({ id, title }: LibraryEntryTitleProps) {
  const text = useRef<HTMLSpanElement>(null)
  const [overflows, setOverflows] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const element = text.current
    if (!element) return

    // O texto interno mantém a altura natural, inclusive depois da troca de fonte.
    const observer = new ResizeObserver(() => {
      const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight)
      setOverflows(element.getBoundingClientRect().height > 2 * lineHeight + 0.5)
    })

    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <h2 id={id} className={`library-entry-title${expanded ? ' expanded' : ''}`}>
        <span ref={text}>{title}</span>
      </h2>
      {overflows && (
        <button
          className="library-title-toggle"
          type="button"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded((previous) => !previous)}
        >
          {expanded ? 'Recolher título' : 'Ver título completo'}
        </button>
      )}
    </>
  )
}

export function LibraryList({ entries }: { entries: LibraryEntry[] }) {
  return (
    <ul className="library-list" role="list" aria-label="Jogos da biblioteca">
      {entries.map((entry) => {
        const status = statusPresentation[entry.status]

        return (
          <li key={entry.id} className="library-entry">
            <div className="library-entry-game">
              <LibraryEntryTitle id={`library-entry-title-${entry.id}`} title={entry.game.title} />
              <p className="library-platform">{entry.platform}</p>
            </div>
            <span className={`library-status ${status.className}`}>{status.label}</span>
          </li>
        )
      })}
    </ul>
  )
}
