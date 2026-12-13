import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { z } from 'zod'
import { catalogGameSchema, createCatalogGame } from '../api/catalog.ts'
import type { CatalogGame } from '../api/catalog.ts'
import { readApiError } from '../api/client.ts'
import type { FieldErrors } from '../api/client.ts'
import type { IgdbGame } from '../api/igdb.ts'
import { addLibraryEntry, libraryStatusSchema } from '../api/library.ts'
import type { LibraryGameIdentifier } from '../api/library.ts'
import { getPlatforms, platformListSchema } from '../api/platforms.ts'
import type { Platform } from '../api/platforms.ts'
import { platformLabel } from '../library/platform.ts'
import { statusPresentation } from '../library/status.ts'
import { CatalogSearch } from './CatalogSearch.tsx'
import { IgdbSearch } from './IgdbSearch.tsx'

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

type SearchSource = 'local' | 'igdb'

type GameSelection =
  | { source: 'local'; game: CatalogGame }
  | { source: 'igdb'; game: IgdbGame }

type LibraryAddProps = {
  token: string
  onAdded: () => void
  onSessionExpired: () => void
}

const catalogError = 'Não foi possível confirmar o cadastro do título. Busque no catálogo antes de tentar criá-lo de novo.'
const libraryError = 'Não foi possível adicionar o jogo à biblioteca. Tente novamente.'
const libraryErrorByStatus: Partial<Record<number, string>> = {
  409: 'Este jogo já está na sua biblioteca nessa plataforma.',
  422: 'A plataforma escolhida é incompatível com este jogo.',
  503: 'A IGDB está indisponível. Tente novamente mais tarde.',
}

export function LibraryAdd({ token, onAdded, onSessionExpired }: LibraryAddProps) {
  const [selection, setSelection] = useState<GameSelection | null>(null)
  const [source, setSource] = useState<SearchSource>('local')
  const [newTitle, setNewTitle] = useState(false)
  const [sending, setSending] = useState(false)
  const [platformValue, setPlatformValue] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [platformCatalog, setPlatformCatalog] = useState<PlatformCatalog>({ status: 'loading' })
  const [platformAttempt, setPlatformAttempt] = useState(0)
  const request = useRef<AbortController | null>(null)
  const fields = feedback?.kind === 'error' ? feedback.fields : undefined
  const eligiblePlatforms = selection?.game.eligiblePlatforms
  const usesPlatformCatalog = newTitle || eligiblePlatforms === null
  const catalogPlatforms = platformCatalog.status === 'ready' ? platformCatalog.options : []
  const platforms = usesPlatformCatalog ? catalogPlatforms : eligiblePlatforms ?? []

  useEffect(() => () => request.current?.abort(), [])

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

  function changeSource(next: SearchSource) {
    if (source === next) return
    setSource(next)
    selectGame(null)
  }

  function toggleNewTitle() {
    setNewTitle((current) => !current)
    setPlatformValue('')
    setFeedback(null)
  }

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current || platforms.length === 0) return

    const form = event.currentTarget
    const result = libraryAddSchema.safeParse(Object.fromEntries(new FormData(form)))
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
    const controller = new AbortController()
    const { signal } = controller
    request.current = controller
    setSending(true)
    setFeedback(null)

    async function reportFailure(response: Response, fallback: string) {
      if (response.status === 401) {
        onSessionExpired()
        return
      }

      const error = await readApiError(response, fallback)
      if (signal.aborted) return
      if (response.status === 422 && !error.fields.platformId) error.fields.platformId = [error.message]
      setFeedback({ kind: 'error', ...error })
    }

    let identifier: LibraryGameIdentifier | null = null
    try {
      if (title !== undefined) {
        const response = await createCatalogGame(title, token, signal)
        if (signal.aborted) return
        if (response.status !== 201) {
          await reportFailure(response, catalogError)
          return
        }

        const game = catalogGameSchema.parse(await response.json())
        if (signal.aborted) return

        // Se a inclusão falhar, a próxima tentativa reaproveita o ID do catálogo.
        setSelection({ source: 'local', game: { ...game, igdbId: null, eligiblePlatforms: null } })
        setSource('local')
        setNewTitle(false)
        identifier = { gameId: game.id }
      } else if (selection) {
        identifier = selection.source === 'local'
          ? { gameId: selection.game.id }
          : { igdbId: selection.game.igdbId }
      }

      if (!identifier) {
        setFeedback({ kind: 'error', message: 'Selecione um jogo para adicionar.' })
        return
      }

      const response = await addLibraryEntry({ ...identifier, platformId, status }, token, signal)
      if (signal.aborted) return
      if (response.status !== 201) {
        await reportFailure(response, libraryErrorByStatus[response.status] ?? libraryError)
        return
      }

      form.reset()
      setPlatformValue('')
      setFeedback({ kind: 'success', message: 'Jogo adicionado à biblioteca.' })
      onAdded()
    } catch {
      if (!signal.aborted) {
        setFeedback({ kind: 'error', message: identifier ? libraryError : catalogError })
      }
    } finally {
      request.current = null
      if (!signal.aborted) setSending(false)
    }
  }

  return (
    <>
      {!newTitle && (
        <section className="catalog-search" aria-labelledby="catalog-search-title">
          <div className="catalog-sources" role="group" aria-label="Origem da busca">
            <button type="button" className="secondary" aria-pressed={source === 'local'} disabled={sending} onClick={() => changeSource('local')}>
              Catálogo local
            </button>
            <button type="button" className="secondary" aria-pressed={source === 'igdb'} disabled={sending} onClick={() => changeSource('igdb')}>
              IGDB
            </button>
          </div>
          {source === 'local' ? (
            <CatalogSearch token={token} selectedGame={selection?.source === 'local' ? selection.game : null} disabled={sending}
              onSelect={(game) => selectGame(game && { source: 'local', game })} onSessionExpired={onSessionExpired} />
          ) : (
            <IgdbSearch token={token} selectedGame={selection?.source === 'igdb' ? selection.game : null} disabled={sending}
              onSelect={(game) => selectGame(game && { source: 'igdb', game })} onSessionExpired={onSessionExpired} />
          )}
        </section>
      )}
      <section className="library-add" aria-labelledby="library-add-title">
        <div className="library-add-heading">
          <h2 id="library-add-title">Adicionar à biblioteca</h2>
          <button type="button" className="secondary" onClick={toggleNewTitle} disabled={sending}>
            {newTitle ? 'Voltar à busca' : 'Cadastrar novo título'}
          </button>
        </div>
        {(newTitle || selection) ? (
          <form className="library-add-form" onSubmit={submitEntry} noValidate aria-busy={sending}>
            <fieldset className="library-add-fields" aria-label="Dados da entrada" disabled={sending}>
              {newTitle && (
                <div className="field library-add-title">
                  <label htmlFor="library-game-title">Título do jogo</label>
                  <input
                    id="library-game-title" name="title" required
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
                  id="library-status" name="status" defaultValue="NEVER_PLAYED"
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
            <button type="submit" disabled={sending || platforms.length === 0}>
              {sending ? 'Adicionando…' : 'Adicionar jogo'}
            </button>
          </form>
        ) : <p className="catalog-feedback">Selecione um jogo para adicionar.</p>}
        {feedback?.kind === 'error' && <p className="notice error" role="alert">{feedback.message}</p>}
        {feedback?.kind === 'success' && <p className="notice success" role="status">{feedback.message}</p>}
      </section>
    </>
  )
}
