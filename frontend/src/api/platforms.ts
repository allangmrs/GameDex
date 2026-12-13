import { z } from 'zod'
import { getAuthenticated } from './client.ts'

export const platformSchema = z.object({
  id: z.int().positive(),
  name: z.string().min(1),
})

export const platformListSchema = z.array(platformSchema)
export type Platform = z.infer<typeof platformSchema>

export function getPlatforms(token: string, signal: AbortSignal) {
  return getAuthenticated('/platforms', token, signal)
}
