ALTER TABLE "EventGuest" ADD CONSTRAINT "EventGuest_skillLevel_check" CHECK ("skillLevel" IS NULL OR ("skillLevel" >= 1 AND "skillLevel" <= 5));

ALTER TABLE "VoteChoice" ADD CONSTRAINT "VoteChoice_exactly_one_nominee_check" CHECK (("nomineeProfileId" IS NOT NULL AND "nomineeGuestId" IS NULL) OR ("nomineeProfileId" IS NULL AND "nomineeGuestId" IS NOT NULL));
