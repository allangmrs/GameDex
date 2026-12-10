# API da Entrega 1

O Express atende em `http://localhost:3000`. No desenvolvimento, o frontend
envia requisições com o prefixo `/api` para o proxy do Vite, que remove esse
prefixo antes de encaminhá-las ao Express. Os exemplos abaixo usam os
caminhos do backend.

## POST /auth/register

Envie `Content-Type: application/json` e o corpo:

```json
{
  "username": "user",
  "email": "user@example.com",
  "password": "abcd1234",
  "confirmPassword": "abcd1234"
}
```

Todos os campos são obrigatórios. O e-mail deve ter formato válido. A senha
e a confirmação devem ter pelo menos quatro caracteres, conter algo além de
espaços e coincidir.

- **201 Created** devolve `{"id":1,"username":"jogador","email":"jogador@example.com"}`.
  O frontend encaminha para o login.
- **400 Bad Request** devolve erros de validação. O objeto `erros` agrupa
  mensagens por campo e `errosGerais` contém mensagens do formulário.
- **409 Conflict** devolve `{"mensagem":"Nome de usuário ou e-mail já cadastrado."}`.

Exemplo de resposta `400`:

```json
{
  "mensagem": "Confira os dados do cadastro.",
  "erros": { "confirmPassword": ["A confirmação precisa ser igual à senha."] },
  "errosGerais": []
}
```

## POST /auth/login

Envie `Content-Type: application/json` e o corpo:

```json
{ "mensagem": "Usuário ou senha inválidos." }
```

## POST /library

Adiciona à biblioteca do usuário autenticado um jogo do catálogo local. Para adicionar um resultado da busca externa, veja [POST /library com jogos da IGDB](#post-library-com-jogos-da-igdb).

Envie os cabeçalhos `Authorization: Bearer <token>` e `Content-Type: application/json`.

### Requisição

```json
{
  "gameId": 1,
  "platformId": 2,
  "status": "PLAYING"
}
```

`gameId` e `platformId` são inteiros positivos obrigatórios. Use o `id` retornado pelo `GET /platforms` como `platformId`. `status` é opcional e aceita `NEVER_PLAYED`, `BACKLOG`, `PLAYING`, `COMPLETED` ou `COMPLETED_100_PERCENT`. O padrão é `NEVER_PLAYED`.

### Resposta — 201 Created

```json
{
  "id": 12,
  "gameId": 1,
  "platformId": 2,
  "platform": "SWITCH",
  "status": "PLAYING"
}
```

| Status             | Quando ocorre                                                                   |
| ------------------ | ------------------------------------------------------------------------------- |
| `400 Bad Request`  | O corpo da requisição contém campos obrigatórios ausentes ou valores inválidos. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou.                                    |
| `404 Not Found`    | O jogo ou a plataforma informada não existe no catálogo.                       |
| `409 Conflict`     | O usuário já tem esse jogo na mesma plataforma.                                 |

## GET /library

Lista as entradas do usuário autenticado. Envie `Authorization: Bearer <token>`.

Em caso de sucesso, retorna `200 OK` com uma lista. Se a conta não tiver entradas, retorna `[]`.

```json
[
  {
    "id": 1,
    "gameId": 1,
    "platform": "SWITCH",
    "platformId": 2,
    "chosenPlatform": { "name": "Nintendo Switch" },
    "status": "PLAYING",
    "game": { "title": "Hades", "coverUrl": null }
  }
]
```

Use `platformId` para identificar a opção e `chosenPlatform.name` para exibir o nome. Em entradas antigas sem vínculo, `platformId` e `chosenPlatform` são `null`; nesse caso, a interface pode exibir o código legado em `platform`.

Retorna `401 Unauthorized` se o token estiver ausente, for inválido ou estiver expirado.

## PATCH /library/:id

Atualiza o status de uma entrada da biblioteca do usuário autenticado. O `:id` é o `id` da entrada retornado por `GET /library` e deve ser um inteiro positivo.

Envie `Authorization: Bearer <token>` e `Content-Type: application/json`.

### Requisição

```json
{"status":"COMPLETED"}
```

O campo `status` é obrigatório. Os valores aceitos são `NEVER_PLAYED`, `BACKLOG`, `PLAYING`, `COMPLETED` e `COMPLETED_100_PERCENT`.

| Status | Quando ocorre |
| --- | --- |
| `204 No Content` | O status foi atualizado. A resposta vem sem corpo. |
| `400 Bad Request` | O ID ou o status é inválido, ou o status está ausente. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |
| `404 Not Found` | A entrada não existe ou pertence a outra conta. |

## DELETE /library/:id

Remove uma entrada da biblioteca do usuário autenticado. Use o `id` da entrada retornado por `GET /library` e envie `Authorization: Bearer <token>`. A requisição usa apenas o ID na URL.

| Status | Quando ocorre |
| --- | --- |
| `204 No Content` | A entrada foi removida. A resposta vem sem corpo. |
| `400 Bad Request` | O ID é inválido. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |
| `404 Not Found` | A entrada não existe ou pertence a outra conta. |

## POST /games

Cadastra um jogo no catálogo. Envie `Authorization: Bearer <token>` e `Content-Type: application/json`.

### Requisição

```json
{"title":"Celeste"}
```

`title` é obrigatório e deve conter texto após a remoção dos espaços nas pontas.

### Resposta - 201 Created

```json
{"id":2,"title":"Celeste"}
```

Use o `id` retornado como `gameId` em `POST /library` para adicionar o jogo à biblioteca do usuário.

| Status | Quando ocorre |
| --- | --- |
| `400 Bad Request` | O título está ausente, vazio ou tem tipo inválido. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |

## GET /games?search=cele

Busca jogos do catálogo por parte do título, sem distinguir maiúsculas de minúsculas. Envie `Authorization: Bearer <token>` e um parâmetro `search` com 1 a 100 caracteres após a remoção dos espaços nas pontas.

A resposta é `200 OK` com até 20 jogos ordenados por título. Se nenhum jogo corresponder, retorna `[]`.

```json
[{"id":2,"title":"Celeste"}]
```

| Status | Quando ocorre |
| --- | --- |
| `400 Bad Request` | O parâmetro `search` está ausente, é inválido ou fica fora do limite de 1 a 100 caracteres. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |

## Entrega 3 — Integração com a IGDB

O React chama as rotas com o prefixo `/api` pelo proxy do Vite. Os caminhos abaixo são os do Express. Todas exigem `Authorization: Bearer <token>`.

### GET /games/igdb?search=celeste

Busca jogos na IGDB sem gravar no catálogo local. Envie um único parâmetro `search` com 1 a 100 caracteres após remover os espaços nas pontas. A resposta contém até 20 resultados na ordem da IGDB.

Exemplo ilustrativo de `200 OK`:

```json
[
  { "igdbId": 26226, "title": "Celeste", "coverUrl": "https://images.igdb.com/igdb/image/upload/t_cover_big/cob9dh.jpg" }
]
```

| Status | Quando ocorre |
| --- | --- |
| `200 OK` com `[]` | Nenhum resultado. O front mantém disponível o cadastro manual. |
| `400 Bad Request` | O termo está ausente ou é inválido. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |
| `503 Service Unavailable` | A busca externa está indisponível. O front pode oferecer uma nova tentativa. |

Os erros seguem `{ "mensagem": "..." }`. Defina `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET` no `backend/.env` e reinicie o backend após configurá-la. As telas que exibem dados da IGDB incluem um [link para a fonte](https://www.igdb.com/). Quando `coverUrl` for `null`, o front usa a capa padrão.

### POST /library com jogos da IGDB

O cadastro usa a mesma rota para as duas origens. Envie `Content-Type: application/json` e exatamente um identificador inteiro positivo.

| Origem | Exemplo de corpo |
| --- | --- |
| Catálogo local | `{"gameId":2,"platformId":2,"status":"PLAYING"}` |
| Resultado da IGDB | `{"igdbId":26226,"platformId":2,"status":"PLAYING"}` |

`platformId` é obrigatório e vem de `GET /platforms`. `status` é opcional, com padrão `NEVER_PLAYED`. Quando recebe `igdbId`, o servidor reutiliza o jogo do catálogo local se já foi salvo. Na primeira inclusão, consulta a IGDB para obter o título e a capa, quando disponível.

A resposta `201 Created` inclui `platformId` e também retorna o código legado em `platform` durante a transição:

```json
{ "id": 4, "gameId": 7, "platformId": 2, "platform": "SWITCH", "status": "PLAYING" }
```

`id` identifica a entrada usada para edição e remoção. `gameId` identifica o jogo no PostgreSQL. `igdbId` identifica o jogo na IGDB. Adicionar o mesmo jogo em outra plataforma gera outro `id` e reutiliza o `gameId`.

| Status | Quando ocorre |
| --- | --- |
| `400 Bad Request` | Campos inválidos. Se ambos os IDs forem enviados ou ambos estiverem ausentes, a orientação aparece em `erros.identificador`. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |
| `404 Not Found` | O jogo ou a plataforma não existe no catálogo, ou a IGDB confirmou que o `igdbId` não existe. |
| `409 Conflict` | A conta já tem o jogo na plataforma escolhida. |
| `503 Service Unavailable` | O servidor precisou consultar a IGDB para salvar e a consulta falhou. |

Exemplo de erro de identificador:

```json
{
  "mensagem": "Confira os dados da entrada.",
  "erros": {
    "identificador": ["Envie exatamente um identificador: gameId ou igdbId."]
  }
}
```

No PostgreSQL, `Game` ganha `igdbId` opcional e único e `coverUrl` opcional. A restrição permite reutilizar o mesmo jogo sob inclusões simultâneas. Jogos manuais continuam válidos e títulos iguais podem pertencer a jogos diferentes.

### GET /library com capas da IGDB

A resposta `200 OK` permanece uma lista. Cada objeto `game` passa a incluir `coverUrl`.

```json
[
  {
    "id": 4,
    "gameId": 7,
    "platform": "SWITCH",
    "platformId": 2,
    "chosenPlatform": { "name": "Nintendo Switch" },
    "status": "PLAYING",
    "game": { "title": "Celeste", "coverUrl": "https://images.igdb.com/igdb/image/upload/t_cover_big/cob9dh.jpg" }
  }
]
```

O front usa a capa padrão quando recebe `null`. Quando há uma URL, ela é recuperada do banco ao recarregar a página.

### Teste de aceite

1. Buscar *Celeste* na IGDB pela interface e adicionar o resultado no Nintendo Switch e no PC.
2. Conferir que as entradas têm IDs diferentes e compartilham o mesmo `gameId`.
3. Repetir a inclusão no Switch e confirmar a resposta `409`.
4. Recarregar a biblioteca e conferir o título e a capa, quando disponível.
