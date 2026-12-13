import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteLibraryEntry, libraryStatusSchema, updateLibraryEntryStatus } from '../api/library.ts'
import type { LibraryEntry, LibraryStatus } from '../api/library.ts'
import { readApiError } from '../api/client.ts'
import { entryPlatformLabel } from '../library/platform.ts'
import { statusPresentation } from '../library/status.ts'
import { GameCover } from './GameCover.tsx'
import { IgdbAttribution } from './IgdbAttribution.tsx'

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

type LibraryEntryActions = {
  token: string
  onSessionExpired: () => void
  onStatusChanged: (id: number, status: LibraryStatus) => void
  onRemoved: (id: number) => void
  onMissing: (message: string) => void
}

type LibraryEntryCardProps = LibraryEntryActions & { entry: LibraryEntry; hidden: boolean }

type EntryAction = 'status' | 'remove'

function LibraryEntryCard({ entry, hidden, token, onSessionExpired, onStatusChanged, onRemoved, onMissing }: LibraryEntryCardProps) {
  const [action, setAction] = useState<EntryAction | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const request = useRef<AbortController | null>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const removeButton = useRef<HTMLButtonElement>(null)
  const cancelRemovalButton = useRef<HTMLButtonElement>(null)
  const statusSelect = useRef<HTMLSelectElement>(null)
  const currentStatus = statusPresentation[entry.status]
  const platform = entryPlatformLabel(entry)
  const titleId = `library-entry-title-${entry.id}`
  const platformId = `library-entry-platform-${entry.id}`
  const editorId = `library-status-editor-${entry.id}`
  const confirmationId = `library-removal-${entry.id}`
  const description = `${titleId} ${platformId}`

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (action === 'status') statusSelect.current?.focus()
    if (action === 'remove') cancelRemovalButton.current?.focus()
  }, [action])

  function closeAction() {
    setAction(null)
    setError('')
    const trigger = action === 'remove' ? removeButton : editButton
    trigger.current?.focus()
  }

  function toggleAction(next: EntryAction) {
    if (request.current) return
    if (action === next) {
      closeAction()
      return
    }
    setError('')
    setAction(next)
  }

  async function mutateEntry(
    send: (signal: AbortSignal) => Promise<Response>,
    onSuccess: () => void,
    fallback: string,
    onNotFound?: (message: string) => void,
  ) {
    if (request.current) return

    const controller = new AbortController()
    const { signal } = controller
    request.current = controller
    setSending(true)
    setError('')

    try {
      const response = await send(signal)
      if (signal.aborted) return

      if (response.status === 401) {
        onSessionExpired()
        return
      }
      if (response.status === 204) {
        onSuccess()
        return
      }

      const { message } = await readApiError(response, fallback)
      if (signal.aborted) return
      if (response.status === 404 && onNotFound) {
        onNotFound(message)
        return
      }
      setError(message)
    } catch {
      if (!signal.aborted) setError(fallback)
    } finally {
      request.current = null
      if (!signal.aborted) setSending(false)
    }
  }

  function saveStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return

    const result = libraryStatusSchema.safeParse(new FormData(event.currentTarget).get('status'))
    if (!result.success) {
      setError('Selecione um status válido.')
      return
    }
    const status = result.data
    if (status === entry.status) {
      closeAction()
      return
    }

    return mutateEntry(
      (signal) => updateLibraryEntryStatus(entry.id, status, token, signal),
      () => {
        closeAction()
        onStatusChanged(entry.id, status)
      },
      'Não foi possível alterar o status. Tente novamente.',
    )
  }

  function confirmRemoval() {
    return mutateEntry(
      (signal) => deleteLibraryEntry(entry.id, token, signal),
      () => onRemoved(entry.id),
      'Não foi possível remover a entrada. Tente novamente.',
      (message) => {
        closeAction()
        onMissing(message)
      },
    )
  }

  return (
    <li className="library-entry" hidden={hidden}>
      <div className="library-entry-game">
        <GameCover url={entry.game.coverUrl} />
        <div className="library-entry-details">
          <LibraryEntryTitle id={titleId} title={entry.game.title} />
          <p id={platformId} className="library-platform">{platform}</p>
        </div>
      </div>
      <div className="library-entry-actions">
        <span className={`library-status ${currentStatus.className}`} aria-live="polite">{currentStatus.label}</span>
        <button
          ref={editButton} type="button" className="secondary" aria-expanded={action === 'status'}
          aria-controls={action === 'status' ? editorId : undefined} aria-disabled={sending || undefined}
          aria-describedby={description} onClick={() => toggleAction('status')}
        >
          Alterar status
        </button>
        <button
          ref={removeButton} type="button" className="secondary" aria-expanded={action === 'remove'}
          aria-controls={action === 'remove' ? confirmationId : undefined} aria-disabled={sending || undefined}
          aria-describedby={description} onClick={() => toggleAction('remove')}
        >
          Remover
        </button>
      </div>
      {action === 'status' && (
        <form id={editorId} className="library-entry-editor" onSubmit={saveStatus}>
          <div className="field">
            <label htmlFor={`library-status-${entry.id}`}>Novo status</label>
            <select ref={statusSelect} id={`library-status-${entry.id}`} name="status" defaultValue={entry.status} disabled={sending}>
              {libraryStatusSchema.options.map((status) => (
                <option key={status} value={status}>{statusPresentation[status].label}</option>
              ))}
            </select>
          </div>
          <div className="library-entry-buttons">
            <button type="submit" disabled={sending}>{sending ? 'Salvando…' : 'Salvar status'}</button>
            <button type="button" className="secondary" onClick={closeAction} disabled={sending}>Cancelar</button>
          </div>
        </form>
      )}
      {action === 'remove' && (
        <div id={confirmationId} className="library-entry-confirmation" role="group" aria-labelledby={`${confirmationId}-prompt`}>
          <p id={`${confirmationId}-prompt`}>
            Remover <strong>{entry.game.title}</strong> da sua biblioteca em <strong>{platform}</strong>?
          </p>
          <div className="library-entry-buttons">
            <button ref={cancelRemovalButton} type="button" className="secondary" onClick={closeAction} disabled={sending}>
              Cancelar
            </button>
            <button type="button" className="danger" onClick={confirmRemoval} disabled={sending}>
              {sending ? 'Removendo…' : 'Confirmar remoção'}
            </button>
          </div>
        </div>
      )}
      {error && <p className="notice error library-entry-error" role="alert">{error}</p>}
    </li>
  )
}

export function LibraryList({ entries, visibleIds, ...actions }: LibraryEntryActions & {
  entries: LibraryEntry[]
  visibleIds: Set<number>
}) {
  return (
    <>
      <ul className="library-list" role="list" aria-labelledby="library-entries-title" hidden={visibleIds.size === 0}>
        {entries.map((entry) => <LibraryEntryCard key={entry.id} entry={entry} hidden={!visibleIds.has(entry.id)} {...actions} />)}
      </ul>
      {entries.some(({ id, game }) => visibleIds.has(id) && game.coverUrl) && <IgdbAttribution />}
    </>
  )
}
