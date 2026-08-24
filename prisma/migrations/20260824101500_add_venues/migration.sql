CREATE TABLE "Venue" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "mapsUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Venue_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Event" ADD COLUMN "venueId" TEXT;
ALTER TABLE "Event" ADD COLUMN "locationUrl" TEXT;

INSERT INTO "Venue" ("id", "groupId", "name", "createdAt", "updatedAt")
SELECT
    'venue_' || md5("groupId" || ':' || "location"),
    "groupId",
    "location",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Event"
WHERE "location" IS NOT NULL AND length(trim("location")) > 0
GROUP BY "groupId", "location";

UPDATE "Event"
SET "venueId" = 'venue_' || md5("groupId" || ':' || "location")
WHERE "venueId" IS NULL AND "location" IS NOT NULL AND length(trim("location")) > 0;

CREATE UNIQUE INDEX "Venue_groupId_name_key" ON "Venue"("groupId", "name");
CREATE INDEX "Venue_groupId_idx" ON "Venue"("groupId");
CREATE INDEX "Event_venueId_idx" ON "Event"("venueId");

ALTER TABLE "Venue" ADD CONSTRAINT "Venue_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Event" ADD CONSTRAINT "Event_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE SET NULL ON UPDATE CASCADE;
