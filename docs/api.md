# API da Entrega 1

O Express atende em `http://localhost:3000`. No desenvolvimento, o frontend
envia requisições com o prefixo `/api` para o proxy do Vite, que remove esse
prefixo antes de encaminhá-las ao Express. Os exemplos abaixo usam os
caminhos do backend.

## POST /auth/register

Envie `Content-Type: application/json` e o corpo:

```json
{
  "username": "jogador",
  "email": "jogador@example.com",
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
  "erros": {
    "confirmPassword": ["A confirmação precisa ser igual à senha."]
  },
  "errosGerais": []
}
```

## POST /auth/login

Envie `Content-Type: application/json` e o corpo:

```json
{"username":"jogador","password":"abcd1234"}
```

- **200 OK** devolve o usuário e um JWT com validade de uma hora.
- **400 Bad Request** devolve `{"mensagem":"Informe o nome de usuário e a senha."}`
  quando o corpo é inválido ou os campos obrigatórios estão vazios.
- **401 Unauthorized** devolve `{"mensagem":"Usuário ou senha inválidos."}`
  quando as credenciais não conferem.

Exemplo de resposta `200`:

```json
{"user":{"id":1,"username":"jogador"},"token":"<jwt>"}
```

## GET /library

Envie `Authorization: Bearer <jwt>`. A requisição não tem corpo.

- **200 OK** devolve `[]`. Nesta entrega a lista é vazia e a rota confirma
  o acesso privado. A listagem de jogos faz parte da Entrega 2.
- **401 Unauthorized** devolve `{"mensagem":"Informe o token de acesso."}`
  para cabeçalho ausente ou malformado. Um JWT inválido ou expirado recebe
  `{"mensagem":"Token inválido."}` ou
  `{"mensagem":"Token inválido ou expirado."}`.

O frontend consulta essa rota antes de exibir `/biblioteca`. Se o servidor
responder `401`, o frontend limpa a sessão da aba e volta ao login. O botão
**Sair** também limpa a sessão local. Um token já emitido continua válido no
servidor até expirar.
