import type { LibraryStatus } from "../generated/prisma/client.ts";
import { prisma } from "../lib/prisma.ts";

type AddEntryInput = {
  gameId: number;
  platform: string;
  status?: LibraryStatus;
};

export async function addEntry(userId: number, input: AddEntryInput) {
  const game = await prisma.game.findUnique({
    where: { id: input.gameId },
    select: { id: true },
  });

  if (!game) return null;

  return prisma.libraryEntry.create({
    data: {
      userId,
      gameId: input.gameId,
      platform: input.platform.trim().toUpperCase(),
      status: input.status ?? "NEVER_PLAYED",
    },
    select: {
      id: true,
      gameId: true,
      platform: true,
      status: true,
    },
  });
}

export async function listEntries(userId: number) {
  return prisma.libraryEntry.findMany({
    where: { userId },
    orderBy: { id: "asc" },
    select: {
      id: true,
      gameId: true,
      platform: true,
      status: true,
      game: {
        select: { title: true, coverUrl: true },
      },
    },
  });
}

export async function updateEntryStatus(
  userId: number,
  entryId: number,
  status: LibraryStatus,
) {
  const { count } = await prisma.libraryEntry.updateMany({
    where: { id: entryId, userId },
    data: { status },
  });

  return count === 1;
}

export async function deleteEntry(userId: number, entryId: number) {
  const { count } = await prisma.libraryEntry.deleteMany({
    where: { id: entryId, userId },
  });

  return count === 1;
}
