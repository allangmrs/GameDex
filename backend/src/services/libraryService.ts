import type { LibraryStatus } from "../generated/prisma/client.ts";
import { prisma } from "../lib/prisma.ts";
import { resolveIgdbGame } from "./gameService.ts";

type AddEntryInput = {
  gameId?: number;
  igdbId?: number;
  platformId: number;
  status?: LibraryStatus;
};

const legacyPlatformByName = new Map([
  ["PC", "STEAM"],
  ["Nintendo Switch", "SWITCH"],
  ["Nintendo 64", "N64"],
]);

export async function addEntry(userId: number, input: AddEntryInput) {
  const platform = await prisma.platform.findUnique({
    where: { id: input.platformId },
    select: { name: true, igdbId: true },
  });

  if (!platform) return "platform_not_found" as const;

  let gameId = input.gameId;
  let igdbId = input.igdbId;
  if (gameId !== undefined) {
    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { igdbId: true },
    });
    if (!game) return "game_not_found" as const;
    igdbId = game.igdbId ?? undefined;
  }

  if (igdbId !== undefined) {
    const result = await resolveIgdbGame(igdbId, platform.igdbId);
    if (result.status !== "found") return result.status;
    gameId = result.gameId;
  }

  if (gameId === undefined) throw new Error("O ID local do jogo não foi resolvido.");

  return prisma.libraryEntry.create({
    data: {
      userId,
      gameId,
      platformId: input.platformId,
      platform: legacyPlatformByName.get(platform.name) ?? platform.name.toUpperCase(),
      status: input.status ?? "NEVER_PLAYED",
    },
    select: {
      id: true,
      gameId: true,
      platform: true,
      platformId: true,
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
      platformId: true,
      chosenPlatform: {
        select: { name: true },
      },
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
