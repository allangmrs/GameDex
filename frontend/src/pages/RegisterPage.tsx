import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { z } from 'zod'
import { postJson, readApiError } from '../api/client.ts'
import type { FieldErrors } from '../api/client.ts'
import { registerSchema } from '../auth/validation.ts'
import { AuthField } from '../components/AuthField.tsx'
import { PageLink } from '../components/PageLink.tsx'
import { navigate } from '../navigation.ts'

export function RegisterPage() {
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
    const result = registerSchema.safeParse(Object.fromEntries(form))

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
      const response = await postJson('/auth/register', result.data, controller.signal)
      if (controller.signal.aborted) return

      if (response.status === 201) {
        navigate('/login?cadastro=ok', true)
        return
      }

      const error = await readApiError(response, 'Não foi possível criar a conta. Tente novamente.')
      if (controller.signal.aborted) return
      setFields(error.fields)
      setMessage(error.message)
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
    <main className="panel auth-panel" aria-labelledby="register-title">
      <h1 id="register-title">Criar conta</h1>
      <form className="auth-form" onSubmit={handleSubmit} noValidate aria-busy={sending}>
        <AuthField label="Nome de usuário" name="username" autoComplete="username" error={fields.username?.[0]} />
        <AuthField label="E-mail" name="email" type="email" autoComplete="email" error={fields.email?.[0]} />
        <AuthField label="Senha" name="password" type="password" autoComplete="new-password" error={fields.password?.[0]} />
        <AuthField label="Confirme a senha" name="confirmPassword" type="password" autoComplete="new-password" error={fields.confirmPassword?.[0]} />
        {message && <p className="notice error" role="alert">{message}</p>}
        <button type="submit" disabled={sending}>{sending ? 'Criando conta…' : 'Criar conta'}</button>
      </form>
      <p className="form-footer">Já tem uma conta? <PageLink href="/login">Entrar</PageLink></p>
    </main>
  )
}
