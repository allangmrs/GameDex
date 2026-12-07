import * as argon2 from "argon2";
import { prisma } from "../lib/prisma.ts";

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
