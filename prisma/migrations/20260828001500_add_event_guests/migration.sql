CREATE TABLE "EventGuest" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "teamId" TEXT,
    "displayName" TEXT NOT NULL,
    "skillLevel" INTEGER,
    "note" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventGuest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EventGuest_eventId_idx" ON "EventGuest"("eventId");

CREATE INDEX "EventGuest_teamId_idx" ON "EventGuest"("teamId");

ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "VoteChoice" ALTER COLUMN "nomineeProfileId" DROP NOT NULL;

ALTER TABLE "VoteChoice" ADD COLUMN "nomineeGuestId" TEXT;

CREATE INDEX "VoteChoice_voteSessionId_category_nomineeGuestId_idx" ON "VoteChoice"("voteSessionId", "category", "nomineeGuestId");

ALTER TABLE "VoteChoice" ADD CONSTRAINT "VoteChoice_nomineeGuestId_fkey" FOREIGN KEY ("nomineeGuestId") REFERENCES "EventGuest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
