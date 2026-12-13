import type { Request, Response } from "express";
import { prisma } from "../lib/prisma.ts";

export async function listPlatforms(_req: Request, res: Response) {
  const platforms = await prisma.platform.findMany({
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true },
  });

  return res.json(platforms);
}