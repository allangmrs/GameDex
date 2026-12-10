import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

function currentLocation() {
  return window.location.pathname + window.location.search
}

export function useLocation() {
  return useSyncExternalStore(subscribe, currentLocation)
}

export function navigate(path: string, replace = false) {
  if (replace) {
    window.history.replaceState(null, '', path)
  } else {
    window.history.pushState(null, '', path)
  }

  // A API de histórico só dispara popstate automaticamente ao voltar ou avançar.
  window.dispatchEvent(new PopStateEvent('popstate'))
}
