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

const voteSchema = z
  .object({
    eventId: z.string().min(1),
    category: z.enum([
      "GAME_MVP",
      "BEST_DEFENDER",
      "TEAM_PLAYER",
      "OFFENSIVE_PLAYER",
      "REBOUNDER",
      "PLAYMAKER"
    ]),
    nomineeId: z.string().min(1).optional(),
    nomineeProfileId: z.string().min(1).optional()
  })
  .transform((value) => ({
    eventId: value.eventId,
    category: value.category,
    nomineeId: value.nomineeId ?? value.nomineeProfileId ?? ""
  }));

const allVotesSchema = z.object({
  eventId: z.string().min(1),
  bestAction: z.string().max(280).optional(),
  GAME_MVP: z.string().min(1),
  BEST_DEFENDER: z.string().min(1),
  TEAM_PLAYER: z.string().min(1),
  OFFENSIVE_PLAYER: z.string().min(1),
  REBOUNDER: z.string().min(1),
  PLAYMAKER: z.string().min(1)
});

type NomineeSelection =
  | { kind: "PLAYER"; id: string }
  | { kind: "GUEST"; id: string };

const finalizeVotingSchema = z.object({
  eventId: z.string().min(1)
});

const hallContributionSchema = z.object({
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
      attendance: true,
      guests: true
    }
  });

  if (!event) {
    throw new Error("Finished event not found.");
  }

  const nominee = parseNomineeValue(parsed.nomineeId);
  const voterPlayed = event.attendance.some(
    (attendance) =>
      attendance.playerProfileId === profile.id && attendance.registeredStatus === "GOING"
  );
  const nomineePlayed =
    nominee.kind === "PLAYER"
      ? event.attendance.some(
          (attendance) =>
            attendance.playerProfileId === nominee.id &&
            attendance.registeredStatus === "GOING"
        )
      : event.guests.some((guest) => guest.id === nominee.id);

  if (!voterPlayed) {
    throw new Error("Only players from this game can vote.");
  }

  if (!nomineePlayed || nominee.kind === "PLAYER" && nominee.id === profile.id) {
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
        nomineeProfileId: nominee.kind === "PLAYER" ? nominee.id : null,
        nomineeGuestId: nominee.kind === "GUEST" ? nominee.id : null
      },
      create: {
        voteSessionId: voteSession.id,
        category: parsed.category,
        voterProfileId: profile.id,
        nomineeProfileId: nominee.kind === "PLAYER" ? nominee.id : null,
        nomineeGuestId: nominee.kind === "GUEST" ? nominee.id : null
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

export async function submitAllVotesAction(formData: FormData) {
  const { profile, group, organization } = await requireCurrentPlayerContext();
  const parsed = allVotesSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id,
      status: "FINISHED"
    },
    include: {
      attendance: true,
      guests: true
    }
  });

  if (!event) {
    throw new Error("Finished event not found.");
  }

  const goingProfileIds = new Set(
    event.attendance
      .filter((attendance) => attendance.registeredStatus === "GOING")
      .map((attendance) => attendance.playerProfileId)
  );
  const guestIds = new Set(event.guests.map((guest) => guest.id));

  if (!goingProfileIds.has(profile.id)) {
    throw new Error("Only players from this game can vote.");
  }

  for (const definition of voteCategories) {
    const nominee = parseNomineeValue(parsed[definition.category]);

    if (nominee.kind === "PLAYER" && (!goingProfileIds.has(nominee.id) || nominee.id === profile.id)) {
      throw new Error("Invalid nominee.");
    }

    if (nominee.kind === "GUEST" && !guestIds.has(nominee.id)) {
      throw new Error("Invalid nominee.");
    }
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

    const xpRule = await tx.xpRule.findUnique({
      where: {
        organizationId_type: {
          organizationId: organization.id,
          type: "VOTE_CAST"
        }
      }
    });
    const voteCastXp = xpRule?.active ? xpRule.amount : 1;

    for (const definition of voteCategories) {
      const nominee = parseNomineeValue(parsed[definition.category]);
      const existingChoice = await tx.voteChoice.findUnique({
        where: {
          voteSessionId_category_voterProfileId: {
            voteSessionId: voteSession.id,
            category: definition.category,
            voterProfileId: profile.id
          }
        }
      });

      await tx.voteChoice.upsert({
        where: {
          voteSessionId_category_voterProfileId: {
            voteSessionId: voteSession.id,
            category: definition.category,
            voterProfileId: profile.id
          }
        },
        update: {
          nomineeProfileId: nominee.kind === "PLAYER" ? nominee.id : null,
          nomineeGuestId: nominee.kind === "GUEST" ? nominee.id : null
        },
        create: {
          voteSessionId: voteSession.id,
          category: definition.category,
          voterProfileId: profile.id,
          nomineeProfileId: nominee.kind === "PLAYER" ? nominee.id : null,
          nomineeGuestId: nominee.kind === "GUEST" ? nominee.id : null
        }
      });

      if (!existingChoice) {
        const idempotencyKey = `vote-cast:${voteSession.id}:${definition.category}:${profile.id}`;
        const existingXp = await tx.xpTransaction.findUnique({
          where: { idempotencyKey }
        });

        if (!existingXp) {
          await tx.xpTransaction.create({
            data: {
              playerProfileId: profile.id,
              type: "VOTE_CAST",
              amount: voteCastXp,
              eventId: event.id,
              idempotencyKey
            }
          });
          await tx.playerProfile.update({
            where: { id: profile.id },
            data: {
              totalXp: {
                increment: voteCastXp
              }
            }
          });
        }
      }
    }

    const bestAction = parsed.bestAction?.trim();

    if (bestAction) {
      await tx.gameHighlight.upsert({
        where: {
          eventId_playerProfileId: {
            eventId: event.id,
            playerProfileId: profile.id
          }
        },
        update: {
          text: bestAction
        },
        create: {
          eventId: event.id,
          playerProfileId: profile.id,
          text: bestAction
        }
      });
    }
  });

  revalidatePath("/app");
  revalidatePath("/app/profile");
  revalidatePath(`/app/games/${event.id}`);
  redirect(`/app/games/${event.id}?tab=ratings&rated=1`);
}

export async function claimHallContributionXpAction(formData: FormData) {
  const { profile, group } = await requireCurrentPlayerContext();
  const parsed = hallContributionSchema.parse(Object.fromEntries(formData));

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

  const playerPlayed = event.attendance.some(
    (attendance) =>
      attendance.playerProfileId === profile.id && attendance.registeredStatus === "GOING"
  );

  if (!playerPlayed) {
    throw new Error("Only players from this game can claim hall contribution XP.");
  }

  const idempotencyKey = `hall-contribution:${event.id}:${profile.id}`;

  await prisma.$transaction(async (tx) => {
    const existingXp = await tx.xpTransaction.findUnique({
      where: { idempotencyKey }
    });

    if (existingXp) {
      return;
    }

    await tx.xpTransaction.create({
      data: {
        playerProfileId: profile.id,
        type: "MANUAL_ADJUSTMENT",
        amount: 1,
        eventId: event.id,
        idempotencyKey
      }
    });
    await tx.playerProfile.update({
      where: { id: profile.id },
      data: {
        totalXp: {
          increment: 1
        }
      }
    });
  });

  revalidatePath("/app");
  revalidatePath("/app/profile");
  revalidatePath(`/app/games/${event.id}`);
  redirect(`/app/games/${event.id}?tab=ratings&hallPaid=1`);
}

function parseNomineeValue(value: string): NomineeSelection {
  if (value.startsWith("guest:")) {
    return {
      kind: "GUEST",
      id: value.slice("guest:".length)
    };
  }

  if (value.startsWith("player:")) {
    return {
      kind: "PLAYER",
      id: value.slice("player:".length)
    };
  }

  return {
    kind: "PLAYER",
    id: value
  };
}

function getChoiceNominee(choice: {
  nomineeProfileId: string | null;
  nomineeGuestId: string | null;
}): NomineeSelection | null {
  if (choice.nomineeProfileId) {
    return {
      kind: "PLAYER",
      id: choice.nomineeProfileId
    };
  }

  if (choice.nomineeGuestId) {
    return {
      kind: "GUEST",
      id: choice.nomineeGuestId
    };
  }

  return null;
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
      const counts = new Map<string, { count: number; kind: "PLAYER" | "GUEST"; id: string }>();

      for (const choice of categoryChoices) {
        const nominee = getChoiceNominee(choice);

        if (!nominee) {
          continue;
        }

        const key = `${nominee.kind.toLowerCase()}:${nominee.id}`;
        counts.set(key, {
          count: (counts.get(key)?.count ?? 0) + 1,
          kind: nominee.kind,
          id: nominee.id
        });
      }

      const maxVotes = Math.max(0, ...[...counts.values()].map((item) => item.count));
      const winners = [...counts.values()].filter((item) => item.count === maxVotes && item.count > 0);
      const winnerProfileIds = winners
        .filter((winner) => winner.kind === "PLAYER")
        .map((winner) => winner.id);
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
