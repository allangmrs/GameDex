import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import type { ZodType } from 'zod'
import { catalogGamesSchema, catalogSearchSchema, searchCatalog } from '../api/catalog.ts'
import type { CatalogGame } from '../api/catalog.ts'
import { readApiError } from '../api/client.ts'
import { IgdbAttribution } from './IgdbAttribution.tsx'

type SearchState<Game> =
  | { status: 'idle' | 'loading' }
  | { status: 'invalid' | 'error'; message: string }
  | { status: 'ready'; games: Game[] }

type SearchProps<Game> = {
  token: string
  selectedGame: Game | null
  disabled: boolean
  onSelect: (game: Game | null) => void
  onSessionExpired: () => void
}

type GameSearchProps<Game> = SearchProps<Game> & {
  heading: string
  searchError: string
  unavailableError?: string
  searchGames: (term: string, token: string, signal: AbortSignal) => Promise<Response>
  gamesSchema: ZodType<Game[]>
  gameId: (game: Game) => number
  renderResult: (game: Game) => ReactNode
  isIgdbGame?: (game: Game) => boolean
}

export function CatalogSearch(props: SearchProps<CatalogGame>) {
  return (
    <GameSearch
      {...props}
      heading="Buscar no catálogo local"
      searchError="Não foi possível buscar jogos no catálogo. Tente novamente."
      searchGames={searchCatalog}
      gamesSchema={catalogGamesSchema}
      gameId={(game) => game.id}
      isIgdbGame={(game) => typeof game.igdbId === 'number'}
      renderResult={(game) => (
        <span className="catalog-result-details">
          <strong>{game.title}</strong>
          {game.igdbId === null && <span>Cadastro manual</span>}
          {typeof game.igdbId === 'number' && <span>Vinculado à IGDB</span>}
        </span>
      )}
    />
  )
}

export function GameSearch<Game extends { title: string }>({
  token, selectedGame, disabled, onSelect, onSessionExpired, heading, searchError, unavailableError,
  searchGames, gamesSchema, gameId, renderResult, isIgdbGame,
}: GameSearchProps<Game>) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<SearchState<Game>>({ status: 'idle' })
  const activeRequest = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const hasIgdbData = isIgdbGame && (
    (selectedGame !== null && isIgdbGame(selectedGame)) ||
    (search.status === 'ready' && search.games.some(isIgdbGame))
  )

  useEffect(() => () => activeRequest.current?.abort(), [])

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    activeRequest.current?.abort()
    activeRequest.current = null
    setQuery(event.target.value)
    setSearch({ status: 'idle' })
  }

  async function runSearch() {
    if (disabled || activeRequest.current) return

    const term = catalogSearchSchema.safeParse(query)
    if (!term.success) {
      setSearch({ status: 'invalid', message: term.error.issues[0].message })
      input.current?.focus()
      return
    }

    const controller = new AbortController()
    activeRequest.current = controller
    setSearch({ status: 'loading' })
    if (selectedGame) onSelect(null)

    try {
      const response = await searchGames(term.data, token, controller.signal)
      if (controller.signal.aborted) return

      if (response.status === 401) {
        onSessionExpired()
        return
      }

      if (!response.ok) {
        const fallback = response.status === 503 ? unavailableError ?? searchError : searchError
        const error = await readApiError(response, fallback)
        if (!controller.signal.aborted) {
          setSearch({ status: response.status === 400 ? 'invalid' : 'error', message: error.message })
        }
        return
      }

      const body: unknown = await response.json()
      const result = gamesSchema.safeParse(body)
      if (!controller.signal.aborted) {
        setSearch(result.success
          ? { status: 'ready', games: result.data }
          : { status: 'error', message: searchError })
      }
    } catch {
      if (!controller.signal.aborted) setSearch({ status: 'error', message: searchError })
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void runSearch()
  }

  function clearSelection() {
    input.current?.focus()
    onSelect(null)
  }

  return (
    <div className="catalog-search-body">
      <h2 id="catalog-search-title">{heading}</h2>
      <form className="field" role="search" aria-labelledby="catalog-search-title" onSubmit={submitSearch} noValidate>
        <label htmlFor="catalog-search-query">Título do jogo</label>
        <div className="catalog-search-controls">
          <input
            ref={input}
            id="catalog-search-query"
            name="search"
            type="search"
            autoComplete="off"
            value={query}
            required
            disabled={disabled}
            aria-invalid={search.status === 'invalid' || undefined}
            aria-describedby={search.status === 'invalid' ? 'catalog-search-error' : undefined}
            onChange={changeQuery}
          />
          <button type="submit" disabled={disabled || search.status === 'loading'}>Buscar</button>
        </div>
        {search.status === 'invalid' && (
          <p id="catalog-search-error" className="field-error" role="alert">{search.message}</p>
        )}
      </form>

      {selectedGame && (
        <div className="catalog-selection">
          <p role="status">Selecionado: <strong>{selectedGame.title}</strong></p>
          <button type="button" className="secondary" disabled={disabled} onClick={clearSelection}>Limpar seleção</button>
        </div>
      )}

      {search.status === 'loading' && <p className="catalog-feedback" role="status">Buscando jogos…</p>}
      {search.status === 'error' && (
        <div className="catalog-search-feedback">
          <p className="notice error" role="alert">{search.message}</p>
          <button type="button" className="secondary" disabled={disabled} onClick={runSearch}>Tentar novamente</button>
        </div>
      )}
      {search.status === 'ready' && (search.games.length > 0 ? (
        <fieldset className="catalog-results">
          <legend>
            {search.games.length === 1 ? '1 jogo encontrado' : `${search.games.length} jogos encontrados`}
          </legend>
          {search.games.map((game) => (
            <label key={gameId(game)} className="catalog-result">
              <input
                type="radio"
                name="catalog-game"
                checked={selectedGame !== null && gameId(selectedGame) === gameId(game)}
                disabled={disabled}
                onChange={() => onSelect(game)}
              />
              {renderResult(game)}
            </label>
          ))}
        </fieldset>
      ) : <p className="catalog-feedback" role="status">Nenhum jogo encontrado.</p>)}
      {hasIgdbData && <IgdbAttribution />}
    </div>
  )
}
