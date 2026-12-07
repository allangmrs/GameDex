import express from "express";
import authRoutes from "./routes/authRoutes.ts";

const app = express();
const port = 3000;

app.use(express.json());

app.use("/auth", authRoutes);

app.get("/teste", (_req, res) => {
  res.json({ mensagem: "A API da biblioteca está funcionando" });
});

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});

