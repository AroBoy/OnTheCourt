"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireGroupRole } from "@/domain/authorization/membership";
import { prisma } from "@/db/prisma";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

const eventSchema = z.object({
  eventId: z.string().min(1)
});

const scoreSchema = z.object({
  eventId: z.string().min(1),
  matchId: z.string().min(1),
  side: z.enum(["A", "B"]),
  delta: z.coerce.number().int().min(-3).max(3)
});

const periodSchema = z.object({
  eventId: z.string().min(1),
  matchId: z.string().min(1),
  direction: z.enum(["PREV", "NEXT"])
});

const clockSchema = z.object({
  eventId: z.string().min(1),
  matchId: z.string().min(1),
  action: z.enum(["START", "PAUSE", "RESET"])
});

const matchSchema = z.object({
  eventId: z.string().min(1),
  matchId: z.string().min(1)
});

const matchWinMmrAward = 10;

export async function startScoreboardAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = eventSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id
    },
    include: {
      teams: {
        where: {
          code: { in: ["WHITE", "BLACK"] }
        },
        include: {
          members: {
            include: {
              playerProfile: true
            }
          }
        }
      },
      matches: {
        where: {
          status: { in: ["PLANNED", "PLAYING"] }
        },
        orderBy: { createdAt: "desc" },
        take: 1
      }
    }
  });

  if (!event) {
    throw new Error("Event not found.");
  }

  if (event.status === "FINISHED" || event.status === "CANCELLED") {
    throw new Error("Finished event cannot be changed.");
  }

  const whiteTeam = event.teams.find((team) => team.code === "WHITE");
  const blackTeam = event.teams.find((team) => team.code === "BLACK");

  if (!whiteTeam || !blackTeam) {
    throw new Error("Generate teams before starting the scoreboard.");
  }

  const match = await prisma.$transaction(async (tx) => {
    const existingMatch = event.matches[0];

    const activeMatch = existingMatch
      ? await tx.match.update({
          where: { id: existingMatch.id },
          data: {
            status: "PLAYING",
            startedAt: existingMatch.startedAt ?? new Date(),
            scoreA: existingMatch.scoreA ?? 0,
            scoreB: existingMatch.scoreB ?? 0
          }
        })
      : await tx.match.create({
          data: {
            eventId: event.id,
            teamAId: whiteTeam.id,
            teamBId: blackTeam.id,
            scoreA: 0,
            scoreB: 0,
            period: 1,
            clockSecondsRemaining: 600,
            status: "PLAYING",
            startedAt: new Date()
          }
        });

    await tx.event.update({
      where: { id: event.id },
      data: { status: "PLAYING" }
    });

    await createMatchParticipants(tx, activeMatch.id, whiteTeam, blackTeam);

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: event.id,
        matchId: activeMatch.id,
        actorUserId: user.id,
        action: "MATCH_RESULT_RECORDED",
        entityType: "Match",
        entityId: activeMatch.id,
        metadata: {
          action: "SCOREBOARD_STARTED"
        }
      }
    });

    return activeMatch;
  });

  revalidateGame(event.id);
  redirect(`/app/games/${event.id}?tab=scoreboard&match=${match.id}`);
}

export async function createScoreboardMatchAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = eventSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id
    },
    include: {
      teams: {
        where: {
          code: { in: ["WHITE", "BLACK"] }
        },
        include: {
          members: {
            include: {
              playerProfile: true
            }
          }
        }
      }
    }
  });

  if (!event) {
    throw new Error("Event not found.");
  }

  if (event.status === "FINISHED" || event.status === "CANCELLED") {
    throw new Error("Finished event cannot have a scoreboard.");
  }

  const whiteTeam = event.teams.find((team) => team.code === "WHITE");
  const blackTeam = event.teams.find((team) => team.code === "BLACK");

  if (!whiteTeam || !blackTeam) {
    throw new Error("Generate teams before starting the scoreboard.");
  }

  const match = await prisma.$transaction(async (tx) => {
    const nextMatch = await tx.match.create({
      data: {
        eventId: event.id,
        teamAId: whiteTeam.id,
        teamBId: blackTeam.id,
        scoreA: 0,
        scoreB: 0,
        period: 1,
        clockSecondsRemaining: 600,
        status: "PLAYING",
        startedAt: new Date()
      }
    });

    await tx.event.update({
      where: { id: event.id },
      data: { status: "PLAYING" }
    });

    await createMatchParticipants(tx, nextMatch.id, whiteTeam, blackTeam);

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: event.id,
        matchId: nextMatch.id,
        actorUserId: user.id,
        action: "MATCH_RESULT_RECORDED",
        entityType: "Match",
        entityId: nextMatch.id,
        metadata: {
          action: "SCOREBOARD_MATCH_CREATED"
        }
      }
    });

    return nextMatch;
  });

  revalidateGame(event.id);
  redirect(`/app/games/${event.id}?tab=scoreboard&match=${match.id}`);
}

export async function adjustScoreAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = scoreSchema.parse(Object.fromEntries(formData));
  const match = await getManagedMatch(parsed.eventId, parsed.matchId, group.id);
  assertMutableMatch(match);
  const nextScoreA = parsed.side === "A" ? Math.max(0, (match.scoreA ?? 0) + parsed.delta) : match.scoreA ?? 0;
  const nextScoreB = parsed.side === "B" ? Math.max(0, (match.scoreB ?? 0) + parsed.delta) : match.scoreB ?? 0;

  await prisma.$transaction([
    prisma.match.update({
      where: { id: match.id },
      data: {
        scoreA: nextScoreA,
        scoreB: nextScoreB
      }
    }),
    prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: match.eventId,
        matchId: match.id,
        actorUserId: user.id,
        action: "MATCH_RESULT_RECORDED",
        entityType: "Match",
        entityId: match.id,
        metadata: {
          action: "SCORE_ADJUSTED",
          side: parsed.side,
          delta: parsed.delta,
          scoreA: nextScoreA,
          scoreB: nextScoreB
        }
      }
    })
  ]);

  revalidateGame(match.eventId);
  redirect(`/app/games/${match.eventId}?tab=scoreboard&match=${match.id}`);
}

export async function changePeriodAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = periodSchema.parse(Object.fromEntries(formData));
  const match = await getManagedMatch(parsed.eventId, parsed.matchId, group.id);
  assertMutableMatch(match);
  const nextPeriod = parsed.direction === "NEXT"
    ? Math.min(8, match.period + 1)
    : Math.max(1, match.period - 1);

  await prisma.$transaction([
    prisma.match.update({
      where: { id: match.id },
      data: {
        period: nextPeriod,
        clockSecondsRemaining: 600,
        clockRunning: false,
        clockStartedAt: null
      }
    }),
    prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: match.eventId,
        matchId: match.id,
        actorUserId: user.id,
        action: "MATCH_RESULT_RECORDED",
        entityType: "Match",
        entityId: match.id,
        metadata: {
          action: "PERIOD_CHANGED",
          period: nextPeriod
        }
      }
    })
  ]);

  revalidateGame(match.eventId);
  redirect(`/app/games/${match.eventId}?tab=scoreboard&match=${match.id}`);
}

export async function updateClockAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = clockSchema.parse(Object.fromEntries(formData));
  const match = await getManagedMatch(parsed.eventId, parsed.matchId, group.id);
  assertMutableMatch(match);
  const currentSeconds = getCurrentClockSeconds(match);
  const nextData =
    parsed.action === "START"
      ? {
          clockSecondsRemaining: currentSeconds,
          clockRunning: true,
          clockStartedAt: new Date()
        }
      : parsed.action === "PAUSE"
        ? {
            clockSecondsRemaining: currentSeconds,
            clockRunning: false,
            clockStartedAt: null
          }
        : {
            clockSecondsRemaining: 600,
            clockRunning: false,
            clockStartedAt: null
          };

  await prisma.$transaction([
    prisma.match.update({
      where: { id: match.id },
      data: nextData
    }),
    prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: match.eventId,
        matchId: match.id,
        actorUserId: user.id,
        action: "MATCH_RESULT_RECORDED",
        entityType: "Match",
        entityId: match.id,
        metadata: {
          action: `CLOCK_${parsed.action}`,
          secondsRemaining: parsed.action === "RESET" ? 600 : currentSeconds
        }
      }
    })
  ]);

  revalidateGame(match.eventId);
  redirect(`/app/games/${match.eventId}?tab=scoreboard&match=${match.id}`);
}

export async function finishMatchAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = matchSchema.parse(Object.fromEntries(formData));
  const match = await getManagedMatch(parsed.eventId, parsed.matchId, group.id);
  assertMutableMatch(match);
  const currentSeconds = getCurrentClockSeconds(match);

  await prisma.$transaction(async (tx) => {
    await tx.match.update({
      where: { id: match.id },
      data: {
        status: "FINISHED",
        finishedAt: new Date(),
        clockSecondsRemaining: currentSeconds,
        clockRunning: false,
        clockStartedAt: null
      }
    });

    await awardMatchRewards(tx, match.id, organization.id, user.id);

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: match.eventId,
        matchId: match.id,
        actorUserId: user.id,
        action: "MATCH_RESULT_RECORDED",
        entityType: "Match",
        entityId: match.id,
        metadata: {
          action: "MATCH_FINISHED",
          scoreA: match.scoreA ?? 0,
          scoreB: match.scoreB ?? 0
        }
      }
    });
  });

  revalidateGame(match.eventId);
  redirect(`/app/games/${match.eventId}?tab=scoreboard&match=${match.id}`);
}

export async function finishScoreboardAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = matchSchema.parse(Object.fromEntries(formData));
  const match = await getManagedMatch(parsed.eventId, parsed.matchId, group.id);
  assertMutableMatch(match);
  const currentSeconds = getCurrentClockSeconds(match);

  await prisma.$transaction(async (tx) => {
    await tx.match.update({
      where: { id: match.id },
      data: {
        status: "FINISHED",
        finishedAt: new Date(),
        clockSecondsRemaining: currentSeconds,
        clockRunning: false,
        clockStartedAt: null
      }
    });

    await awardMatchRewards(tx, match.id, organization.id, user.id);

    await tx.event.update({
      where: { id: match.eventId },
      data: { status: "FINISHED" }
    });

    const voteSession = await tx.voteSession.findFirst({
      where: {
        eventId: match.eventId,
        scope: "EVENT"
      }
    });

    if (!voteSession) {
      await tx.voteSession.create({
        data: {
          eventId: match.eventId,
          scope: "EVENT",
          status: "OPEN"
        }
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: match.eventId,
        matchId: match.id,
        actorUserId: user.id,
        action: "MATCH_RESULT_RECORDED",
        entityType: "Match",
        entityId: match.id,
        metadata: {
          action: "SCOREBOARD_FINISHED",
          scoreA: match.scoreA ?? 0,
          scoreB: match.scoreB ?? 0
        }
      }
    });
  });

  revalidateGame(match.eventId);
  redirect(`/app/games/${match.eventId}?tab=ratings&finished=1`);
}

async function getManagedMatch(eventId: string, matchId: string, groupId: string) {
  const match = await prisma.match.findFirst({
    where: {
      id: matchId,
      eventId,
      event: {
        groupId
      }
    },
    include: {
      event: true
    }
  });

  if (!match) {
    throw new Error("Match not found.");
  }

  return match;
}

function assertMutableMatch(match: Awaited<ReturnType<typeof getManagedMatch>>) {
  if (
    match.status === "FINISHED" ||
    match.status === "CANCELLED" ||
    match.event.status === "FINISHED" ||
    match.event.status === "CANCELLED"
  ) {
    throw new Error("Scoreboard is locked after the match is finished.");
  }
}

async function createMatchParticipants(
  tx: Prisma.TransactionClient,
  matchId: string,
  whiteTeam: TeamWithMembers,
  blackTeam: TeamWithMembers
) {
  const participants = [
    ...whiteTeam.members.map((member) => ({
      matchId,
      teamId: whiteTeam.id,
      playerProfileId: member.playerProfileId,
      ratingBefore: member.playerProfile.currentMmr
    })),
    ...blackTeam.members.map((member) => ({
      matchId,
      teamId: blackTeam.id,
      playerProfileId: member.playerProfileId,
      ratingBefore: member.playerProfile.currentMmr
    }))
  ];

  if (participants.length === 0) {
    return;
  }

  await tx.matchParticipant.createMany({
    data: participants,
    skipDuplicates: true
  });
}

async function awardMatchRewards(
  tx: Prisma.TransactionClient,
  matchId: string,
  organizationId: string,
  actorUserId: string
) {
  const match = await tx.match.findUnique({
    where: { id: matchId },
    include: {
      event: true,
      participants: {
        include: {
          playerProfile: true
        }
      }
    }
  });

  if (!match) {
    throw new Error("Match not found.");
  }

  const xpRules = await tx.xpRule.findMany({
    where: {
      organizationId,
      type: {
        in: ["CHECK_IN", "MATCH_WIN", "STREAK_3", "STREAK_5", "STREAK_10"]
      },
      active: true
    }
  });
  const xpRuleAmounts = new Map(xpRules.map((rule) => [rule.type, rule.amount]));
  const attendanceXp = xpRuleAmounts.get("CHECK_IN") ?? 10;
  const matchWinXp = xpRuleAmounts.get("MATCH_WIN") ?? 5;
  const streakXpAmounts = {
    3: xpRuleAmounts.get("STREAK_3") ?? 3,
    5: xpRuleAmounts.get("STREAK_5") ?? 5,
    10: xpRuleAmounts.get("STREAK_10") ?? 10
  };
  const winnerTeamId = getWinnerTeamId(match);

  for (const participant of match.participants) {
    const attendanceKey = `check-in:${match.eventId}:${participant.playerProfileId}`;
    const existingAttendanceXp = await tx.xpTransaction.findUnique({
      where: { idempotencyKey: attendanceKey }
    });

    if (!existingAttendanceXp) {
      await tx.xpTransaction.create({
        data: {
          playerProfileId: participant.playerProfileId,
          type: "CHECK_IN",
          amount: attendanceXp,
          eventId: match.eventId,
          matchId: match.id,
          idempotencyKey: attendanceKey
        }
      });
      await tx.playerProfile.update({
        where: { id: participant.playerProfileId },
        data: {
          totalXp: {
            increment: attendanceXp
          }
        }
      });
      await tx.attendance.updateMany({
        where: {
          eventId: match.eventId,
          playerProfileId: participant.playerProfileId
        },
        data: {
          checkedIn: true,
          checkedInAt: new Date()
        }
      });
      await awardAttendanceStreakXp(tx, {
        eventId: match.eventId,
        groupId: match.event.groupId,
        startsAt: match.event.startsAt,
        matchId: match.id,
        playerProfileId: participant.playerProfileId,
        streakXpAmounts
      });
    }

    if (winnerTeamId && participant.teamId === winnerTeamId) {
      const winKey = `match-win:${match.id}:${participant.playerProfileId}`;
      const existingWinXp = await tx.xpTransaction.findUnique({
        where: { idempotencyKey: winKey }
      });

      if (!existingWinXp) {
        await tx.xpTransaction.create({
          data: {
            playerProfileId: participant.playerProfileId,
            type: "MATCH_WIN",
            amount: matchWinXp,
            eventId: match.eventId,
            matchId: match.id,
            idempotencyKey: winKey
          }
        });
        await tx.playerProfile.update({
          where: { id: participant.playerProfileId },
          data: {
            totalXp: {
              increment: matchWinXp
            }
          }
        });
      }

      const existingRating = await tx.ratingHistory.findUnique({
        where: {
          playerProfileId_matchId: {
            playerProfileId: participant.playerProfileId,
            matchId: match.id
          }
        }
      });

      if (!existingRating) {
        const player = await tx.playerProfile.findUniqueOrThrow({
          where: { id: participant.playerProfileId },
          select: { currentMmr: true }
        });
        const ratingBefore = player.currentMmr;

        await tx.playerProfile.update({
          where: { id: participant.playerProfileId },
          data: {
            currentMmr: {
              increment: matchWinMmrAward
            }
          }
        });
        await tx.ratingHistory.create({
          data: {
            playerProfileId: participant.playerProfileId,
            matchId: match.id,
            ratingBefore,
            ratingAfter: ratingBefore + matchWinMmrAward,
            delta: matchWinMmrAward
          }
        });
        await tx.auditLog.create({
          data: {
            organizationId,
            eventId: match.eventId,
            matchId: match.id,
            actorUserId,
            action: "RATING_UPDATED",
            entityType: "PlayerProfile",
            entityId: participant.playerProfileId,
            metadata: {
              source: "MATCH_WIN",
              delta: matchWinMmrAward
            }
          }
        });
      }
    }
  }
}

async function awardAttendanceStreakXp(
  tx: Prisma.TransactionClient,
  {
    eventId,
    groupId,
    startsAt,
    matchId,
    playerProfileId,
    streakXpAmounts
  }: {
    eventId: string;
    groupId: string;
    startsAt: Date;
    matchId: string;
    playerProfileId: string;
    streakXpAmounts: Record<3 | 5 | 10, number>;
  }
) {
  const currentStreak = await calculateAttendanceStreak(tx, {
    groupId,
    startsAt,
    playerProfileId
  });

  await tx.playerProfile.update({
    where: { id: playerProfileId },
    data: {
      currentAttendanceStreak: currentStreak,
      longestAttendanceStreak: {
        set: await getNextLongestAttendanceStreak(tx, playerProfileId, currentStreak)
      }
    }
  });

  for (const threshold of [3, 5, 10] as const) {
    if (currentStreak !== threshold) {
      continue;
    }

    const idempotencyKey = `attendance-streak-${threshold}:${eventId}:${playerProfileId}`;
    const existingStreakXp = await tx.xpTransaction.findUnique({
      where: { idempotencyKey }
    });

    if (existingStreakXp) {
      continue;
    }

    const amount = streakXpAmounts[threshold];
    await tx.xpTransaction.create({
      data: {
        playerProfileId,
        type: `STREAK_${threshold}`,
        amount,
        eventId,
        matchId,
        idempotencyKey
      }
    });
    await tx.playerProfile.update({
      where: { id: playerProfileId },
      data: {
        totalXp: {
          increment: amount
        }
      }
    });
  }
}

async function calculateAttendanceStreak(
  tx: Prisma.TransactionClient,
  {
    groupId,
    startsAt,
    playerProfileId
  }: {
    groupId: string;
    startsAt: Date;
    playerProfileId: string;
  }
) {
  const events = await tx.event.findMany({
    where: {
      groupId,
      startsAt: {
        lte: startsAt
      },
      status: {
        in: ["PLAYING", "FINISHED"]
      }
    },
    include: {
      attendance: {
        where: {
          playerProfileId
        }
      }
    },
    orderBy: {
      startsAt: "desc"
    }
  });

  let streak = 0;

  for (const event of events) {
    const attended = event.attendance.some((attendance) => attendance.checkedIn);

    if (!attended) {
      break;
    }

    streak += 1;
  }

  return streak;
}

async function getNextLongestAttendanceStreak(
  tx: Prisma.TransactionClient,
  playerProfileId: string,
  currentStreak: number
) {
  const profile = await tx.playerProfile.findUnique({
    where: { id: playerProfileId },
    select: {
      longestAttendanceStreak: true
    }
  });

  return Math.max(profile?.longestAttendanceStreak ?? 0, currentStreak);
}

function getWinnerTeamId(match: {
  teamAId: string;
  teamBId: string;
  scoreA: number | null;
  scoreB: number | null;
}) {
  const scoreA = match.scoreA ?? 0;
  const scoreB = match.scoreB ?? 0;

  if (scoreA === scoreB) {
    return null;
  }

  return scoreA > scoreB ? match.teamAId : match.teamBId;
}

function getCurrentClockSeconds(match: {
  clockSecondsRemaining: number;
  clockRunning: boolean;
  clockStartedAt: Date | null;
}) {
  if (!match.clockRunning || !match.clockStartedAt) {
    return match.clockSecondsRemaining;
  }

  const elapsedSeconds = Math.floor((Date.now() - match.clockStartedAt.getTime()) / 1000);
  return Math.max(0, match.clockSecondsRemaining - elapsedSeconds);
}

function revalidateGame(eventId: string) {
  revalidatePath("/app");
  revalidatePath("/app/games");
  revalidatePath(`/app/games/${eventId}`);
}

type TeamWithMembers = {
  id: string;
  members: Array<{
    playerProfileId: string;
    playerProfile: {
      currentMmr: number;
    };
  }>;
};
