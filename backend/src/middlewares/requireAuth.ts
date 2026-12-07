import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.get("Authorization");
  const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1];

  if (!token) {
    return res.status(401).json({ mensagem: "Informe o token de acesso." });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET não foi definida no ambiente.");
  }

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });

    if (typeof payload === "string" || typeof payload.sub !== "string") {
      return res.status(401).json({ mensagem: "Token inválido." });
    }

    const userId = Number(payload.sub);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(401).json({ mensagem: "Token inválido." });
    }

    res.locals.userId = userId;
  } catch {
    return res.status(401).json({ mensagem: "Token inválido ou expirado." });
  }

  next();
}