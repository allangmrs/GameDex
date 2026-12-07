# Biblioteca de games

Projeto final de Programação Web da UNIFEI. A aplicação permite que cada jogador organize seus jogos por plataforma e acompanhe seu progresso.

## Conta e acesso privado

O frontend usa React, TypeScript, Vite e Zod. A API usa Express, Prisma e PostgreSQL,
com senhas protegidas por Argon2 e autenticação por JWT.

Para rodar localmente, inicie o PostgreSQL e preencha o `backend/.env` com a
`DATABASE_URL` do banco local e um `JWT_SECRET` próprio. A partir da raiz, abra um
terminal para a API:

```bash
cd backend
npm ci
npx prisma generate --config ./prisma7.config.ts
npx prisma migrate deploy --config ./prisma7.config.ts
npm run dev
```

Em outro terminal, também a partir da raiz:

```bash
cd frontend
npm ci
npm run dev
```

Abra a URL informada pelo Vite. Crie uma conta, entre, recarregue a biblioteca e
clique em **Sair**. O acesso direto a `/biblioteca` sem sessão deve levar ao login.
O [contrato da API](docs/api.md) descreve os campos, status e respostas de cada rota.
