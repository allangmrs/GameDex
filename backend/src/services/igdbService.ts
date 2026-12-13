import { z } from "zod";

const resultLimit = 20;
const requestTimeout = 5000;
const gameFields = "name, cover.image_id, first_release_date, platforms.name";
const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.int().positive(),
});
const gamesSchema = z.array(
  z.object({
    id: z.int().positive().max(2_147_483_647),
    name: z.string().trim().min(1),
    cover: z.object({ image_id: z.string().regex(/^[a-z0-9]+$/i) }).nullish(),
    first_release_date: z.int().nullish(),
    platforms: z.array(z.object({
      id: z.int().positive().max(2_147_483_647),
      name: z.string().trim().min(1),
    })).nullish(),
  }),
);

let cachedToken: { value: string; expiresAt: number } | undefined;

async function getAccessToken(clientId: string, clientSecret: string) {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.value;
  }

  const response = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
    signal: AbortSignal.timeout(requestTimeout),
  });
  if (!response.ok) return null;

  const token = tokenSchema.parse(await response.json());
  cachedToken = {
    value: token.access_token,
    expiresAt: Date.now() + (token.expires_in - 30) * 1000,
  };
  return cachedToken.value;
}

async function queryIgdbGames(query: string) {
  const clientId = process.env.IGDB_CLIENT_ID?.trim();
  const clientSecret = process.env.IGDB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;

  try {
    const token = await getAccessToken(clientId, clientSecret);
    if (!token) return null;

    const response = await fetch("https://api.igdb.com/v4/games", {
      method: "POST",
      headers: {
        "Client-ID": clientId,
        Authorization: `Bearer ${token}`,
        "Content-Type": "text/plain",
      },
      body: query,
      signal: AbortSignal.timeout(requestTimeout),
    });

    if (response.status === 401 && cachedToken?.value === token) {
      cachedToken = undefined;
    }
    if (!response.ok) return null;

    const games = gamesSchema.parse(await response.json());
    return games.map((game) => ({
      igdbId: game.id,
      title: game.name,
      releaseYear: game.first_release_date == null
        ? null
        : new Date(game.first_release_date * 1000).getUTCFullYear(),
      platforms: (game.platforms ?? []).map(({ id, name }) => ({ igdbId: id, name })),
      coverUrl: game.cover
        ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${game.cover.image_id}.jpg`
        : null,
    }));
  } catch {
    return null;
  }
}

export async function searchIgdbGames(search: string) {
  const searchLiteral = JSON.stringify(search);
  const games = await queryIgdbGames(
    `search ${searchLiteral}; fields ${gameFields}; limit ${resultLimit};`,
  );

  return games === null ? null : games.slice(0, resultLimit);
}

export function getIgdbGamesByIds(ids: number[]) {
  return queryIgdbGames(
    `fields ${gameFields}; where id = (${ids.join(",")}); limit ${ids.length};`,
  );
}

export async function getIgdbGameById(igdbId: number) {
  if (!Number.isSafeInteger(igdbId) || igdbId < 1 || igdbId > 2_147_483_647) {
    throw new RangeError("O ID da IGDB deve ser um inteiro positivo de 32 bits.");
  }

  const games = await queryIgdbGames(
    `fields ${gameFields}; where id = ${igdbId}; limit 1;`,
  );

  if (games === null) return { status: "unavailable" } as const;

  const game = games[0];
  if (!game) return { status: "not_found" } as const;

  return { status: "found", game } as const;
}
