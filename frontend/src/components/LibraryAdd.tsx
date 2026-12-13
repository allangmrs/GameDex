import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { z } from 'zod'
import {
  catalogGameSchema, catalogSearchGameSchema, createCatalogGame, exactTitleGamesSchema,
  findGamesByExactTitle, getCatalogGame,
} from '../api/catalog.ts'
import type { CatalogGame, ExactTitleGame } from '../api/catalog.ts'
import { readApiError } from '../api/client.ts'
import type { FieldErrors } from '../api/client.ts'
import { addLibraryEntry, libraryStatusSchema } from '../api/library.ts'
import type { LibraryGameIdentifier } from '../api/library.ts'
import { getPlatforms, platformListSchema } from '../api/platforms.ts'
import type { Platform } from '../api/platforms.ts'
import { platformLabel } from '../library/platform.ts'
import { statusPresentation } from '../library/status.ts'
import { CatalogSearch } from './CatalogSearch.tsx'
import type { GameSelection } from './CatalogSearch.tsx'

const platformRequiredError = 'Selecione uma plataforma.'

const libraryAddSchema = z.object({
  title: z.string().trim().min(1, 'Informe o título do jogo.').optional(),
  platformId: z.string({ error: platformRequiredError }).regex(/^[1-9]\d*$/, platformRequiredError)
    .transform(Number).pipe(z.int().positive()),
  status: libraryStatusSchema,
})

type Feedback =
  | { kind: 'error'; message: string; fields?: FieldErrors }
  | { kind: 'success'; message: string }

type PlatformCatalog =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; options: Platform[] }

type LibraryAddProps = {
  token: string
  onAdded: () => void
  onSessionExpired: () => void
}

const catalogError = 'Não foi possível confirmar o cadastro do título. Busque no catálogo antes de tentar criá-lo de novo.'
const exactTitleError = 'Não foi possível verificar se o título já existe. Tente novamente.'
const catalogDetailsError = 'Não foi possível carregar o jogo do catálogo. Tente novamente.'
const libraryError = 'Não foi possível adicionar o jogo à biblioteca. Tente novamente.'
const libraryErrorByStatus: Partial<Record<number, string>> = {
  409: 'Este jogo já está na sua biblioteca nessa plataforma.',
  422: 'A plataforma escolhida é incompatível com este jogo.',
  503: 'A IGDB está indisponível. Tente novamente mais tarde.',
}

export function LibraryAdd({ token, onAdded, onSessionExpired }: LibraryAddProps) {
  const [selection, setSelection] = useState<GameSelection | null>(null)
  const [draftTitle, setDraftTitle] = useState<string | null>(null)
  const [matches, setMatches] = useState<{ title: string; games: ExactTitleGame[] } | null>(null)
  const [sending, setSending] = useState(false)
  const [platformValue, setPlatformValue] = useState('')
  const [statusValue, setStatusValue] = useState('NEVER_PLAYED')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [platformCatalog, setPlatformCatalog] = useState<PlatformCatalog>({ status: 'loading' })
  const [platformAttempt, setPlatformAttempt] = useState(0)
  const request = useRef<AbortController | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  const searchHeading = useRef<HTMLHeadingElement>(null)
  const matchesHeading = useRef<HTMLHeadingElement>(null)
  const fields = feedback?.kind === 'error' ? feedback.fields : undefined
  const isManual = draftTitle !== null
  const eligiblePlatforms = selection?.game.eligiblePlatforms
  const usesPlatformCatalog = isManual || eligiblePlatforms === null
  const catalogPlatforms = platformCatalog.status === 'ready' ? platformCatalog.options : []
  const platforms = usesPlatformCatalog ? catalogPlatforms : eligiblePlatforms ?? []

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    if (isManual) titleInput.current?.focus()
  }, [isManual])

  useEffect(() => {
    if (matches) matchesHeading.current?.focus()
  }, [matches])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function loadPlatforms() {
      try {
        const response = await getPlatforms(token, signal)
        if (signal.aborted) return
        if (response.status === 401) {
          onSessionExpired()
          return
        }
        const options = platformListSchema.safeParse(response.ok ? await response.json() : null)
        if (signal.aborted) return
        setPlatformCatalog(options.success ? { status: 'ready', options: options.data } : { status: 'error' })
      } catch {
        if (!signal.aborted) setPlatformCatalog({ status: 'error' })
      }
    }

    void loadPlatforms()
    return () => controller.abort()
  }, [token, platformAttempt, onSessionExpired])

  function retryPlatforms() {
    setPlatformCatalog({ status: 'loading' })
    setPlatformAttempt((attempt) => attempt + 1)
  }

  function selectGame(next: GameSelection | null) {
    setSelection(next)
    setPlatformValue('')
    setFeedback(null)
  }

  function openManual(title: string) {
    selectGame(null)
    setStatusValue('NEVER_PLAYED')
    setDraftTitle(title)
  }

  function returnToSearch() {
    setDraftTitle(null)
    setMatches(null)
    setPlatformValue('')
    setFeedback(null)
    searchHeading.current?.focus()
  }

  async function runRequest(action: (signal: AbortSignal) => Promise<void>, fallback: () => string) {
    if (request.current) return
    const controller = new AbortController()
    const { signal } = controller
    request.current = controller
    setSending(true)
    setFeedback(null)
    try {
      await action(signal)
    } catch {
      if (!signal.aborted) setFeedback({ kind: 'error', message: fallback() })
    } finally {
      request.current = null
      if (!signal.aborted) setSending(false)
    }
  }

  async function reportFailure(response: Response, fallback: string, signal: AbortSignal) {
    if (response.status === 401) {
      onSessionExpired()
      return
    }
    const error = await readApiError(response, fallback)
    if (signal.aborted) return
    if (response.status === 422 && !error.fields.platformId) error.fields.platformId = [error.message]
    setFeedback({ kind: 'error', ...error })
  }

  function selectExistingGame(match: ExactTitleGame) {
    if (request.current) return
    function choose(game: CatalogGame) {
      const options = game.eligiblePlatforms === null ? catalogPlatforms : game.eligiblePlatforms ?? []
      if (!options.some(({ id }) => String(id) === platformValue)) setPlatformValue('')
      setSelection({ source: 'local', game })
      setDraftTitle(null)
      setMatches(null)
      setFeedback(null)
      searchHeading.current?.focus()
    }

    if (match.igdbId === null) {
      choose({ ...match, igdbId: null, eligiblePlatforms: null })
      return
    }

    void runRequest(async (signal) => {
      const response = await getCatalogGame(match.id, token, signal)
      if (signal.aborted) return
      if (!response.ok) return reportFailure(response, catalogDetailsError, signal)
      const game = catalogSearchGameSchema.parse(await response.json())
      if (!signal.aborted) choose(game)
    }, () => catalogDetailsError)
  }

  async function saveEntry(allowDuplicate = false) {
    if (!form.current || request.current || platforms.length === 0) return
    if (matches && !allowDuplicate) return

    const result = libraryAddSchema.safeParse(Object.fromEntries(new FormData(form.current)))
    if (!result.success) {
      setFeedback({
        kind: 'error',
        message: 'Confira os campos indicados.',
        fields: z.flattenError(result.error).fieldErrors,
      })
      return
    }

    const { title, platformId, status } = result.data
    if (!platforms.some(({ id }) => id === platformId)) {
      setFeedback({
        kind: 'error',
        message: 'Confira os campos indicados.',
        fields: { platformId: ['Selecione uma plataforma do catálogo.'] },
      })
      return
    }
    let failure = libraryError
    await runRequest(async (signal) => {
      let identifier: LibraryGameIdentifier
      if (title !== undefined) {
        if (!allowDuplicate || matches?.title !== title) {
          failure = exactTitleError
          const response = await findGamesByExactTitle(title, token, signal)
          if (signal.aborted) return
          if (!response.ok) return reportFailure(response, exactTitleError, signal)

          const games = exactTitleGamesSchema.parse(await response.json())
          if (signal.aborted) return
          if (games.length > 0) {
            setMatches({ title, games })
            return
          }
        }

        failure = catalogError
        setMatches(null)
        const response = await createCatalogGame(title, token, signal)
        if (signal.aborted) return
        if (response.status !== 201) return reportFailure(response, catalogError, signal)

        const game = catalogGameSchema.parse(await response.json())
        if (signal.aborted) return

        // Se a inclusão falhar, a próxima tentativa reaproveita o ID do catálogo.
        setSelection({ source: 'local', game: { ...game, igdbId: null, eligiblePlatforms: null } })
        setDraftTitle(null)
        identifier = { gameId: game.id }
      } else if (selection) {
        identifier = selection.source === 'local'
          ? { gameId: selection.game.id }
          : { igdbId: selection.game.igdbId }
      } else {
        setFeedback({ kind: 'error', message: 'Selecione um jogo para adicionar.' })
        return
      }

      failure = libraryError
      const response = await addLibraryEntry({ ...identifier, platformId, status }, token, signal)
      if (signal.aborted) return
      if (response.status !== 201) {
        await reportFailure(response, libraryErrorByStatus[response.status] ?? libraryError, signal)
        return
      }

      setPlatformValue('')
      setStatusValue('NEVER_PLAYED')
      setFeedback({ kind: 'success', message: 'Jogo adicionado à biblioteca.' })
      onAdded()
    }, () => failure)
  }

  function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void saveEntry()
  }

  return (
    <>
      <section className="catalog-search" aria-labelledby="catalog-search-title">
        <div className="library-add-heading">
          <h2 id="catalog-search-title" ref={searchHeading} tabIndex={-1}>Adicionar novo jogo</h2>
          {isManual && <button type="button" className="secondary" onClick={returnToSearch} disabled={sending}>Voltar à busca</button>}
        </div>
        <div hidden={isManual}>
          <CatalogSearch token={token} selection={selection} disabled={sending} onSelect={selectGame}
            onManual={openManual} onSessionExpired={onSessionExpired} />
        </div>
      </section>
      {(isManual || selection) && (
        <section className="library-add" aria-labelledby="library-add-title">
          <h2 id="library-add-title">{isManual ? 'Cadastro manual' : 'Adicionar à biblioteca'}</h2>
          <form ref={form} className="library-add-form" onSubmit={submitEntry} noValidate aria-busy={sending}>
            <fieldset className="library-add-fields" aria-label="Dados da entrada" disabled={sending}>
              {isManual && (
                <div className="field library-add-title">
                  <label htmlFor="library-game-title">Título do jogo</label>
                  <input
                    ref={titleInput} id="library-game-title" name="title" required value={draftTitle}
                    onChange={(event) => {
                      setDraftTitle(event.target.value)
                      setMatches(null)
                      setFeedback(null)
                    }}
                    aria-invalid={fields?.title?.[0] ? true : undefined}
                    aria-describedby={fields?.title?.[0] ? 'library-game-title-error' : undefined}
                  />
                  {fields?.title?.[0] && <p className="field-error" id="library-game-title-error">{fields.title[0]}</p>}
                </div>
              )}
              <div className="field">
                <label htmlFor="library-platform">Plataforma</label>
                <select
                  id="library-platform" name="platformId" value={platformValue} required
                  disabled={platforms.length === 0}
                  onChange={(event) => setPlatformValue(event.target.value)}
                  aria-invalid={fields?.platformId?.[0] ? true : undefined}
                  aria-describedby={fields?.platformId?.[0] ? 'library-platform-error' : undefined}
                >
                  <option value="" disabled>Selecione uma plataforma</option>
                  {platforms.map(({ id, name }) => <option key={id} value={id}>{platformLabel(name)}</option>)}
                </select>
                {fields?.platformId?.[0] && <p className="field-error" id="library-platform-error">{fields.platformId[0]}</p>}
                {usesPlatformCatalog && platformCatalog.status === 'loading' && (
                  <p className="catalog-feedback" role="status">Carregando plataformas…</p>
                )}
                {usesPlatformCatalog && platformCatalog.status === 'error' && (
                  <>
                    <p className="field-error" role="alert">Não foi possível carregar as plataformas.</p>
                    <button type="button" className="secondary" onClick={retryPlatforms}>Tentar novamente</button>
                  </>
                )}
                {usesPlatformCatalog && platformCatalog.status === 'ready' && platforms.length === 0 && (
                  <p className="catalog-feedback" role="status">Nenhuma plataforma disponível no catálogo.</p>
                )}
                {!usesPlatformCatalog && eligiblePlatforms?.length === 0 && (
                  <p className="catalog-feedback" role="status">Nenhuma plataforma elegível para este jogo.</p>
                )}
                {!usesPlatformCatalog && eligiblePlatforms === undefined && (
                  <p className="catalog-feedback" role="status">A API ainda precisa informar as plataformas para este jogo.</p>
                )}
              </div>
              <div className="field">
                <label htmlFor="library-status">Status</label>
                <select
                  id="library-status" name="status" value={statusValue}
                  onChange={(event) => setStatusValue(event.target.value)}
                  aria-invalid={fields?.status?.[0] ? true : undefined}
                  aria-describedby={fields?.status?.[0] ? 'library-status-error' : undefined}
                >
                  {libraryStatusSchema.options.map((status) => (
                    <option key={status} value={status}>{statusPresentation[status].label}</option>
                  ))}
                </select>
                {fields?.status?.[0] && <p className="field-error" id="library-status-error">{fields.status[0]}</p>}
              </div>
            </fieldset>
            {matches ? (
              <div className="catalog-search-body">
                <p ref={matchesHeading} tabIndex={-1}>Já existe no catálogo um jogo com o título <strong>{matches.title}</strong>.</p>
                {matches.games.map((game) => (
                  <div className="catalog-selection" key={game.id}>
                    <p>{game.title} · {game.igdbId === null ? 'Cadastro manual' : 'Vinculado à IGDB'} · ID {game.id}</p>
                    <button type="button" className="secondary" disabled={sending} onClick={() => selectExistingGame(game)}
                      aria-label={`Usar jogo existente: ${game.title}, ID ${game.id}`}>
                      Usar jogo existente
                    </button>
                  </div>
                ))}
                <div className="catalog-actions">
                  <button type="button" className="secondary" disabled={sending || platforms.length === 0}
                    onClick={() => saveEntry(true)}>Criar outro registro mesmo assim</button>
                </div>
              </div>
            ) : (
              <button type="submit" disabled={sending || platforms.length === 0}>
                {sending ? 'Salvando…' : 'Adicionar jogo'}
              </button>
            )}
          </form>
          {feedback?.kind === 'error' && <p className="notice error" role="alert">{feedback.message}</p>}
          {feedback?.kind === 'success' && <p className="notice success" role="status">{feedback.message}</p>}
        </section>
      )}
    </>
  )
}
