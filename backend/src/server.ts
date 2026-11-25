import express from "express";

const app = express();
const port = 3000;

app.use(express.json());

app.get("/teste", (_req, res) => {
  res.json({ mensagem: "A API da biblioteca está funcionando" });
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});

