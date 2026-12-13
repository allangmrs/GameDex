import { z } from 'zod'
import { deleteAuthenticated, getAuthenticated, patchJson, postJson } from './client.ts'

export const libraryStatusSchema = z.enum([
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
export type LibraryStatus = z.infer<typeof libraryStatusSchema>

export function getLibrary(token: string, signal: AbortSignal) {
  return getAuthenticated('/library', token, signal)
}

export type LibraryGameIdentifier =
  | { gameId: number; igdbId?: never }
  | { igdbId: number; gameId?: never }

type AddLibraryEntryInput = LibraryGameIdentifier & {
  platformId: number
  status?: LibraryStatus
}

export function addLibraryEntry(entry: AddLibraryEntryInput, token: string, signal: AbortSignal) {
  return postJson('/library', entry, signal, token)
}

export function updateLibraryEntryStatus(id: number, status: LibraryStatus, token: string, signal: AbortSignal) {
  return patchJson(`/library/${id}`, { status }, signal, token)
}

export function deleteLibraryEntry(id: number, token: string, signal: AbortSignal) {
  return deleteAuthenticated(`/library/${id}`, token, signal)
}
