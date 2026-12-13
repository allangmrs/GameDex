import { prisma } from "../lib/prisma.ts";
import { getIgdbGameById, getIgdbGamesByIds, searchIgdbGames } from "./igdbService.ts";

async function listMappedPlatforms() {
  return prisma.platform.findMany({
    where: { igdbId: { not: null } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, igdbId: true },
  });
}

function eligiblePlatforms(
  externalPlatforms: { igdbId: number }[],
  localPlatforms: Awaited<ReturnType<typeof listMappedPlatforms>>,
) {
  const externalIds = new Set(externalPlatforms.map(({ igdbId }) => igdbId));
  return localPlatforms
    .filter(({ igdbId }) => igdbId !== null && externalIds.has(igdbId))
    .map(({ id, name }) => ({ id, name }));
}

export function createGame(title: string) {
  return prisma.game.create({
    data: { title },
    select: { id: true, title: true },
  });
}

type CatalogGame = { id: number; title: string; igdbId: number | null };
const catalogGameFields = { id: true, title: true, igdbId: true } as const;

export function findGamesByExactTitle(title: string) {
  return prisma.$queryRaw<CatalogGame[]>`
    SELECT "id", "title", "igdbId"
    FROM "Game"
    WHERE lower(btrim("title")) = lower(${title})
    ORDER BY "id"
  `;
}

export async function resolveIgdbGame(igdbId: number, platformIgdbId: number | null) {
  const result = await getIgdbGameById(igdbId);
  if (result.status !== "found") return result;

  if (!result.game.platforms.some((platform) => platform.igdbId === platformIgdbId)) {
    return { status: "incompatible_platform" } as const;
  }

  const { title, coverUrl } = result.game;
  const game = await prisma.game.upsert({
    where: { igdbId },
    create: { igdbId, title, coverUrl },
    update: { igdbId },
    select: { id: true },
  });
  return { status: "found", gameId: game.id } as const;
}

export async function searchGames(search: string) {
  const literalSearch = search.replace(/[\\%_]/g, "\\$&");

  const games = await prisma.game.findMany({
    where: {
      title: { contains: literalSearch, mode: "insensitive" },
    },
    orderBy: [{ title: "asc" }, { id: "asc" }],
    take: 20,
    select: catalogGameFields,
  });
  return withEligiblePlatforms(games);
}

export async function getCatalogGame(id: number) {
  const game = await prisma.game.findUnique({ where: { id }, select: catalogGameFields });
  if (!game) return { status: "not_found" } as const;

  const games = await withEligiblePlatforms([game]);
  if (games === null) return { status: "unavailable" } as const;
  return { status: "found", game: games[0] } as const;
}

async function withEligiblePlatforms(games: CatalogGame[]) {
  const linkedIds = games.flatMap(({ igdbId }) => igdbId === null ? [] : [igdbId]);
  if (linkedIds.length === 0) {
    return games.map((game) => ({ ...game, eligiblePlatforms: null }));
  }

  const externalGames = await getIgdbGamesByIds(linkedIds);
  if (externalGames === null) return null;

  const platformsByGame = new Map(externalGames.map((game) => [game.igdbId, game.platforms]));
  const localPlatforms = await listMappedPlatforms();
  return games.map((game) => ({
    ...game,
    eligiblePlatforms: game.igdbId === null
      ? null
      : eligiblePlatforms(platformsByGame.get(game.igdbId) ?? [], localPlatforms),
  }));
}

export async function searchExternalGames(search: string) {
  const games = await searchIgdbGames(search);
  if (games === null || games.length === 0) return games;

  const localPlatforms = await listMappedPlatforms();
  return games.map((game) => ({
    ...game,
    eligiblePlatforms: eligiblePlatforms(game.platforms, localPlatforms),
  }));
}
