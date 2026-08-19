import { prisma } from "@/db/prisma";

type AwardVoteCastXpInput = {
  voterProfileId: string;
  voteSessionId: string;
  category: string;
  eventId: string;
  matchId?: string | null;
  amount?: number;
};

export async function awardVoteCastXp({
  voterProfileId,
  voteSessionId,
  category,
  eventId,
  matchId,
  amount = 1
}: AwardVoteCastXpInput) {
  const idempotencyKey = `vote-cast:${voteSessionId}:${category}:${voterProfileId}`;

  const existing = await prisma.xpTransaction.findUnique({
    where: { idempotencyKey }
  });

  if (existing) {
    return existing;
  }

  return prisma.$transaction(async (tx) => {
    const transaction = await tx.xpTransaction.create({
      data: {
        playerProfileId: voterProfileId,
        type: "VOTE_CAST",
        amount,
        eventId,
        matchId,
        idempotencyKey
      }
    });

    await tx.playerProfile.update({
      where: { id: voterProfileId },
      data: {
        totalXp: {
          increment: amount
        }
      }
    });

    return transaction;
  });
}
