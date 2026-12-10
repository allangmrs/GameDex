import { prisma } from "../lib/prisma.ts";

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
