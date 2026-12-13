import { z } from 'zod'

export const sessionSchema = z.object({
  user: z.object({
    id: z.number().int().positive(),
    username: z.string().min(1),
  }),
  token: z.string().min(1),
})

type Session = z.infer<typeof sessionSchema>

const sessionKey = 'gamedex.session'

export function readSession(): Session | null {
  try {
    const stored = sessionStorage.getItem(sessionKey)
    if (!stored) return null

    const result = sessionSchema.safeParse(JSON.parse(stored))
    return result.success ? result.data : null
  } catch {
    return null
  }
}

export function saveSession(session: Session) {
  sessionStorage.setItem(sessionKey, JSON.stringify(session))
}

export function clearSession() {
  sessionStorage.removeItem(sessionKey)
}
