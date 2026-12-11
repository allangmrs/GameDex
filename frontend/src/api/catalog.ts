import { z } from 'zod'
import { getAuthenticated } from './client.ts'

export const catalogSearchSchema = z.string().trim()
  .min(1, 'Informe um título para buscar.')
  .max(100, 'Use até 100 caracteres na busca.')

const catalogGameSchema = z.object({
  id: z.int().positive(),
  title: z.string().min(1),
})

export const catalogGamesSchema = z.array(catalogGameSchema)
export type CatalogGame = z.infer<typeof catalogGameSchema>

export function searchCatalog(search: string, token: string, signal: AbortSignal) {
  const params = new URLSearchParams({ search })
  return getAuthenticated(`/games?${params}`, token, signal)
}
