import type { Request, Response } from "express";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client.ts";
import { LibraryStatus } from "../generated/prisma/enums.ts";
import { resolveIgdbGame } from "../services/gameService.ts";
import * as libraryService from "../services/libraryService.ts";

const gameIdentifierSchema = z.int().positive().max(2_147_483_647);

const addEntrySchema = z.object({
  gameId: gameIdentifierSchema.optional(),
  igdbId: gameIdentifierSchema.optional(),
  platformId: z.int().positive().max(2_147_483_647),
  status: z.enum(LibraryStatus).optional(),
}).refine(
  ({ gameId, igdbId }) => (gameId === undefined) !== (igdbId === undefined),
  {
    path: ["identificador"],
    message: "Envie exatamente um identificador: gameId ou igdbId.",
  },
);

export async function addEntry(req: Request, res: Response) {
  const result = addEntrySchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      mensagem: "Confira os dados da entrada.",
      erros: z.flattenError(result.error).fieldErrors,
    });
  }

  const userId = res.locals.userId;
  const { igdbId, platformId, status } = result.data;
  let gameId = result.data.gameId;

  if (igdbId !== undefined) {
    const game = await resolveIgdbGame(igdbId);

    if (game.status === "not_found") {
      return res.status(404).json({ mensagem: "Jogo não encontrado na IGDB." });
    }

    if (game.status === "unavailable") {
      return res.status(503).json({ mensagem: "A IGDB está indisponível. Tente novamente mais tarde." });
    }

    gameId = game.gameId;
  }

  if (gameId === undefined) {
    throw new Error("O ID local do jogo não foi resolvido.");
  }

  try {
    const entry = await libraryService.addEntry(userId, { gameId, platformId, status });

    if (entry === "platform_not_found") {
      return res.status(404).json({ mensagem: "Plataforma não encontrada." });
    }

    if (!entry) {
      return res.status(404).json({ mensagem: "Jogo não encontrado." });
    }

    return res.status(201).json(entry);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        mensagem: "Este jogo já está na sua biblioteca nessa plataforma.",
      });
    }

    throw error;
  }
}

export async function listEntries(_req: Request, res: Response) {
  const entries = await libraryService.listEntries(res.locals.userId);
  return res.status(200).json(entries);
}

const entryIdSchema = z.string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.int().positive().max(2_147_483_647));

const updateEntryStatusSchema = z.object({
  status: z.enum(LibraryStatus),
});

export async function updateEntryStatus(req: Request, res: Response) {
  const id = entryIdSchema.safeParse(req.params.id);
  const body = updateEntryStatusSchema.safeParse(req.body);

  if (!id.success || !body.success) {
    return res.status(400).json({
      mensagem: "Informe um ID de entrada e um status válidos.",
    });
  }

  const updated = await libraryService.updateEntryStatus(
    res.locals.userId,
    id.data,
    body.data.status,
  );

  if (!updated) {
    return res.status(404).json({ mensagem: "Entrada não encontrada." });
  }

  return res.status(204).end();
}

export async function deleteEntry(req: Request, res: Response) {
  const id = entryIdSchema.safeParse(req.params.id);

  if (!id.success) {
    return res.status(400).json({ mensagem: "Informe um ID de entrada válido." });
  }

  const deleted = await libraryService.deleteEntry(res.locals.userId, id.data);

  if (!deleted) {
    return res.status(404).json({ mensagem: "Entrada não encontrada." });
  }

  return res.status(204).end();
}
