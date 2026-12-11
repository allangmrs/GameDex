import { useEffect, useState } from 'react'
import type { CatalogGame } from '../api/catalog.ts'
import { getLibrary, libraryListSchema } from '../api/library.ts'
import type { LibraryEntry } from '../api/library.ts'
import { clearSession, readSession } from '../auth/session.ts'
import { CatalogSearch } from '../components/CatalogSearch.tsx'
import { LibraryList } from '../components/LibraryList.tsx'
import { navigate } from '../navigation.ts'

type LibraryState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; entries: LibraryEntry[] }

function expireSession() {
  clearSession()
  navigate('/login?sessao=expirada', true)
}

export function LibraryPage() {
  const [session] = useState(readSession)
  const [library, setLibrary] = useState<LibraryState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [selectedGame, setSelectedGame] = useState<CatalogGame | null>(null)

  useEffect(() => {
    if (!session) {
      navigate('/login', true)
      return
    }

    const controller = new AbortController()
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
          setLibrary(result.success
            ? { status: 'ready', entries: result.data }
            : { status: 'error' })
        }
      } catch {
        if (!controller.signal.aborted) setLibrary({ status: 'error' })
      }
    }

    void loadLibrary()
    return () => controller.abort()
  }, [session, attempt])

  function signOut() {
    clearSession()
    navigate('/login', true)
  }

  function retry() {
    setLibrary({ status: 'loading' })
    setAttempt((previous) => previous + 1)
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
      {library.status === 'ready' && (
        <CatalogSearch
          token={session.token}
          selectedGame={selectedGame}
          onSelect={setSelectedGame}
          onSessionExpired={expireSession}
        />
      )}
      <div className="library-content">
        {library.status === 'loading' && <p role="status">Carregando biblioteca…</p>}
        {library.status === 'error' && (
          <>
            <p className="notice error" role="alert">Não foi possível carregar a biblioteca.</p>
            <div className="actions">
              <button type="button" onClick={retry}>Tentar novamente</button>
            </div>
          </>
        )}
        {library.status === 'ready' && (library.entries.length > 0
          ? <LibraryList entries={library.entries} />
          : <p className="empty-library">Sua biblioteca ainda está vazia.</p>)}
      </div>
    </main>
  )
}
