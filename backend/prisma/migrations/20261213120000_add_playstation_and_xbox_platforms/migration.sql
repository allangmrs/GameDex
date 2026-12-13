INSERT INTO "Platform" ("name", "igdbId")
VALUES
  ('PlayStation 4', 48),
  ('PlayStation 5', 167),
  ('Xbox One', 49),
  ('Xbox Series X|S', 169)
ON CONFLICT ("igdbId") DO NOTHING;
