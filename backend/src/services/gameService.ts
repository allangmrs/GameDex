import { prisma } from "../lib/prisma.ts";

export function createGame(title: string) {
  return prisma.game.create({
    data: { title },
    select: { id: true, title: true },
  });
}