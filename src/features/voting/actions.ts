"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireGroupRole } from "@/domain/authorization/membership";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

const voteCategories = [
  { category: "GAME_MVP", xpType: "GAME_MVP", fallbackAmount: 10, mmrAmount: 20 },
  { category: "OFFENSIVE_PLAYER", xpType: "OFFENSIVE_PLAYER", fallbackAmount: 5, mmrAmount: 8 },
  { category: "BEST_DEFENDER", xpType: "BEST_DEFENDER", fallbackAmount: 5, mmrAmount: 8 },
  { category: "REBOUNDER", xpType: "REBOUNDER", fallbackAmount: 5, mmrAmount: 6 },
  { category: "PLAYMAKER", xpType: "PLAYMAKER", fallbackAmount: 5, mmrAmount: 8 },
  { category: "TEAM_PLAYER", xpType: "TEAM_PLAYER", fallbackAmount: 5, mmrAmount: 6 }
] as const;

const maxVoteMmrAwardPerEvent = 30;

const voteSchema = z.object({
  eventId: z.string().min(1),
  category: z.enum([
    "GAME_MVP",
    "BEST_DEFENDER",
    "TEAM_PLAYER",
    "OFFENSIVE_PLAYER",
    "REBOUNDER",
    "PLAYMAKER"
  ]),
  nomineeProfileId: z.string().min(1)
});

const finalizeVotingSchema = z.object({
  eventId: z.string().min(1)
});

export async function submitVoteAction(formData: FormData) {
  const { profile, group, organization } = await requireCurrentPlayerContext();
  const parsed = voteSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id,
      status: "FINISHED"
    },
    include: {
      attendance: true
    }
  });

  if (!event) {
    throw new Error("Finished event not found.");
  }

  const voterPlayed = event.attendance.some(
    (attendance) =>
      attendance.playerProfileId === profile.id && attendance.registeredStatus === "GOING"
  );
  const nomineePlayed = event.attendance.some(
    (attendance) =>
      attendance.playerProfileId === parsed.nomineeProfileId &&
      attendance.registeredStatus === "GOING"
  );

  if (!voterPlayed) {
    throw new Error("Only players from this game can vote.");
  }

  if (!nomineePlayed || parsed.nomineeProfileId === profile.id) {
    throw new Error("Invalid nominee.");
  }

  await prisma.$transaction(async (tx) => {
    let voteSession = await tx.voteSession.findFirst({
      where: {
        eventId: event.id,
        scope: "EVENT"
      },
      orderBy: { createdAt: "desc" }
    });

    if (voteSession && voteSession.status !== "OPEN") {
      throw new Error("Voting is closed.");
    }

    if (!voteSession) {
      voteSession = await tx.voteSession.create({
        data: {
          eventId: event.id,
          scope: "EVENT",
          status: "OPEN"
        }
      });
    }

    const existingChoice = await tx.voteChoice.findUnique({
      where: {
        voteSessionId_category_voterProfileId: {
          voteSessionId: voteSession.id,
          category: parsed.category,
          voterProfileId: profile.id
        }
      }
    });

    await tx.voteChoice.upsert({
      where: {
        voteSessionId_category_voterProfileId: {
          voteSessionId: voteSession.id,
          category: parsed.category,
          voterProfileId: profile.id
        }
      },
      update: {
        nomineeProfileId: parsed.nomineeProfileId
      },
      create: {
        voteSessionId: voteSession.id,
        category: parsed.category,
        voterProfileId: profile.id,
        nomineeProfileId: parsed.nomineeProfileId
      }
    });

    if (!existingChoice) {
      const xpRule = await tx.xpRule.findUnique({
        where: {
          organizationId_type: {
            organizationId: organization.id,
            type: "VOTE_CAST"
          }
        }
      });
      const amount = xpRule?.active ? xpRule.amount : 1;
      const idempotencyKey = `vote-cast:${voteSession.id}:${parsed.category}:${profile.id}`;
      const existingXp = await tx.xpTransaction.findUnique({
        where: { idempotencyKey }
      });

      if (!existingXp) {
        await tx.xpTransaction.create({
          data: {
            playerProfileId: profile.id,
            type: "VOTE_CAST",
            amount,
            eventId: event.id,
            idempotencyKey
          }
        });
        await tx.playerProfile.update({
          where: { id: profile.id },
          data: {
            totalXp: {
              increment: amount
            }
          }
        });
      }
    }
  });

  revalidatePath("/app");
  revalidatePath("/app/profile");
  revalidatePath(`/app/games/${event.id}`);
  redirect(`/app/games/${event.id}?rated=1`);
}

export async function finalizeVotingAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = finalizeVotingSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id,
      status: "FINISHED"
    }
  });

  if (!event) {
    throw new Error("Finished event not found.");
  }

  await prisma.$transaction(async (tx) => {
    const voteSession = await tx.voteSession.findFirst({
      where: {
        eventId: event.id,
        scope: "EVENT",
        status: "OPEN"
      },
      include: {
        choices: true
      },
      orderBy: { createdAt: "desc" }
    });

    if (!voteSession) {
      throw new Error("Open voting session not found.");
    }

    const xpRules = await tx.xpRule.findMany({
      where: {
        organizationId: organization.id,
        type: {
          in: voteCategories.map((category) => category.xpType)
        },
        active: true
      }
    });
    const xpRuleAmounts = new Map(xpRules.map((rule) => [rule.type, rule.amount]));
    const mmrAwards = new Map<string, { amount: number; categories: string[] }>();

    for (const definition of voteCategories) {
      const categoryChoices = voteSession.choices.filter(
        (choice) => choice.category === definition.category
      );
      const counts = new Map<string, number>();

      for (const choice of categoryChoices) {
        counts.set(choice.nomineeProfileId, (counts.get(choice.nomineeProfileId) ?? 0) + 1);
      }

      const maxVotes = Math.max(0, ...counts.values());
      const winnerProfileIds = [...counts.entries()]
        .filter(([, count]) => count === maxVotes && count > 0)
        .map(([playerProfileId]) => playerProfileId);
      const storedWinnerProfileId = winnerProfileIds.length === 1 ? winnerProfileIds[0] : null;

      const result = await tx.voteResult.upsert({
        where: {
          voteSessionId_category: {
            voteSessionId: voteSession.id,
            category: definition.category
          }
        },
        update: {
          winnerProfileId: storedWinnerProfileId,
          votesCount: maxVotes,
          finalizedAt: new Date()
        },
        create: {
          voteSessionId: voteSession.id,
          category: definition.category,
          winnerProfileId: storedWinnerProfileId,
          votesCount: maxVotes
        }
      });

      for (const winnerProfileId of winnerProfileIds) {
        const amount = xpRuleAmounts.get(definition.xpType) ?? definition.fallbackAmount;
        const idempotencyKey = `vote-result:${voteSession.id}:${definition.category}:${winnerProfileId}`;
        const existingXp = await tx.xpTransaction.findUnique({
          where: { idempotencyKey }
        });

        if (!existingXp) {
          await tx.xpTransaction.create({
            data: {
              playerProfileId: winnerProfileId,
              type: definition.xpType,
              amount,
              eventId: event.id,
              voteResultId: result.id,
              idempotencyKey
            }
          });
          await tx.playerProfile.update({
            where: { id: winnerProfileId },
            data: {
              totalXp: {
                increment: amount
              }
            }
          });

          const existingMmrAward = mmrAwards.get(winnerProfileId);
          mmrAwards.set(winnerProfileId, {
            amount: Math.min(
              maxVoteMmrAwardPerEvent,
              (existingMmrAward?.amount ?? 0) + definition.mmrAmount
            ),
            categories: [...(existingMmrAward?.categories ?? []), definition.category]
          });
        }
      }
    }

    for (const [winnerProfileId, mmrAward] of mmrAwards) {
      await tx.playerProfile.update({
        where: { id: winnerProfileId },
        data: {
          currentMmr: {
            increment: mmrAward.amount
          }
        }
      });

      await tx.auditLog.create({
        data: {
          organizationId: organization.id,
          eventId: event.id,
          actorUserId: user.id,
          action: "RATING_UPDATED",
          entityType: "PlayerProfile",
          entityId: winnerProfileId,
          metadata: {
            source: "VOTE_RESULTS",
            delta: mmrAward.amount,
            maxPerEvent: maxVoteMmrAwardPerEvent,
            categories: mmrAward.categories
          }
        }
      });
    }

    await tx.voteSession.update({
      where: { id: voteSession.id },
      data: {
        status: "FINALIZED",
        closesAt: new Date(),
        finalizedAt: new Date()
      }
    });
  });

  revalidatePath("/app");
  revalidatePath("/app/games");
  revalidatePath(`/app/games/${event.id}`);
  revalidatePath("/app/ranking");
  revalidatePath("/app/players");
  redirect(`/app/games/${event.id}?awards=1`);
}
