import { z } from 'zod'

const libraryStatusSchema = z.enum([
  'NEVER_PLAYED',
  'BACKLOG',
  'PLAYING',
  'COMPLETED',
  'COMPLETED_100_PERCENT',
])

const libraryEntrySchema = z.object({
  id: z.int().positive(),
  gameId: z.int().positive(),
  platform: z.string().min(1),
  status: libraryStatusSchema,
  game: z.object({ title: z.string().min(1) }),
})

export const libraryListSchema = z.array(libraryEntrySchema)
export type LibraryEntry = z.infer<typeof libraryEntrySchema>

export function getLibrary(token: string, signal: AbortSignal) {
  return fetch('/api/library', {
    headers: { Authorization: `Bearer ${token}` },
    signal,
    cache: 'no-store',
  })
}
