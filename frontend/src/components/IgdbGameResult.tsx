import type { IgdbGame } from '../api/igdb.ts'
import { platformLabel } from '../library/platform.ts'
import { GameCover } from './GameCover.tsx'

export function IgdbGameResult({ game }: { game: IgdbGame }) {
  const platformNames = game.platforms?.map(({ name }) => name).join(', ')
  const eligibleNames = game.eligiblePlatforms?.map(({ name }) => platformLabel(name)).join(', ')

  return (
    <>
      <GameCover url={game.coverUrl} />
      <span className="catalog-result-details">
        <strong>{game.title}{game.releaseYear && ` (${game.releaseYear})`}</strong>
        {platformNames && <span>Plataformas na IGDB: {platformNames}</span>}
        {eligibleNames && <span>Disponível no GameDex em {eligibleNames}</span>}
        {game.eligiblePlatforms?.length === 0 && <span>Nenhuma plataforma disponível para adicionar este jogo.</span>}
        {!game.eligiblePlatforms && <span>As plataformas elegíveis ainda não foram informadas.</span>}
      </span>
    </>
  )
}
