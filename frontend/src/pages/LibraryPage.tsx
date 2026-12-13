import { useEffect, useRef, useState } from 'react'
import { getLibrary, libraryListSchema } from '../api/library.ts'
import type { LibraryEntry, LibraryStatus } from '../api/library.ts'
import { clearSession, readSession } from '../auth/session.ts'
import { LibraryAdd } from '../components/LibraryAdd.tsx'
import { LibraryList } from '../components/LibraryList.tsx'
import { navigate } from '../navigation.ts'

type LibraryState =
  | { status: 'loading' | 'error'; entries?: LibraryEntry[] }
  | { status: 'ready'; entries: LibraryEntry[] }

type RemovalFeedback = { kind: 'success' | 'error'; message: string }

const removalSuccessDuration = 5000

function expireSession() {
  clearSession()
  navigate('/login?sessao=expirada', true)
}

export function LibraryPage() {
  const [session] = useState(readSession)
  const [library, setLibrary] = useState<LibraryState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [removalFeedback, setRemovalFeedback] = useState<RemovalFeedback | null>(null)
  const activeLoad = useRef<AbortController | null>(null)
  const entriesHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (removalFeedback?.kind !== 'success') return

    const timer = window.setTimeout(() => {
      setRemovalFeedback((current) => current === removalFeedback ? null : current)
    }, removalSuccessDuration)

    return () => window.clearTimeout(timer)
  }, [removalFeedback])

  useEffect(() => {
    if (!session) {
      navigate('/login', true)
      return
    }

    const controller = new AbortController()
    activeLoad.current = controller
    const token = session.token

    async function loadLibrary() {
      try {
        const response = await getLibrary(token, controller.signal)

        if (controller.signal.aborted) return

        if (response.status === 401) {
          expireSession()
          return
        }

        const body: unknown = response.ok ? await response.json() : null
        const result = libraryListSchema.safeParse(body)
        if (!controller.signal.aborted) {
          setLibrary((current) => result.success
            ? { status: 'ready', entries: result.data }
            : { status: 'error', entries: current.entries })
        }
      } catch {
        if (!controller.signal.aborted) {
          setLibrary((current) => ({ status: 'error', entries: current.entries }))
        }
      } finally {
        if (activeLoad.current === controller) activeLoad.current = null
      }
    }

    void loadLibrary()
    return () => controller.abort()
  }, [session, attempt])

  function signOut() {
    clearSession()
    navigate('/login', true)
  }

  function refreshLibrary() {
    activeLoad.current?.abort()
    setLibrary((current) => ({ status: 'loading', entries: current.entries }))
    setAttempt((previous) => previous + 1)
  }

  function updateEntries(update: (entries: LibraryEntry[]) => LibraryEntry[]) {
    setLibrary((current) => {
      if (!current.entries) return current
      return { ...current, entries: update(current.entries) }
    })

    // Uma leitura em andamento pode ter começado antes da mutação.
    if (activeLoad.current) refreshLibrary()
  }

  function changeEntryStatus(id: number, status: LibraryStatus) {
    updateEntries((entries) => entries.map((entry) => entry.id === id ? { ...entry, status } : entry))
  }

  function removeEntry(id: number) {
    updateEntries((entries) => entries.filter((entry) => entry.id !== id))
    setRemovalFeedback({ kind: 'success', message: 'Entrada removida da biblioteca.' })
    entriesHeading.current?.focus()
  }

  function reconcileMissingEntry(message: string) {
    setRemovalFeedback({ kind: 'error', message })
    refreshLibrary()
    entriesHeading.current?.focus()
  }

  if (!session) {
    return <main className="panel library-panel"><p role="status">Verificando acesso…</p></main>
  }

  return (
    <main className="panel library-panel" aria-labelledby="library-title">
      <div className="library-heading">
        <h1 id="library-title">Minha biblioteca</h1>
        <button type="button" className="secondary" onClick={signOut}>Sair</button>
      </div>
      <p className="library-user">Olá, {session.user.username}.</p>
      {library.entries && (
        <LibraryAdd
          token={session.token}
          onAdded={refreshLibrary}
          onSessionExpired={expireSession}
        />
      )}
      <div className="library-content">
        {library.entries && <h2 id="library-entries-title" ref={entriesHeading} tabIndex={-1}>Jogos da biblioteca</h2>}
        {removalFeedback && (
          <p className={`notice ${removalFeedback.kind}`} role={removalFeedback.kind === 'error' ? 'alert' : 'status'}>
            {removalFeedback.message}
          </p>
        )}
        {library.status === 'loading' && (
          <p className="library-feedback" role="status">
            {library.entries ? 'Atualizando biblioteca…' : 'Carregando biblioteca…'}
          </p>
        )}
        {library.status === 'error' && (
          <>
            <p className="notice error" role="alert">
              {library.entries ? 'Não foi possível atualizar a biblioteca.' : 'Não foi possível carregar a biblioteca.'}
            </p>
            <div className="actions">
              <button type="button" onClick={refreshLibrary}>Tentar novamente</button>
            </div>
          </>
        )}
        {library.entries && library.entries.length > 0 && (
          <LibraryList
            entries={library.entries}
            token={session.token}
            onSessionExpired={expireSession}
            onStatusChanged={changeEntryStatus}
            onRemoved={removeEntry}
            onMissing={reconcileMissingEntry}
          />
        )}
        {library.status === 'ready' && library.entries.length === 0 && (
          <p className="empty-library">Sua biblioteca ainda está vazia.</p>
        )}
      </div>
    </main>
  )
}
