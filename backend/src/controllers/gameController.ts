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