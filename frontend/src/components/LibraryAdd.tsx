import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { z } from 'zod'
import { catalogGameSchema, createCatalogGame } from '../api/catalog.ts'
import type { CatalogGame } from '../api/catalog.ts'
import { readApiError } from '../api/client.ts'
import type { FieldErrors } from '../api/client.ts'
import { addLibraryEntry, libraryStatusSchema } from '../api/library.ts'
import { statusPresentation } from '../library/status.ts'
import { CatalogSearch } from './CatalogSearch.tsx'

const libraryAddSchema = z.object({
  title: z.string().trim().min(1, 'Informe o título do jogo.').optional(),
  platform: z.string().trim().min(1, 'Informe a plataforma.'),
  status: libraryStatusSchema,
})

type Feedback =
  | { kind: 'error'; message: string; fields?: FieldErrors }
  | { kind: 'success'; message: string }

type LibraryAddProps = {
  token: string
  onAdded: () => void
  onSessionExpired: () => void
}

const catalogError = 'Não foi possível confirmar o cadastro do título. Busque no catálogo antes de tentar criá-lo de novo.'
const libraryError = 'Não foi possível adicionar o jogo à biblioteca. Tente novamente.'

export function LibraryAdd({ token, onAdded, onSessionExpired }: LibraryAddProps) {
  const [selectedGame, setSelectedGame] = useState<CatalogGame | null>(null)
  const [newTitle, setNewTitle] = useState(false)
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const request = useRef<AbortController | null>(null)
  const fields = feedback?.kind === 'error' ? feedback.fields : undefined

  useEffect(() => () => request.current?.abort(), [])

  function selectGame(game: CatalogGame | null) {
    setSelectedGame(game)
    setFeedback(null)
  }

  function toggleNewTitle() {
    setNewTitle((current) => !current)
    setFeedback(null)
  }

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return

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

    const { title, platform, status } = result.data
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
      if (!signal.aborted) setFeedback({ kind: 'error', ...error })
    }

    let game = title === undefined ? selectedGame : null
    try {
      if (title !== undefined) {
        const response = await createCatalogGame(title, token, signal)
        if (signal.aborted) return
        if (response.status !== 201) {
          await reportFailure(response, catalogError)
          return
        }

        game = catalogGameSchema.parse(await response.json())
        if (signal.aborted) return

        // Se a inclusão falhar, a próxima tentativa reaproveita o ID do catálogo.
        setSelectedGame(game)
        setNewTitle(false)
      }

      if (!game) {
        setFeedback({ kind: 'error', message: 'Selecione um jogo no catálogo.' })
        return
      }

      const response = await addLibraryEntry({ gameId: game.id, platform, status }, token, signal)
      if (signal.aborted) return
      if (response.status !== 201) {
        await reportFailure(response, libraryError)
        return
      }

      form.reset()
      setFeedback({ kind: 'success', message: 'Jogo adicionado à biblioteca.' })
      onAdded()
    } catch {
      if (!signal.aborted) {
        setFeedback({ kind: 'error', message: game ? libraryError : catalogError })
      }
    } finally {
      request.current = null
      if (!signal.aborted) setSending(false)
    }
  }

  return (
    <>
      <div hidden={newTitle}>
        <CatalogSearch
          token={token}
          selectedGame={selectedGame}
          disabled={sending}
          onSelect={selectGame}
          onSessionExpired={onSessionExpired}
        />
      </div>
      <section className="library-add" aria-labelledby="library-add-title">
        <div className="library-add-heading">
          <h2 id="library-add-title">Adicionar à biblioteca</h2>
          <button type="button" className="secondary" onClick={toggleNewTitle} disabled={sending}>
            {newTitle ? 'Voltar à busca' : 'Cadastrar novo título'}
          </button>
        </div>
        {(newTitle || selectedGame) ? (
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
                <input
                  id="library-platform" name="platform" list="library-platforms" required
                  aria-invalid={fields?.platform?.[0] ? true : undefined}
                  aria-describedby={fields?.platform?.[0] ? 'library-platform-error' : undefined}
                />
                <datalist id="library-platforms">
                  <option value="PC" />
                  <option value="STEAM" />
                  <option value="SWITCH" />
                  <option value="PLAYSTATION" />
                  <option value="XBOX" />
                </datalist>
                {fields?.platform?.[0] && <p className="field-error" id="library-platform-error">{fields.platform[0]}</p>}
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
            <button type="submit" disabled={sending}>{sending ? 'Adicionando…' : 'Adicionar jogo'}</button>
          </form>
        ) : <p className="catalog-feedback">Selecione um jogo no catálogo.</p>}
        {feedback?.kind === 'error' && <p className="notice error" role="alert">{feedback.message}</p>}
        {feedback?.kind === 'success' && <p className="notice success" role="status">{feedback.message}</p>}
      </section>
    </>
  )
}
