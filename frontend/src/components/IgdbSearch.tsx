import { igdbGameListSchema, searchIgdb } from '../api/igdb.ts'
import type { IgdbGame } from '../api/igdb.ts'
import { platformLabel } from '../library/platform.ts'
import { GameSearch } from './CatalogSearch.tsx'
import { GameCover } from './GameCover.tsx'

type IgdbSearchProps = {
  token: string
  selectedGame: IgdbGame | null
  disabled: boolean
  onSelect: (game: IgdbGame | null) => void
  onSessionExpired: () => void
}

function IgdbGameResult({ game }: { game: IgdbGame }) {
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

export function IgdbAttribution() {
  return <p className="catalog-feedback">Dados de jogos fornecidos pela <a href="https://www.igdb.com/">IGDB</a>.</p>
}

export function IgdbSearch(props: IgdbSearchProps) {
  return (
    <>
      <GameSearch
        {...props}
        heading="Buscar na IGDB"
        searchError="Não foi possível buscar jogos na IGDB. Tente novamente."
        unavailableError="A busca na IGDB está indisponível. Tente novamente mais tarde."
        searchGames={searchIgdb}
        gamesSchema={igdbGameListSchema}
        gameId={(game) => game.igdbId}
        renderResult={(game) => <IgdbGameResult game={game} />}
      />
      <IgdbAttribution />
    </>
  )
}
