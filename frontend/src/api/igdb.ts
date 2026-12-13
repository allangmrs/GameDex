import { z } from 'zod'
import { getAuthenticated } from './client.ts'
import { platformListSchema } from './platforms.ts'

export const igdbCoverUrlSchema = z.url({ protocol: /^https$/ })

export const igdbGameListSchema = z.array(z.object({
  igdbId: z.int().positive(),
  title: z.string().min(1),
  coverUrl: igdbCoverUrlSchema.nullable(),
  releaseYear: z.int().positive().nullish(),
  platforms: z.array(z.object({
    igdbId: z.int().positive(),
    name: z.string().min(1),
  })).optional(),
  eligiblePlatforms: platformListSchema.optional(),
}))

export type IgdbGame = z.infer<typeof igdbGameListSchema>[number]

export function searchIgdb(search: string, token: string, signal: AbortSignal) {
  const params = new URLSearchParams({ search })
  return getAuthenticated(`/games/igdb?${params}`, token, signal)
}
