import { z } from 'zod'
import { getAuthenticated, postJson } from './client.ts'
import { platformListSchema } from './platforms.ts'

export const catalogSearchSchema = z.string().trim()
  .min(1, 'Informe um título para buscar.')
  .max(100, 'Use até 100 caracteres na busca.')

export const catalogGameSchema = z.object({
  id: z.int().positive(),
  title: z.string().min(1),
})

export const catalogSearchGameSchema = z.union([
  catalogGameSchema.extend({ igdbId: z.null(), eligiblePlatforms: z.null() }),
  catalogGameSchema.extend({ igdbId: z.int().positive(), eligiblePlatforms: platformListSchema }),
  catalogGameSchema.extend({ igdbId: z.undefined().optional(), eligiblePlatforms: z.undefined().optional() }),
])

export const catalogGamesSchema = z.array(catalogSearchGameSchema)
export type CatalogGame = z.infer<typeof catalogSearchGameSchema>

export const exactTitleGamesSchema = z.array(catalogGameSchema.extend({
  igdbId: z.int().positive().nullable(),
}))
export type ExactTitleGame = z.infer<typeof exactTitleGamesSchema>[number]

export function searchCatalog(search: string, token: string, signal: AbortSignal) {
  const params = new URLSearchParams({ search })
  return getAuthenticated(`/games?${params}`, token, signal)
}

export function findGamesByExactTitle(title: string, token: string, signal: AbortSignal) {
  const params = new URLSearchParams({ title })
  return getAuthenticated(`/games/exact?${params}`, token, signal)
}

export function getCatalogGame(id: number, token: string, signal: AbortSignal) {
  return getAuthenticated(`/games/${id}`, token, signal)
}

export function createCatalogGame(title: string, token: string, signal: AbortSignal) {
  return postJson('/games', { title }, signal, token)
}
