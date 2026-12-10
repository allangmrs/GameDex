import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { z } from 'zod'
import { postJson, readApiError } from '../api/client.ts'
import type { FieldErrors } from '../api/client.ts'
import { saveSession, sessionSchema } from '../auth/session.ts'
import { loginSchema } from '../auth/validation.ts'
import { AuthField } from '../components/AuthField.tsx'
import { PageLink } from '../components/PageLink.tsx'
import { navigate } from '../navigation.ts'

type LoginPageProps = {
  accountCreated: boolean
  sessionExpired: boolean
}

export function LoginPage({ accountCreated, sessionExpired }: LoginPageProps) {
  const [fields, setFields] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return

    setMessage('')
    const form = new FormData(event.currentTarget)
    const result = loginSchema.safeParse(Object.fromEntries(form))

    if (!result.success) {
      setFields(z.flattenError(result.error).fieldErrors)
      setMessage('Confira os campos indicados.')
      return
    }

    setFields({})
    setSending(true)
    const controller = new AbortController()
    request.current = controller

    try {
      const response = await postJson('/auth/login', result.data, controller.signal)

      if (!response.ok) {
        const error = await readApiError(response, 'Não foi possível entrar. Tente novamente.')
        if (controller.signal.aborted) return
        setFields(error.fields)
        setMessage(error.message)
        return
      }

      const body: unknown = await response.json().catch(() => null)
      if (controller.signal.aborted) return
      const session = sessionSchema.safeParse(body)
      if (!session.success) {
        setMessage('A API retornou uma sessão inválida. Tente novamente.')
        return
      }

      try {
        saveSession(session.data)
      } catch {
        setMessage('O navegador não permitiu salvar a sessão nesta aba.')
        return
      }

      navigate('/biblioteca', true)
    } catch {
      if (!controller.signal.aborted) {
        setMessage('Não foi possível conectar à API. Tente novamente.')
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setSending(false)
    }
  }

  return (
    <main className="panel auth-panel" aria-labelledby="login-title">
      <h1 id="login-title">Entrar</h1>
      {accountCreated && <p className="notice success page-notice" role="status">Conta criada. Entre com seu nome de usuário e senha.</p>}
      {sessionExpired && <p className="notice error page-notice" role="status">Sessão inválida ou expirada. Entre novamente.</p>}
      <form className="auth-form" onSubmit={handleSubmit} noValidate aria-busy={sending}>
        <AuthField label="Nome de usuário" name="username" autoComplete="username" error={fields.username?.[0]} />
        <AuthField label="Senha" name="password" type="password" autoComplete="current-password" error={fields.password?.[0]} />
        {message && <p className="notice error" role="alert">{message}</p>}
        <button type="submit" disabled={sending}>{sending ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <p className="form-footer">Ainda não tem conta? <PageLink href="/cadastro">Criar conta</PageLink></p>
    </main>
  )
}
