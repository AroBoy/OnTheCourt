"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireGroupRole } from "@/domain/authorization/membership";
import { balanceTeams } from "@/domain/teams/balance-teams";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

const generateTeamsSchema = z.object({
  eventId: z.string().min(1)
});

const addEventGuestSchema = z.object({
  eventId: z.string().min(1),
  displayName: z.string().trim().min(2).max(60),
  skillLevel: z.coerce.number().int().min(1).max(5).optional(),
  teamCode: z.enum(["UNASSIGNED", "WHITE", "BLACK"]).default("UNASSIGNED"),
  note: z.string().trim().max(160).optional()
});

const deleteEventGuestSchema = z.object({
  eventId: z.string().min(1),
  guestId: z.string().min(1)
});

type TeamBalanceMember = {
  id: string;
  kind: "PLAYER" | "GUEST";
  currentMmr: number;
  preferredPosition: null;
  secondaryPosition: null;
};

export async function generateEventTeamsAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = generateTeamsSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id
    },
    include: {
      attendance: {
        where: { registeredStatus: "GOING" },
        include: { playerProfile: true }
      },
      guests: true
    }
  });

  if (!event) {
    throw new Error("Event not found.");
  }

  const guestCandidates = event.guests.map((guest) => ({
    id: guest.id,
    kind: "GUEST" as const,
    currentMmr: guestSkillLevelToBalanceMmr(guest.skillLevel),
    preferredPosition: null,
    secondaryPosition: null
  }));
  const playerCandidates = event.attendance.map((attendance) => ({
    ...attendance.playerProfile,
    kind: "PLAYER" as const
  }));
  const candidates = [...playerCandidates, ...guestCandidates];

  if (candidates.length < 2) {
    throw new Error("At least two players or guests are required to generate teams.");
  }

  const balanced = balanceTeams(candidates);

  await prisma.$transaction(async (tx) => {
    const [whiteTeam, blackTeam] = await Promise.all([
      tx.team.upsert({
        where: {
          eventId_code: {
            eventId: event.id,
            code: "WHITE"
          }
        },
        update: {
          name: "Biali",
          colorHex: "#f8fafc",
          sortOrder: 1
        },
        create: {
          eventId: event.id,
          code: "WHITE",
          name: "Biali",
          colorHex: "#f8fafc",
          sortOrder: 1
        }
      }),
      tx.team.upsert({
        where: {
          eventId_code: {
            eventId: event.id,
            code: "BLACK"
          }
        },
        update: {
          name: "Czarni",
          colorHex: "#020617",
          sortOrder: 2
        },
        create: {
          eventId: event.id,
          code: "BLACK",
          name: "Czarni",
          colorHex: "#020617",
          sortOrder: 2
        }
      })
    ]);

    await tx.teamMember.deleteMany({
      where: {
        team: {
          eventId: event.id
        }
      }
    });

    await tx.teamMember.createMany({
      data: [
        ...balanced.white.filter(isPlayerCandidate).map((player) => ({
          teamId: whiteTeam.id,
          playerProfileId: player.id,
          assignedByUserId: user.id
        })),
        ...balanced.black.filter(isPlayerCandidate).map((player) => ({
          teamId: blackTeam.id,
          playerProfileId: player.id,
          assignedByUserId: user.id
        }))
      ]
    });

    await Promise.all([
      ...balanced.white.filter(isGuestCandidate).map((guest) =>
        tx.eventGuest.update({
          where: { id: guest.id },
          data: { teamId: whiteTeam.id }
        })
      ),
      ...balanced.black.filter(isGuestCandidate).map((guest) =>
        tx.eventGuest.update({
          where: { id: guest.id },
          data: { teamId: blackTeam.id }
        })
      )
    ]);

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: event.id,
        actorUserId: user.id,
        action: "TEAMS_BALANCED",
        entityType: "Event",
        entityId: event.id,
        metadata: {
          strategy: "MMR_WITH_CENTER_SPLIT",
          guestStrategy: "SKILL_LEVEL_BALANCE_ONLY",
          whiteMmr: balanced.score.whiteMmr,
          blackMmr: balanced.score.blackMmr,
          mmrDiff: balanced.score.mmrDiff,
          whiteCenters: balanced.score.whiteCenters,
          blackCenters: balanced.score.blackCenters,
          guestsCount: event.guests.length
        }
      }
    });
  });

  revalidatePath(`/app/games/${event.id}`);
  redirect(`/app/games/${event.id}?teams=1`);
}

export async function addEventGuestAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = addEventGuestSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id,
      status: {
        notIn: ["FINISHED", "CANCELLED"]
      }
    },
    select: {
      id: true
    }
  });

  if (!event) {
    throw new Error("Event not found.");
  }

  const team =
    parsed.teamCode === "UNASSIGNED"
      ? null
      : await upsertMainTeam(event.id, parsed.teamCode);

  await prisma.eventGuest.create({
    data: {
      eventId: event.id,
      teamId: team?.id ?? null,
      displayName: parsed.displayName,
      skillLevel: parsed.skillLevel ?? null,
      note: parsed.note || null,
      createdByUserId: user.id
    }
  });

  revalidatePath(`/app/games/${event.id}`);
  redirect(`/app/games/${event.id}?tab=lineups&guest=1`);
}

export async function deleteEventGuestAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = deleteEventGuestSchema.parse(Object.fromEntries(formData));

  const guest = await prisma.eventGuest.findFirst({
    where: {
      id: parsed.guestId,
      eventId: parsed.eventId,
      event: {
        groupId: group.id,
        status: {
          notIn: ["FINISHED", "CANCELLED"]
        }
      }
    },
    select: {
      id: true,
      eventId: true
    }
  });

  if (!guest) {
    throw new Error("Guest not found.");
  }

  await prisma.eventGuest.delete({
    where: {
      id: guest.id
    }
  });

  revalidatePath(`/app/games/${guest.eventId}`);
  redirect(`/app/games/${guest.eventId}?tab=lineups&guestRemoved=1`);
}

async function upsertMainTeam(eventId: string, teamCode: "WHITE" | "BLACK") {
  const targetTeamName = teamCode === "WHITE" ? "Biali" : "Czarni";
  const targetTeamColor = teamCode === "WHITE" ? "#f8fafc" : "#020617";
  const targetTeamSortOrder = teamCode === "WHITE" ? 1 : 2;

  return prisma.team.upsert({
    where: {
      eventId_code: {
        eventId,
        code: teamCode
      }
    },
    update: {
      name: targetTeamName,
      colorHex: targetTeamColor,
      sortOrder: targetTeamSortOrder
    },
    create: {
      eventId,
      code: teamCode,
      name: targetTeamName,
      colorHex: targetTeamColor,
      sortOrder: targetTeamSortOrder
    }
  });
}

function guestSkillLevelToBalanceMmr(skillLevel: number | null) {
  const level = skillLevel ?? 3;
  return 800 + level * 150;
}

function isPlayerCandidate(candidate: { kind?: string }): candidate is { id: string; kind: "PLAYER" } {
  return candidate.kind === "PLAYER";
}

function isGuestCandidate(candidate: { kind?: string }): candidate is TeamBalanceMember {
  return candidate.kind === "GUEST";
}
