import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { ZodType } from 'zod'
import { catalogGamesSchema, catalogSearchSchema, searchCatalog } from '../api/catalog.ts'
import type { CatalogGame } from '../api/catalog.ts'
import { readApiError } from '../api/client.ts'
import { igdbGameListSchema, searchIgdb } from '../api/igdb.ts'
import type { IgdbGame } from '../api/igdb.ts'
import { IgdbAttribution } from './IgdbAttribution.tsx'
import { IgdbGameResult } from './IgdbGameResult.tsx'

export type GameSelection =
  | { source: 'local'; game: CatalogGame }
  | { source: 'igdb'; game: IgdbGame }

type SearchState<Game> =
  | { status: 'idle' | 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; games: Game[] }

type CatalogSearchProps = {
  token: string
  selection: GameSelection | null
  disabled: boolean
  onSelect: (selection: GameSelection | null) => void
  onManual: (title: string) => void
  onSessionExpired: () => void
}

type ResultsProps<Game> = {
  legend: string
  games: Game[]
  gameId: (game: Game) => number
  selectedId?: number
  disabled: boolean
  onSelect: (game: Game) => void
  renderResult: (game: Game) => ReactNode
}

function SearchResults<Game>({ legend, games, gameId, selectedId, disabled, onSelect, renderResult }: ResultsProps<Game>) {
  return (
    <fieldset className="catalog-results" disabled={disabled}>
      <legend>{legend}</legend>
      {games.map((game) => (
        <label key={gameId(game)} className="catalog-result">
          <input type="radio" name="catalog-game" checked={selectedId === gameId(game)} onChange={() => onSelect(game)} />
          {renderResult(game)}
        </label>
      ))}
    </fieldset>
  )
}

const localError = 'Não foi possível buscar jogos no catálogo. Tente novamente.'
const igdbError = 'Não foi possível buscar jogos na IGDB. Tente novamente.'

export function CatalogSearch({ token, selection, disabled, onSelect, onManual, onSessionExpired }: CatalogSearchProps) {
  const [query, setQuery] = useState('')
  const [validationError, setValidationError] = useState('')
  const [local, setLocal] = useState<SearchState<CatalogGame>>({ status: 'idle' })
  const [igdb, setIgdb] = useState<SearchState<IgdbGame>>({ status: 'idle' })
  const activeRequest = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const localGames = local.status === 'ready' ? local.games : []
  const igdbGames = igdb.status === 'ready' ? igdb.games : []
  const loading = local.status === 'loading' || igdb.status === 'loading'
  const noResults = local.status === 'ready' && igdb.status === 'ready' && localGames.length === 0 && igdbGames.length === 0
  const canAddManually = igdb.status === 'ready' || igdb.status === 'error' || local.status === 'error'
  const hasIgdbData = igdbGames.length > 0 || selection?.source === 'igdb' ||
    localGames.some(({ igdbId }) => typeof igdbId === 'number') ||
    (selection?.source === 'local' && typeof selection.game.igdbId === 'number')

  useEffect(() => () => activeRequest.current?.abort(), [])

  function changeQuery(value: string) {
    activeRequest.current?.abort()
    activeRequest.current = null
    setQuery(value)
    setValidationError('')
    setLocal({ status: 'idle' })
    setIgdb({ status: 'idle' })
    if (selection) onSelect(null)
  }

  async function runSearch(source: GameSelection['source']) {
    if (disabled || activeRequest.current) return

    const term = catalogSearchSchema.safeParse(query)
    if (!term.success) {
      setValidationError(term.error.issues[0].message)
      input.current?.focus()
      return
    }

    const controller = new AbortController()
    const { signal } = controller
    activeRequest.current = controller
    setValidationError('')
    let searching = source

    async function readResults<Game>(response: Response, schema: ZodType<Game[]>, fallback: string) {
      if (signal.aborted) return null
      if (response.status === 401) {
        onSessionExpired()
        return null
      }
      if (!response.ok) {
        const error = await readApiError(response, fallback)
        return { status: 'error', message: error.message } as const
      }
      const result = schema.safeParse(await response.json())
      return result.success
        ? { status: 'ready', games: result.data } as const
        : { status: 'error', message: fallback } as const
    }

    try {
      if (source === 'local') {
        onSelect(null)
        setLocal({ status: 'loading' })
        setIgdb({ status: 'idle' })
        const response = await searchCatalog(term.data, token, signal)
        const result = await readResults(response, catalogGamesSchema, localError)
        if (signal.aborted || !result) return
        setLocal(result)
        if (result.status === 'error' || result.games.length > 0) return
        searching = 'igdb'
      }

      setIgdb({ status: 'loading' })
      const response = await searchIgdb(term.data, token, signal)
      const result = await readResults(response, igdbGameListSchema, igdbError)
      if (!signal.aborted && result) setIgdb(result)
    } catch {
      if (signal.aborted) return
      if (searching === 'local') setLocal({ status: 'error', message: localError })
      else setIgdb({ status: 'error', message: igdbError })
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void runSearch('local')
  }

  function clearSelection() {
    onSelect(null)
    input.current?.focus()
  }

  return (
    <div className="catalog-search-body">
      <form className="field" role="search" aria-label="Buscar jogo para adicionar" onSubmit={submitSearch} noValidate>
        <label htmlFor="catalog-search-query">Título do jogo</label>
        <div className="catalog-search-controls">
          <input ref={input} id="catalog-search-query" name="search" type="search" autoComplete="off"
            value={query} required disabled={disabled} aria-invalid={Boolean(validationError) || undefined}
            aria-describedby={validationError ? 'catalog-search-error' : undefined}
            onChange={(event) => changeQuery(event.target.value)} />
          <button type="submit" disabled={disabled || loading}>Buscar</button>
        </div>
        {validationError && <p id="catalog-search-error" className="field-error" role="alert">{validationError}</p>}
      </form>

      {local.status === 'loading' && <p className="catalog-feedback" role="status">Buscando no catálogo local…</p>}
      {local.status === 'error' && (
        <div className="catalog-search-feedback">
          <p className="notice error" role="alert">{local.message}</p>
          <button type="button" className="secondary" disabled={disabled} onClick={() => runSearch('local')}>Tentar novamente</button>
        </div>
      )}
      {localGames.length > 0 && (
        <SearchResults legend="Catálogo local" games={localGames} gameId={(game) => game.id}
          selectedId={selection?.source === 'local' ? selection.game.id : undefined} disabled={disabled}
          onSelect={(game) => onSelect({ source: 'local', game })}
          renderResult={(game) => (
            <span className="catalog-result-details">
              <strong>{game.title}</strong>
              {game.igdbId === null && <span>Cadastro manual</span>}
              {typeof game.igdbId === 'number' && <span>Vinculado à IGDB</span>}
            </span>
          )} />
      )}
      {localGames.length > 0 && igdb.status === 'idle' && (
        <div className="catalog-actions">
          <button type="button" className="secondary" disabled={disabled} onClick={() => runSearch('igdb')}>Buscar também na IGDB</button>
        </div>
      )}
      {igdb.status === 'loading' && <p className="catalog-feedback" role="status">Buscando na IGDB…</p>}
      {igdb.status === 'error' && (
        <div className="catalog-search-feedback">
          <p className="notice error" role="alert">{igdb.message}</p>
          <button type="button" className="secondary" disabled={disabled} onClick={() => runSearch('igdb')}>Tentar novamente</button>
        </div>
      )}
      {igdbGames.length > 0 && (
        <SearchResults legend="IGDB" games={igdbGames} gameId={(game) => game.igdbId}
          selectedId={selection?.source === 'igdb' ? selection.game.igdbId : undefined} disabled={disabled}
          onSelect={(game) => onSelect({ source: 'igdb', game })} renderResult={(game) => <IgdbGameResult game={game} />} />
      )}
      {igdb.status === 'ready' && igdbGames.length === 0 && !noResults && (
        <p className="catalog-feedback" role="status">Nenhum jogo encontrado na IGDB.</p>
      )}
      {hasIgdbData && <IgdbAttribution />}

      {selection && (
        <div className="catalog-selection">
          <p role="status">Selecionado: <strong>{selection.game.title}</strong></p>
          <button type="button" className="secondary" disabled={disabled} onClick={clearSelection}>Limpar seleção</button>
        </div>
      )}
      {canAddManually && (
        <div className="catalog-search-feedback">
          {noResults && <p className="catalog-feedback" role="status">Não encontramos “{query.trim()}”. Quer cadastrar esse jogo manualmente?</p>}
          <button type="button" className="secondary" disabled={disabled} onClick={() => onManual(query.trim())}>
            {localGames.length > 0 || igdbGames.length > 0 ? 'Não encontrei o jogo que procuro' : 'Cadastrar manualmente'}
          </button>
        </div>
      )}
    </div>
  )
}
