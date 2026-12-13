import { useEffect, useRef, useState } from 'react'
import { getLibrary, libraryListSchema, libraryStatusSchema } from '../api/library.ts'
import type { LibraryEntry, LibraryStatus } from '../api/library.ts'
import { clearSession, readSession } from '../auth/session.ts'
import { LibraryAdd } from '../components/LibraryAdd.tsx'
import { LibraryList } from '../components/LibraryList.tsx'
import { entryPlatformLabel } from '../library/platform.ts'
import { sortLibraryEntries } from '../library/sort.ts'
import type { LibrarySortCriterion, LibrarySortDirection } from '../library/sort.ts'
import { statusPresentation } from '../library/status.ts'
import { navigate } from '../navigation.ts'

type LibraryState =
  | { status: 'loading' | 'error'; entries?: LibraryEntry[] }
  | { status: 'ready'; entries: LibraryEntry[] }

type LibraryFeedback = { kind: 'added' | 'removed' | 'error'; message: string }

const successDuration = 5000
const directionLabels: Record<LibrarySortCriterion, Record<LibrarySortDirection, string>> = {
  addition: { asc: 'Mais antigos primeiro', desc: 'Mais recentes primeiro' },
  status: { asc: 'Crescente', desc: 'Decrescente' },
  title: { asc: 'A → Z', desc: 'Z → A' },
}

function expireSession() {
  clearSession()
  navigate('/login?sessao=expirada', true)
}

export function LibraryPage() {
  const [session] = useState(readSession)
  const [library, setLibrary] = useState<LibraryState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [feedback, setFeedback] = useState<LibraryFeedback | null>(null)
  const [activeView, setActiveView] = useState<'library' | 'add'>('library')
  const [hasOpenedAdd, setHasOpenedAdd] = useState(false)
  const [titleFilter, setTitleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [platformFilter, setPlatformFilter] = useState('')
  const [sortCriterion, setSortCriterion] = useState<LibrarySortCriterion>('addition')
  const [sortDirection, setSortDirection] = useState<LibrarySortDirection>('desc')
  const activeLoad = useRef<AbortController | null>(null)
  const entriesHeading = useRef<HTMLHeadingElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const titleTerm = titleFilter.trim().toLocaleLowerCase('pt-BR')
  const platformOptions = new Set(library.entries?.map(entryPlatformLabel))
  if (platformFilter) platformOptions.add(platformFilter)
  const entries = library.entries ?? []
  const sortedEntries = sortLibraryEntries(entries, sortCriterion, sortDirection)
  const visibleIds = new Set(entries.filter((entry) => (
    entry.game.title.toLocaleLowerCase('pt-BR').includes(titleTerm) &&
    (!statusFilter || entry.status === statusFilter) &&
    (!platformFilter || entryPlatformLabel(entry) === platformFilter)
  )).map(({ id }) => id))
  const hasFilters = Boolean(titleFilter || statusFilter || platformFilter)

  useEffect(() => {
    if (!feedback || feedback.kind === 'error') return
    if (feedback.kind === 'added') entriesHeading.current?.focus()

    const timer = window.setTimeout(() => {
      setFeedback((current) => current === feedback ? null : current)
    }, successDuration)

    return () => window.clearTimeout(timer)
  }, [feedback])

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

  function handleAdded() {
    setHasOpenedAdd(false)
    setActiveView('library')
    setFeedback({ kind: 'added', message: 'Jogo adicionado à biblioteca.' })
    refreshLibrary()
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
    if (statusFilter && status !== statusFilter) entriesHeading.current?.focus()
  }

  function clearFilters() {
    setTitleFilter('')
    setStatusFilter('')
    setPlatformFilter('')
    titleInput.current?.focus()
  }

  function removeEntry(id: number) {
    updateEntries((entries) => entries.filter((entry) => entry.id !== id))
    setFeedback({ kind: 'removed', message: 'Entrada removida da biblioteca.' })
    entriesHeading.current?.focus()
  }

  function reconcileMissingEntry(message: string) {
    setFeedback({ kind: 'error', message })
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
      <div className="library-views" role="group" aria-label="Opções da biblioteca">
        <button type="button" className="secondary" aria-controls="library-view" aria-pressed={activeView === 'library'}
          onClick={() => setActiveView('library')}>Minha biblioteca</button>
        <button type="button" className="secondary" aria-controls="library-add-view" aria-pressed={activeView === 'add'}
          onClick={() => {
            setHasOpenedAdd(true)
            setActiveView('add')
          }}>Adicionar novo jogo</button>
      </div>
      <div id="library-add-view" hidden={activeView !== 'add'}>
        {hasOpenedAdd && (
          <LibraryAdd token={session.token} onAdded={handleAdded} onSessionExpired={expireSession} />
        )}
      </div>
      <div id="library-view" className="library-content" hidden={activeView !== 'library'}>
        <h2 id="library-entries-title" ref={entriesHeading} tabIndex={-1}>Jogos da biblioteca</h2>
        {feedback && (
          <p className={`notice ${feedback.kind === 'error' ? 'error' : 'success'}`} role={feedback.kind === 'error' ? 'alert' : 'status'}>
            {feedback.message}
          </p>
        )}
        {library.entries && (library.entries.length > 0 || hasFilters) && (
          <div className="library-controls" role="search" aria-label="Filtrar jogos da biblioteca">
            <div className="field">
              <label htmlFor="library-title-filter">Buscar por título</label>
              <input ref={titleInput} id="library-title-filter" type="search" value={titleFilter}
                onChange={(event) => setTitleFilter(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="library-status-filter">Status</label>
              <select id="library-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">Todos os status</option>
                {libraryStatusSchema.options.map((status) => (
                  <option key={status} value={status}>{statusPresentation[status].label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="library-platform-filter">Plataforma</label>
              <select id="library-platform-filter" value={platformFilter} onChange={(event) => setPlatformFilter(event.target.value)}>
                <option value="">Todas as plataformas</option>
                {[...platformOptions].sort((first, second) => first.localeCompare(second, 'pt-BR')).map((platform) => (
                  <option key={platform} value={platform}>{platform}</option>
                ))}
              </select>
            </div>
            {hasFilters && <button type="button" className="secondary" onClick={clearFilters}>Limpar filtros</button>}
          </div>
        )}
        {entries.length > 0 && (
          <div className="library-controls" role="group" aria-label="Ordenar jogos da biblioteca">
            <div className="field">
              <label htmlFor="library-sort-criterion">Ordenar por</label>
              <select id="library-sort-criterion" value={sortCriterion}
                onChange={(event) => setSortCriterion(event.target.value as LibrarySortCriterion)}>
                <option value="addition">Ordem de adição</option>
                <option value="status">Status</option>
                <option value="title">Título</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="library-sort-direction">Ordem</label>
              <select id="library-sort-direction" value={sortDirection}
                onChange={(event) => setSortDirection(event.target.value as LibrarySortDirection)}>
                <option value="asc">{directionLabels[sortCriterion].asc}</option>
                <option value="desc">{directionLabels[sortCriterion].desc}</option>
              </select>
            </div>
          </div>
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
        {entries.length > 0 && (
          <LibraryList
            entries={sortedEntries}
            visibleIds={visibleIds}
            token={session.token}
            onSessionExpired={expireSession}
            onStatusChanged={changeEntryStatus}
            onRemoved={removeEntry}
            onMissing={reconcileMissingEntry}
          />
        )}
        {library.entries && library.entries.length > 0 && visibleIds.size === 0 && (
          <p className="empty-library" role="status">Nenhum jogo corresponde aos filtros.</p>
        )}
        {library.status === 'ready' && library.entries.length === 0 && (
          <p className="empty-library">Sua biblioteca ainda está vazia.</p>
        )}
      </div>
    </main>
  )
}
