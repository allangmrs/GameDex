import type { Request, Response } from "express";
import { z } from "zod";
import * as authService from "../services/authService.ts";
import { Prisma } from "../generated/prisma/client.ts";

const requiredText = (message: string) =>
  z.string({ error: message }).trim().min(1, message);
const password = z
  .string({ error: "Informe a senha." })
  .min(4, "Use pelo menos 4 caracteres.")
  .refine((value) => value.trim().length > 0, "Informe uma senha.");

const registerSchema = z
  .object({
    username: requiredText("Informe o nome de usuário."),
    email: requiredText("Informe o e-mail.").pipe(
      z.email("Informe um e-mail válido."),
    ),
    password,
    confirmPassword: password,
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "A confirmação precisa ser igual à senha.",
  });

export async function register(req: Request, res: Response) {
  const result = registerSchema.safeParse(req.body);

  if (!result.success) {
    const { fieldErrors, formErrors } = z.flattenError(result.error);
    return res.status(400).json({
      mensagem: "Confira os dados do cadastro.",
      erros: fieldErrors,
      errosGerais: formErrors,
    });
  }

  const { username, email, password } = result.data;

  try {
    const user = await authService.register({ username, email, password });
    return res.status(201).json(user);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return res.status(409).json({
        mensagem: "Nome de usuário ou e-mail já cadastrado.",
      });
    }

    throw error;
  }
}

const loginSchema = z.object({
  username: z.string().trim().min(1, "Informe o nome de usuário."),
  password: z.string().min(1, "Informe a senha."),
});

export async function login(req: Request, res: Response) {
  const result = loginSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      mensagem: "Informe o nome de usuário e a senha.",
    });
  }

  const user = await authService.authenticate(result.data);

  if (!user) {
    return res.status(401).json({
      mensagem: "Usuário ou senha inválidos.",
    });
  }

  const token = authService.issueAccessToken(user.id);
  return res.status(200).json({ user, token });
}
