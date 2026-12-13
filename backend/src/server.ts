import express from "express";
import authRoutes from "./routes/authRoutes.ts";
import { requireAuth } from "./middlewares/requireAuth.ts";
import {
  addEntry,
  deleteEntry,
  listEntries,
  updateEntryStatus,
} from "./controllers/libraryController.ts";
import { createGame, findGamesByExactTitle, getCatalogGame, searchExternalGames, searchGames } from "./controllers/gameController.ts";
import { listPlatforms } from "./controllers/platformController.ts";

const app = express();
const port = 3000;

app.use(express.json());

app.use("/auth", authRoutes);

app.get("/teste", (_req, res) => {
  res.json({ mensagem: "A API da biblioteca está funcionando" });
});

app.get("/library", requireAuth, listEntries);

app.post("/library", requireAuth, addEntry);

app.patch("/library/:id", requireAuth, updateEntryStatus);

app.delete("/library/:id", requireAuth, deleteEntry);

app.post("/games", requireAuth, createGame);
app.get("/games", requireAuth, searchGames);
app.get("/games/igdb", requireAuth, searchExternalGames);
app.get("/games/exact", requireAuth, findGamesByExactTitle);
app.get("/games/:id", requireAuth, getCatalogGame);

app.get("/platforms", requireAuth, listPlatforms);

app.listen(port, () => {
  console.log(`Servidor rodando em http://localhost:${port}`);
});

