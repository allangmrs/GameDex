import { z } from 'zod'

const apiErrorSchema = z.object({
  mensagem: z.string().optional(),
  erros: z.record(z.string(), z.array(z.string())).optional(),
  errosGerais: z.array(z.string()).optional(),
})

export type FieldErrors = Record<string, string[] | undefined>

export function getAuthenticated(path: string, token: string, signal: AbortSignal) {
  return fetch(`/api${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
    cache: 'no-store',
  })
}

export function postJson(path: string, body: unknown, signal: AbortSignal, token?: string) {
  return sendJson(path, 'POST', body, signal, token)
}

export function patchJson(path: string, body: unknown, signal: AbortSignal, token: string) {
  return sendJson(path, 'PATCH', body, signal, token)
}

export function deleteAuthenticated(path: string, token: string, signal: AbortSignal) {
  return fetch(`/api${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    signal,
  })
}

function sendJson(path: string, method: 'POST' | 'PATCH', body: unknown, signal: AbortSignal, token?: string) {
  const headers = new Headers({ 'Content-Type': 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)

  return fetch(`/api${path}`, {
    method,
    headers,
    body: JSON.stringify(body),
    signal,
  })
}

export async function readApiError(response: Response, fallback: string) {
  // Um erro do servidor ou do proxy também pode chegar sem um corpo JSON.
  const body: unknown = await response.json().catch(() => null)
  const result = apiErrorSchema.safeParse(body)
  const error = result.success ? result.data : undefined

  return {
    message: error?.errosGerais?.[0] ?? error?.mensagem ?? fallback,
    fields: error?.erros ?? {},
  }
}
