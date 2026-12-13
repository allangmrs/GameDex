# API do GameDex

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
{ "username": "user", "password": "abcd1234" }
```

Credenciais válidas retornam `200 OK` com `{ user, token }`. Campos inválidos retornam `400`. Se as credenciais falharem, a API retorna `401` com `{"mensagem":"Usuário ou senha inválidos."}`.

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

Antes de chamar esta rota no cadastro manual da interface, consulte `GET /games/exact` com o título final. Se houver correspondências, o usuário pode reutilizar um `gameId` ou confirmar a criação de outro jogo com o mesmo título. O catálogo permite homônimos e a verificação da interface ocorre em uma requisição separada da criação.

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

A resposta é `200 OK` com até 20 jogos ordenados por título, com desempate pelo ID local. Se nenhum jogo corresponder, retorna `[]`. A consulta lê o catálogo compartilhado no PostgreSQL, inclusive jogos já importados. A busca externa é uma ação separada.

Na Entrega 3, cada resultado contém `id`, `title`, `igdbId` e `eligiblePlatforms` para que o frontend saiba quais opções oferecer ao selecionar o jogo.

```json
[
  { "id": 2, "title": "Celeste", "igdbId": null, "eligiblePlatforms": null },
  {
    "id": 7, "title": "Celeste", "igdbId": 26226,
    "eligiblePlatforms": [{ "id": 1, "name": "PC" }, { "id": 2, "name": "Nintendo Switch" }]
  }
]
```

Os IDs nos exemplos são ilustrativos. Dois registros podem ter o mesmo título. Em ambos os casos, envie o `id` do resultado como `gameId` para `POST /library`.

| Resultado local | Opções de plataforma |
| --- | --- |
| Manual (`igdbId: null`) | `eligiblePlatforms: null` indica que a escolha é livre dentro do catálogo de `GET /platforms`. Para um novo jogo manual, crie o título com `POST /games` e use o `id` retornado. |
| Vinculado (`igdbId` inteiro) | Ofereça apenas as opções de `eligiblePlatforms`, com o mesmo formato e mapeamento da busca externa. Uma lista vazia indica que nenhuma plataforma é elegível e impede a inclusão por esse resultado. |

| Status | Quando ocorre |
| --- | --- |
| `400 Bad Request` | O parâmetro `search` está ausente, é inválido ou fica fora do limite de 1 a 100 caracteres. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |
| `503 Service Unavailable` | A IGDB ficou indisponível ao consultar as plataformas dos jogos vinculados encontrados. |

## GET /games/exact?title=Celeste

Busca o título inteiro no catálogo compartilhado, incluindo registros manuais e vinculados. Envie `Authorization: Bearer <token>` e um único `title` com texto. A comparação ignora maiúsculas, minúsculas e espaços nas pontas. A consulta usa o PostgreSQL e retorna todas as correspondências em ordem de ID, sem chamar a IGDB.

```json
[
  { "id": 2, "title": "Celeste", "igdbId": null },
  { "id": 7, "title": "Celeste", "igdbId": 26226 }
]
```

| Status | Quando ocorre |
| --- | --- |
| `200 OK` | A consulta retorna a lista de correspondências ou `[]`. |
| `400 Bad Request` | `title` está ausente, vazio ou é inválido. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |

## GET /games/:id

Carrega um jogo pelo ID local com `id`, `title`, `igdbId` e `eligiblePlatforms`, no mesmo formato de um resultado de `GET /games?search=...`. Envie `Authorization: Bearer <token>`. Use esta rota ao escolher reaproveitar um jogo vinculado encontrado pela busca exata. Para um jogo manual, o próprio `id` do resultado exato já pode ser usado como `gameId`, com uma plataforma de `GET /platforms`.

| Status | Quando ocorre |
| --- | --- |
| `200 OK` | O jogo foi encontrado. |
| `400 Bad Request` | O ID é inválido. |
| `401 Unauthorized` | O token está ausente, é inválido ou expirou. |
| `404 Not Found` | O jogo não existe no catálogo. |
| `503 Service Unavailable` | A IGDB ficou indisponível ao consultar as plataformas de um jogo vinculado. |

## Entrega 3 — Integração com a IGDB

Todas as rotas desta seção exigem `Authorization: Bearer <token>`. A busca retorna metadados e plataformas elegíveis. A inclusão valida a plataforma selecionada e a biblioteca usa a chave única composta por usuário, jogo e plataforma.

### GET /platforms

Lista o catálogo de plataformas do GameDex. Retorna `200 OK` com objetos ordenados por nome e depois por ID, ou `[]` quando o catálogo está vazio. Retorna `401 Unauthorized` se o token estiver ausente, for inválido ou estiver expirado.

```json
[
  { "id": 3, "name": "Nintendo 64" },
  { "id": 2, "name": "Nintendo Switch" },
  { "id": 1, "name": "PC" }
]
```

No cadastro manual, o seletor usa esse catálogo completo. A interface exibe a opção local `PC` como **Steam** e envia seu `id` numérico como `platformId`. O mesmo rótulo vale para as opções elegíveis e para a biblioteca.

### GET /games/igdb?search=celeste

Busca jogos na IGDB sem gravar no catálogo local. Envie um único parâmetro `search` com 1 a 100 caracteres após remover os espaços nas pontas. A resposta contém até 20 resultados na ordem da IGDB.

Exemplo ilustrativo de `200 OK` no contrato acordado:

```json
[
  {
    "igdbId": 26226,
    "title": "Celeste",
    "coverUrl": "https://images.igdb.com/igdb/image/upload/t_cover_big/cob9dh.jpg",
    "releaseYear": 2018,
    "platforms": [
      { "igdbId": 6, "name": "PC (Microsoft Windows)" },
      { "igdbId": 130, "name": "Nintendo Switch" },
      { "igdbId": 48, "name": "PlayStation 4" }
    ],
    "eligiblePlatforms": [{ "id": 2, "name": "Nintendo Switch" }, { "id": 1, "name": "PC" }, { "id": 4, "name": "PlayStation 4" }]
  }
]
```

Use `title`, `coverUrl` (URL HTTPS ou `null`) e `releaseYear` (ano UTC do primeiro lançamento ou `null`) para identificar a edição. `platforms` lista as plataformas informadas pela IGDB como pares `{igdbId, name}`. O backend calcula `eligiblePlatforms` cruzando essas plataformas com o catálogo local pelo mapeamento de IDs. Por exemplo, Windows na IGDB corresponde a PC no catálogo do GameDex. Cada opção elegível traz `{id, name}` locais, prontos para o seletor.

Se a IGDB não informar plataformas, as duas listas vêm vazias. Se informar plataformas mas nenhuma tiver correspondência local, apenas `eligiblePlatforms` vem vazia. O jogo continua visível nos resultados e a interface informa que não há plataforma disponível para adicioná-lo.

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

Pelo contrato da Entrega 3, o servidor também verifica a plataforma antes de criar a entrada. Um jogo manual aceita qualquer `platformId` existente. Um jogo vinculado aceita apenas um ID local de suas `eligiblePlatforms`, inclusive quando a requisição usa `gameId`. O backend determina o vínculo a partir do jogo e valida a escolha independentemente do filtro do frontend.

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
| `422 Unprocessable Entity` | A plataforma local existe, mas é incompatível com o jogo vinculado. A entrada não é criada. |
| `503 Service Unavailable` | Uma consulta necessária à IGDB para resolver o jogo ou verificar a elegibilidade falhou. A entrada não é criada e o usuário pode tentar novamente. |

Exemplo de erro de identificador:

```json
{
  "mensagem": "Confira os dados da entrada.",
  "erros": {
    "identificador": ["Envie exatamente um identificador: gameId ou igdbId."]
  }
}
```

No PostgreSQL, `Game.igdbId` é opcional e único. Na biblioteca, a chave de unicidade é `(userId, gameId, platformId)`. A migration converte códigos legados antes de criar o índice único. Bases antigas com entradas que convergem para o mesmo trio, como `PC` e `STEAM` do mesmo usuário e jogo, exigem reconciliação prévia para preservar o progresso e permitir a criação do índice. Enquanto houver entradas com `platformId: null`, a listagem usa o texto legado para exibição. Novas inclusões sempre exigem o ID local da plataforma.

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
5. Buscar o mesmo jogo pelo catálogo local e conferir que o resultado vinculado oferece as mesmas plataformas elegíveis. Para uma plataforma existente e incompatível, conferir `422` tanto com `gameId` quanto com `igdbId`.
6. Selecionar um jogo manual pela busca local, escolher uma plataforma do catálogo completo e confirmar a inclusão. Verificar que um resultado vinculado com `eligiblePlatforms: []` impede a inclusão na interface.
7. Conferir que uma busca externa sem correspondências retorna `200` com `[]` e que a indisponibilidade externa retorna `503`. Em ambos os casos, a busca no catálogo local e o cadastro de um jogo manual continuam disponíveis.
