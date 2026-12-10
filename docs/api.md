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

Adiciona à biblioteca do usuário autenticado um jogo que já existe no catálogo.

Envie os cabeçalhos `Authorization: Bearer <token>` e `Content-Type: application/json`.

### Requisição

```json
{
  "gameId": 1,
  "platform": "SWITCH",
  "status": "PLAYING"
}
```

`gameId` deve ser um inteiro positivo. `platform` é obrigatória e será armazenada em maiúsculas, sem espaços nas pontas. `status` é opcional e aceita `NEVER_PLAYED`, `BACKLOG`, `PLAYING`, `COMPLETED` ou `COMPLETED_100_PERCENT`. O padrão é `NEVER_PLAYED`.

### Resposta — 201 Created

```json
{
  "id": 12,
  "gameId": 1,
  "platform": "SWITCH",
  "status": "PLAYING"
}
```

| Status             | Quando ocorre                                                                   |
| ------------------ | ------------------------------------------------------------------------------- |
| `400 Bad Request`  | O corpo da requisição contém campos obrigatórios ausentes ou valores inválidos. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou.                                    |
| `404 Not Found`    | O jogo informado não existe no catálogo.                                        |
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
    "status": "PLAYING",
    "game": { "title": "Hades" }
  }
]
```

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
