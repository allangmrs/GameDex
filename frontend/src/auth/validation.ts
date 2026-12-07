import { z } from 'zod'

const username = z.string().trim().min(1, 'Informe o nome de usuário.')

const password = z.string()
  .refine((value) => value.trim().length > 0, 'Informe a senha.')
  .min(4, 'Use pelo menos 4 caracteres.')

export const registerSchema = z.object({
  username,
  email: z.string().trim().min(1, 'Informe o e-mail.')
    .pipe(z.email('Informe um e-mail válido.')),
  password,
  confirmPassword: z.string()
    .refine((value) => value.trim().length > 0, 'Confirme a senha.')
    .min(4, 'Use pelo menos 4 caracteres.'),
}).refine((data) => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: 'A confirmação precisa ser igual à senha.',
})

export const loginSchema = z.object({ username, password })
