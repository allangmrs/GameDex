import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { catalogGamesSchema, catalogSearchSchema, searchCatalog } from '../api/catalog.ts'
import type { CatalogGame } from '../api/catalog.ts'
import { readApiError } from '../api/client.ts'

type SearchState =
  | { status: 'idle' | 'loading' }
  | { status: 'invalid' | 'error'; message: string }
  | { status: 'ready'; games: CatalogGame[] }

type CatalogSearchProps = {
  token: string
  selectedGame: CatalogGame | null
  disabled: boolean
  onSelect: (game: CatalogGame | null) => void
  onSessionExpired: () => void
}

const searchError = 'Não foi possível buscar jogos no catálogo. Tente novamente.'

export function CatalogSearch({ token, selectedGame, disabled, onSelect, onSessionExpired }: CatalogSearchProps) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<SearchState>({ status: 'idle' })
  const activeRequest = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => () => activeRequest.current?.abort(), [])

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    activeRequest.current?.abort()
    activeRequest.current = null
    setQuery(event.target.value)
    setSearch({ status: 'idle' })
  }

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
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

    try {
      const response = await searchCatalog(term.data, token, controller.signal)
      if (controller.signal.aborted) return

      if (response.status === 401) {
        onSessionExpired()
        return
      }

      if (!response.ok) {
        const error = await readApiError(response, searchError)
        if (!controller.signal.aborted) {
          setSearch({ status: response.status === 400 ? 'invalid' : 'error', message: error.message })
        }
        return
      }

      const body: unknown = await response.json()
      const result = catalogGamesSchema.safeParse(body)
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

  function clearSelection() {
    input.current?.focus()
    onSelect(null)
  }

  return (
    <section className="catalog-search">
      <h2 id="catalog-search-title">Buscar no catálogo</h2>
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
      {search.status === 'error' && <p className="notice error" role="alert">{search.message}</p>}
      {search.status === 'ready' && (search.games.length > 0 ? (
        <fieldset className="catalog-results">
          <legend>
            {search.games.length === 1 ? '1 jogo encontrado' : `${search.games.length} jogos encontrados`}
          </legend>
          {search.games.map((game) => (
            <label key={game.id} className="catalog-result">
              <input
                type="radio"
                name="catalog-game"
                checked={selectedGame?.id === game.id}
                disabled={disabled}
                onChange={() => onSelect(game)}
              />
              <span>{game.title}</span>
            </label>
          ))}
        </fieldset>
      ) : <p className="catalog-feedback" role="status">Nenhum jogo encontrado.</p>)}
    </section>
  )
}
