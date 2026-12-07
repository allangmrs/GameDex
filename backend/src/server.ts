import express from "express";
import authRoutes from "./routes/authRoutes.ts";
import { requireAuth } from "./middlewares/requireAuth.ts";
import { addEntry } from "./controllers/libraryController.ts";

const app = express();
const port = 3000;

app.use(express.json());

app.use("/auth", authRoutes);

app.get("/teste", (_req, res) => {
  res.json({ mensagem: "A API da biblioteca está funcionando" });
});

app.get("/library", requireAuth, (_req, res) => {
  res.json([]);
});

app.post("/library", requireAuth, addEntry);

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});

