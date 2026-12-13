import { useState } from 'react'

export function GameCover({ url }: { url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (!url || failedUrl === url) {
    return <span className="game-cover game-cover-placeholder" aria-hidden="true">Sem capa</span>
  }

  return <img className="game-cover" src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} />
}
