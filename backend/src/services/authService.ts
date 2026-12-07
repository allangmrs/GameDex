import * as argon2 from "argon2";
import { prisma } from "../lib/prisma.ts";
import jwt from "jsonwebtoken";

type RegisterInput = {
  username: string;
  email: string;
  password: string;
};

export async function register({ username, email, password }: RegisterInput) {
  const passwordHash = await argon2.hash(password);

  return prisma.user.create({
    data: { username, email, passwordHash },
    select: { id: true, username: true, email: true },
  });
}

type LoginInput = {
  username: string;
  password: string;
};

export async function authenticate({ username, password }: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, passwordHash: true },
  });

  if (!user) return null;

  const passwordMatches = await argon2.verify(user.passwordHash, password);
  if (!passwordMatches) return null;

  return { id: user.id, username: user.username };
}

export function issueAccessToken(userId: number): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET não foi definida no ambiente.");
  }

  return jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: String(userId),
    expiresIn: "1h",
  });
}