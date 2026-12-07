# Cadastro

`POST /auth/register` recebe JSON com o cabeçalho `Content-Type: application/json`.

```json
{"username":"user","email":"user@example.com","password":"abcd1234","confirmPassword":"abcd1234"}
```

Todos os campos são obrigatórios. A API valida o formato do e-mail e exige pelo menos quatro caracteres na senha e na confirmação. Os dois valores devem coincidir.

Com campos inválidos, a API responde `400`. Por exemplo, para uma confirmação diferente da senha:

```json
{"mensagem":"Confira os dados do cadastro.","erros":{"confirmPassword":["A confirmação precisa ser igual à senha."]},"errosGerais":[]}
```

A interface pode usar a primeira mensagem de cada campo e mostrar erros gerais junto ao formulário. Nesta etapa, dados válidos recebem `501` enquanto a persistência está em desenvolvimento.

## Login

`POST /auth/login` responde `401 Unauthorized` quando o usuário não existe ou a senha está incorreta.

```json
{"mensagem":"Usuário ou senha inválidos."}
```
