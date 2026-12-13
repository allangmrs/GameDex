import type { Request, Response } from "express";
import { z } from "zod";
import * as gameService from "../services/gameService.ts";

const titleSchema = z.string().trim().min(1);
const createGameSchema = z.object({ title: titleSchema });

export async function createGame(req: Request, res: Response) {
  const result = createGameSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ mensagem: "Informe o título do jogo." });
  }

  const game = await gameService.createGame(result.data.title);
  return res.status(201).json(game);
}

const searchSchema = z.string().trim().min(1).max(100);
const platformLookupError = "Não foi possível consultar as plataformas na IGDB.";

export async function findGamesByExactTitle(req: Request, res: Response) {
  const result = titleSchema.safeParse(req.query.title);
  if (!result.success) {
    return res.status(400).json({ mensagem: "Informe o título do jogo." });
  }

  const games = await gameService.findGamesByExactTitle(result.data);
  return res.status(200).json(games);
}

export async function getCatalogGame(req: Request, res: Response) {
  const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int32().positive())
    .safeParse(req.params.id);
  if (!id.success) {
    return res.status(400).json({ mensagem: "Informe um ID de jogo válido." });
  }

  const result = await gameService.getCatalogGame(id.data);
  if (result.status === "not_found") {
    return res.status(404).json({ mensagem: "Jogo não encontrado no catálogo." });
  }
  if (result.status === "unavailable") {
    return res.status(503).json({ mensagem: platformLookupError });
  }
  return res.status(200).json(result.game);
}

export async function searchGames(req: Request, res: Response) {
  const result = searchSchema.safeParse(req.query.search);

  if (!result.success) {
    return res.status(400).json({
      mensagem: "Informe um termo de busca com 1 a 100 caracteres.",
    });
  }

  const games = await gameService.searchGames(result.data);
  if (games === null) {
    return res.status(503).json({ mensagem: platformLookupError });
  }
  return res.status(200).json(games);
}

export async function searchExternalGames(req: Request, res: Response) {
  const result = searchSchema.safeParse(req.query.search);
  if (!result.success) {
    return res.status(400).json({
      mensagem: "Informe um termo de busca com 1 a 100 caracteres.",
    });
  }

  const games = await gameService.searchExternalGames(result.data);
  if (games === null) {
    return res.status(503).json({
      mensagem: "A busca na IGDB está indisponível. Tente novamente mais tarde.",
    });
  }

  return res.status(200).json(games);
}
