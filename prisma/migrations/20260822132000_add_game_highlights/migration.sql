-- CreateTable
CREATE TABLE "GameHighlight" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "playerProfileId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameHighlight_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameHighlight_eventId_createdAt_idx" ON "GameHighlight"("eventId", "createdAt");

-- CreateIndex
CREATE INDEX "GameHighlight_playerProfileId_createdAt_idx" ON "GameHighlight"("playerProfileId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GameHighlight_eventId_playerProfileId_key" ON "GameHighlight"("eventId", "playerProfileId");

-- AddForeignKey
ALTER TABLE "GameHighlight" ADD CONSTRAINT "GameHighlight_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GameHighlight" ADD CONSTRAINT "GameHighlight_playerProfileId_fkey" FOREIGN KEY ("playerProfileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
