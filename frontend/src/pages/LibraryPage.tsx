import { useEffect, useState } from 'react'
import { clearSession, readSession } from '../auth/session.ts'
import { navigate } from '../navigation.ts'

type AccessState = 'checking' | 'granted' | 'unavailable'

export function LibraryPage() {
  const [session] = useState(readSession)
  const [access, setAccess] = useState<AccessState>('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!session) {
      navigate('/login', true)
      return
    }

    const controller = new AbortController()
    const token = session.token

    async function verifyAccess() {
      try {
        // O servidor verifica o JWT a cada entrada na página privada.
        const response = await fetch('/api/library', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
          cache: 'no-store',
        })

        if (controller.signal.aborted) return

        if (response.status === 401) {
          clearSession()
          navigate('/login?sessao=expirada', true)
          return
        }

        const body: unknown = response.ok ? await response.json() : null
        if (!controller.signal.aborted) {
          setAccess(Array.isArray(body) ? 'granted' : 'unavailable')
        }
      } catch {
        if (!controller.signal.aborted) setAccess('unavailable')
      }
    }

    void verifyAccess()
    return () => controller.abort()
  }, [session, attempt])

  function signOut() {
    clearSession()
    navigate('/login', true)
  }

  if (!session || access === 'checking') {
    return <main className="panel library-panel"><p role="status">Verificando acesso…</p></main>
  }

  if (access === 'unavailable') {
    return (
      <main className="panel library-panel">
        <p className="notice error" role="alert">Não foi possível verificar a sessão. Tente novamente.</p>
        <div className="actions">
          <button type="button" onClick={() => {
            setAccess('checking')
            setAttempt((previous) => previous + 1)
          }}>Tentar novamente</button>
          <button type="button" className="secondary" onClick={signOut}>Sair</button>
        </div>
      </main>
    )
  }

  return (
    <main className="panel library-panel" aria-labelledby="library-title">
      <div className="library-heading">
        <h1 id="library-title">Minha biblioteca</h1>
        <button type="button" className="secondary" onClick={signOut}>Sair</button>
      </div>
      <p className="library-user">Olá, {session.user.username}.</p>
      <div className="empty-library">Sua biblioteca ainda está vazia.</div>
    </main>
  )
}
