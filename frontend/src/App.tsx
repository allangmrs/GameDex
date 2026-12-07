import { useLocation } from './navigation.ts'
import { LibraryPage } from './pages/LibraryPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { RegisterPage } from './pages/RegisterPage.tsx'

function App() {
  const [pathname, search = ''] = useLocation().split('?')
  const path = pathname.replace(/\/+$/, '')
  const query = new URLSearchParams(search)

  let page = <LoginPage
    accountCreated={query.get('cadastro') === 'ok'}
    sessionExpired={query.get('sessao') === 'expirada'}
  />

  if (path === '/cadastro') page = <RegisterPage />
  if (path === '/biblioteca') page = <LibraryPage />

  return (
    <>
      <header className="site-header">
        <span className="brand"><span className="brand-mark" aria-hidden="true" />GameDex</span>
      </header>
      {page}
    </>
  )
}

export default App
