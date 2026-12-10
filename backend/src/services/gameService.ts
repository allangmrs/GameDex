import { prisma } from "../lib/prisma.ts";
import { getIgdbGameById } from "./igdbService.ts";

export function createGame(title: string) {
  return prisma.game.create({
    data: { title },
    select: { id: true, title: true },
  });
}

export function searchGames(search: string) {
  const literalSearch = search.replace(/[\\%_]/g, "\\$&");

  return prisma.game.findMany({
    where: {
      title: { contains: literalSearch, mode: "insensitive" },
    },
    orderBy: [{ title: "asc" }, { id: "asc" }],
    take: 20,
    select: { id: true, title: true },
  });
}

export async function resolveIgdbGame(igdbId: number) {
  const existingGame = await prisma.game.findUnique({
    where: { igdbId },
    select: { id: true },
  });

  if (existingGame) {
    return { status: "found", gameId: existingGame.id } as const;
  }

  const result = await getIgdbGameById(igdbId);
  if (result.status !== "found") return result;

  const game = await prisma.game.upsert({
    where: { igdbId },
    update: { igdbId },
    create: {
      igdbId,
      title: result.game.title,
      coverUrl: result.game.coverUrl,
    },
    select: { id: true },
  });

  return { status: "found", gameId: game.id } as const;
}
