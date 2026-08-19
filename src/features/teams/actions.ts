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
      }
    }
  });

  if (!event) {
    throw new Error("Event not found.");
  }

  if (event.attendance.length < 2) {
    throw new Error("At least two players are required to generate teams.");
  }

  const players = event.attendance.map((attendance) => attendance.playerProfile);
  const balanced = balanceTeams(players);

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
        ...balanced.white.map((player) => ({
          teamId: whiteTeam.id,
          playerProfileId: player.id,
          assignedByUserId: user.id
        })),
        ...balanced.black.map((player) => ({
          teamId: blackTeam.id,
          playerProfileId: player.id,
          assignedByUserId: user.id
        }))
      ]
    });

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
          whiteMmr: balanced.score.whiteMmr,
          blackMmr: balanced.score.blackMmr,
          mmrDiff: balanced.score.mmrDiff,
          whiteCenters: balanced.score.whiteCenters,
          blackCenters: balanced.score.blackCenters
        }
      }
    });
  });

  revalidatePath(`/app/games/${event.id}`);
  redirect(`/app/games/${event.id}?teams=1`);
}
