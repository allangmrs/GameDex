import type { Request, Response } from "express";
import { z } from "zod";
import * as gameService from "../services/gameService.ts";

const createGameSchema = z.object({
  title: z.string().trim().min(1),
});

export async function createGame(req: Request, res: Response) {
  const result = createGameSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({ mensagem: "Informe o título do jogo." });
  }

  const game = await gameService.createGame(result.data.title);
  return res.status(201).json(game);
}

const searchSchema = z.string().trim().min(1).max(100);

export async function searchGames(req: Request, res: Response) {
  const result = searchSchema.safeParse(req.query.search);

  if (!result.success) {
    return res.status(400).json({
      mensagem: "Informe um termo de busca com 1 a 100 caracteres.",
    });
  }

  const games = await gameService.searchGames(result.data);
  if (games === null) {
    return res.status(503).json({ mensagem: "Não foi possível consultar as plataformas na IGDB." });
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
