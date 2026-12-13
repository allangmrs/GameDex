# GameDex

O GameDex é uma biblioteca pessoal para quem joga em mais de uma plataforma. Cada jogador reúne seus jogos em um só lugar e acompanha o progresso de cada versão. Por exemplo, pode marcar *Celeste* como **Zerado** no Nintendo Switch e **Jogando** na Steam.

Projeto final de **XDES03 — Programação Web**, da Universidade Federal de Itajubá (UNIFEI).

## O que o jogador pode fazer

- **Criar uma conta e acessar a biblioteca privada.** O cadastro pede nome de usuário, e-mail, senha e confirmação. O login usa nome de usuário e senha.
- **Adicionar jogos por título.** O jogador pode aproveitar um jogo do catálogo compartilhado, consultar a IGDB ou cadastrar um título manualmente.
- **Registrar o progresso por plataforma.** Os cinco status são **Nunca jogado**, **Backlog**, **Jogando**, **Zerado** e **100%**. Cada conta pode ter uma entrada por combinação de jogo e plataforma.
- **Encontrar o que jogar.** A biblioteca combina filtros de título, plataforma e status. A lista começa pelas adições mais recentes e permite ordenar por título ou status e inverter a ordem.
- **Atualizar ou remover uma entrada.** O jogador pode alterar o status ou confirmar a remoção de uma versão. As entradas das outras plataformas e o título no catálogo compartilhado são preservados.

## Como um jogo entra na biblioteca

1. Em **Adicionar novo jogo**, pesquise um título, como *Celeste*. O GameDex consulta primeiro o catálogo local. Se a busca vier vazia, consulta automaticamente a IGDB. Com resultados locais, **Buscar também na IGDB** permite ampliar a busca.
2. Selecione o jogo e escolha a plataforma e o status. Para títulos vinculados à IGDB, as opções correspondem às plataformas desse jogo que o GameDex reconhece. Ao salvar, o sistema cria ou reaproveita o título no catálogo e associa a entrada à sua conta.
3. Se o jogo que você procura não aparecer, use o cadastro manual. O título pode ser editado e qualquer plataforma cadastrada pode ser escolhida. Se já existir um título idêntico, a tela permite reutilizar o registro ou criar um jogo homônimo.
4. Após a confirmação, o GameDex volta para **Minha biblioteca** com os filtros e a ordenação anteriores. Se a nova entrada estiver fora dos filtros ativos, use **Limpar filtros** para encontrá-la.

## Tecnologias e arquitetura

| Camada | Tecnologias e versões de referência |
| --- | --- |
| Ambiente | Node.js 26.12.0 e npm 11.20.0 |
| Frontend | React e React DOM 19.3.1, TypeScript 6.0.3, Vite 8.4.1 e Zod 4.6.7 |
| Backend | Express 5.3.0, TypeScript 7.0.2, Zod 4.6.7, Argon2 0.45.2 e jsonwebtoken 9.0.3 |
| Persistência | PostgreSQL 16, Prisma CLI, Prisma Client e adaptador PostgreSQL 7.10.1 |
| Catálogo externo | IGDB API v4, com autenticação de aplicação pela Twitch |

O frontend React envia requisições HTTP para `/api`. Em desenvolvimento, o proxy do Vite retira esse prefixo e encaminha a chamada ao Express. No login, o backend confere a senha com Argon2 e emite um JWT. O navegador guarda a sessão em `sessionStorage` e usa o cabeçalho `Authorization: Bearer <token>` nas chamadas privadas.

Ao adicionar um jogo, a rota `POST /library` verifica o token. O controller valida os dados, e o service usa o Prisma para gravar no PostgreSQL. A tabela `Game` guarda o título compartilhado, enquanto `LibraryEntry` liga usuário, jogo, plataforma e status. Nas buscas externas, somente o backend usa as credenciais da Twitch para consultar a IGDB.

## Executar localmente

### 1. Preparar o ambiente

Tenha o nvm e o PostgreSQL disponíveis. Com o PostgreSQL em execução, prepare um banco vazio e um usuário com permissão para criar tabelas nele. Na raiz do repositório, selecione a versão do Node indicada no [arquivo .nvmrc](.nvmrc).

```bash
nvm install
nvm use
```

### 2. Configurar o backend e a IGDB

Crie `backend/.env` e substitua os valores de exemplo. Ajuste usuário, senha, host, porta e nome do banco de acordo com a sua instalação.

```dotenv
DATABASE_URL="postgresql://dev_games:SENHA_DO_BANCO@localhost:5432/biblioteca_games"
JWT_SECRET="SUBSTITUA_POR_UM_SEGREDO_ALEATORIO"
IGDB_CLIENT_ID="SEU_CLIENT_ID"
IGDB_CLIENT_SECRET="SEU_CLIENT_SECRET"
```

Para habilitar a busca externa, entre no console da Twitch, registre uma aplicação e gere um **Client Secret**. Copie o **Client ID** e o segredo para as variáveis `IGDB_*` acima. Mantenha o arquivo no backend. Conta, biblioteca e cadastro manual também funcionam sem as credenciais da IGDB.

[Registrar aplicação na Twitch](https://dev.twitch.tv/console/apps/create) · [Guia de acesso à API da IGDB](https://api-docs.igdb.com/#account-creation)

### 3. Iniciar a API e a interface

No primeiro terminal, a partir da raiz, instale as dependências do backend, gere o cliente Prisma, aplique as migrations e inicie a API.

```bash
cd backend
npm ci
npx prisma generate --config ./prisma7.config.ts
npx prisma migrate deploy --config ./prisma7.config.ts
npm run dev
```

A API escuta na porta `3000`. Para conferir se o Express iniciou, abra a [rota de teste](http://localhost:3000/teste).

Em outro terminal, também a partir da raiz, inicie o frontend.

```bash
nvm use
cd frontend
npm ci
npm run dev
```

Abra a URL exibida pelo Vite, normalmente [http://localhost:5173](http://localhost:5173). Crie uma conta, faça login e adicione um jogo. Recarregue a biblioteca para conferir a persistência.

### 4. Conferir usuários e jogos no PostgreSQL

Com os nomes do exemplo acima, o comando a seguir solicita a senha do banco, lista as tabelas e mostra os dez usuários e jogos de maior ID. Um jogo cadastrado manualmente tem `igdbId` nulo.

```bash
psql -h localhost -p 5432 -U dev_games -d biblioteca_games -W \
  -c '\dt' \
  -c 'SELECT id, username FROM public."User" ORDER BY id DESC LIMIT 10;' \
  -c 'SELECT id, title, "igdbId" FROM public."Game" ORDER BY id DESC LIMIT 10;'
```

## Capturas de tela

| Cadastro de conta | Login |
| --- | --- |
| ![Formulário de criação de conta](docs/screenshots/cadastro.png) | ![Acesso com nome de usuário e senha](docs/screenshots/login.png) |

**Minha biblioteca** · Filtros por título, plataforma e status e controles de ordenação.

![Biblioteca de jogos com filtros e ordenação](docs/screenshots/biblioteca-filtros.png)

**Busca na IGDB** · Resultados externos para selecionar um jogo.

![Resultados da busca de jogos na IGDB](docs/screenshots/busca-igdb.png)

**Cadastro manual** · Inclusão de um título com plataforma e status escolhidos pelo jogador.

![Formulário de cadastro manual de um jogo](docs/screenshots/cadastro-manual.png)

## Desenvolvimento e documentação

A dupla desenvolve em branches de funcionalidade e integra as mudanças em `develop` por pull request. O frontend e o backend têm dependências e arquivos de lock próprios. Para validar o frontend, execute na raiz:

```bash
npm --prefix frontend run lint
npm --prefix frontend run build
```

- [Contrato da API — rotas, autenticação, entradas e respostas](docs/api.md)
- [Guia da interface — telas, estados, filtros e interação](docs/ui.md)

## Desenvolvedores

| Integrante | Responsabilidade | GitHub |
| --- | --- | --- |
| João Otávio | Frontend | [jOtavioz](https://github.com/jOtavioz) |
| Allan Guimarães | Backend | [allangmrs](https://github.com/allangmrs) |
