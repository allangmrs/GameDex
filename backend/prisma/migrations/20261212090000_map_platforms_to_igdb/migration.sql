UPDATE "Platform" AS platform
SET "igdbId" = mapping."igdbId"
FROM (VALUES
  ('PC', 6),
  ('Nintendo Switch', 130),
  ('Nintendo 64', 4)
) AS mapping("name", "igdbId")
WHERE platform."name" = mapping."name"
  AND platform."igdbId" IS DISTINCT FROM mapping."igdbId";
