BEGIN;

UPDATE "LibraryEntry" AS entry
SET "platformId" = platform."id"
FROM (VALUES
  ('STEAM', 6),
  ('PC', 6),
  ('SWITCH', 130),
  ('N64', 4)
) AS legacy("code", "igdbId")
JOIN "Platform" AS platform ON platform."igdbId" = legacy."igdbId"
WHERE entry."platformId" IS NULL
  AND UPPER(BTRIM(entry."platform")) = legacy."code";

CREATE UNIQUE INDEX "LibraryEntry_userId_gameId_platformId_key"
ON "LibraryEntry"("userId", "gameId", "platformId");

DROP INDEX "LibraryEntry_userId_gameId_platform_key";

COMMIT;
