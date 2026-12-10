-- AlterTable
ALTER TABLE "LibraryEntry" ADD COLUMN     "platformId" INTEGER;

-- AddForeignKey
ALTER TABLE "LibraryEntry" ADD CONSTRAINT "LibraryEntry_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "LibraryEntry" AS entry
SET "platformId" = platform."id"
FROM "Platform" AS platform
WHERE entry."platformId" IS NULL
  AND platform."name" = CASE entry."platform"
    WHEN 'STEAM' THEN 'PC'
    WHEN 'SWITCH' THEN 'Nintendo Switch'
    WHEN 'N64' THEN 'Nintendo 64'
  END;