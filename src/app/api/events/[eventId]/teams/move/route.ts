import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireGroupRole } from "@/domain/authorization/membership";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

export const runtime = "nodejs";

const moveTeamMemberSchema = z.object({
  playerProfileId: z.string().min(1).optional(),
  guestId: z.string().min(1).optional(),
  teamCode: z.enum(["WHITE", "BLACK", "RESERVE"])
}).refine((value) => Boolean(value.playerProfileId) !== Boolean(value.guestId), {
  message: "Provide exactly one playerProfileId or guestId."
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await params;
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = moveTeamMemberSchema.parse(await request.json());
  const playerProfileId = parsed.playerProfileId ?? null;
  const guestId = parsed.guestId ?? null;
  const movingMemberId = playerProfileId ?? guestId;

  if (!movingMemberId) {
    return NextResponse.json({ error: "Event member not found." }, { status: 404 });
  }

  const event = playerProfileId
    ? await prisma.event.findFirst({
        where: {
          id: eventId,
          groupId: group.id,
          attendance: {
            some: {
              playerProfileId,
              registeredStatus: "GOING"
            }
          }
        },
        select: { id: true }
      })
    : await prisma.event.findFirst({
        where: {
          id: eventId,
          groupId: group.id,
          guests: {
            some: {
              id: movingMemberId
            }
          }
        },
        select: { id: true }
      });

  if (!event) {
    return NextResponse.json({ error: "Event member not found." }, { status: 404 });
  }

  const updatedTeam = await prisma.$transaction(async (tx) => {
    if (parsed.teamCode === "RESERVE") {
      if (playerProfileId) {
        await tx.teamMember.deleteMany({
          where: {
            playerProfileId,
            team: {
              eventId: event.id
            }
          }
        });
      } else if (guestId) {
        await tx.eventGuest.update({
          where: {
            id: guestId
          },
          data: {
            teamId: null
          }
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: organization.id,
          eventId: event.id,
          actorUserId: user.id,
          action: "TEAM_MEMBER_MOVED",
          entityType: playerProfileId ? "PlayerProfile" : "EventGuest",
          entityId: movingMemberId,
          metadata: {
            teamCode: parsed.teamCode
          }
        }
      });

      return null;
    }

    const targetTeamName = parsed.teamCode === "WHITE" ? "Biali" : "Czarni";
    const targetTeamColor = parsed.teamCode === "WHITE" ? "#f8fafc" : "#020617";
    const targetTeamSortOrder = parsed.teamCode === "WHITE" ? 1 : 2;
    const team = await tx.team.upsert({
      where: {
        eventId_code: {
          eventId: event.id,
          code: parsed.teamCode
        }
      },
      update: {
        name: targetTeamName,
        colorHex: targetTeamColor,
        sortOrder: targetTeamSortOrder
      },
      create: {
        eventId: event.id,
        code: parsed.teamCode,
        name: targetTeamName,
        colorHex: targetTeamColor,
        sortOrder: targetTeamSortOrder
      }
    });

    if (playerProfileId) {
      await tx.teamMember.deleteMany({
        where: {
          playerProfileId,
          team: {
            eventId: event.id
          }
        }
      });

      await tx.teamMember.create({
        data: {
          teamId: team.id,
          playerProfileId,
          assignedByUserId: user.id
        }
      });
    } else if (guestId) {
      await tx.eventGuest.update({
        where: {
          id: guestId
        },
        data: {
          teamId: team.id
        }
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: event.id,
        actorUserId: user.id,
        action: "TEAM_MEMBER_MOVED",
        entityType: playerProfileId ? "PlayerProfile" : "EventGuest",
        entityId: movingMemberId,
        metadata: {
          teamCode: parsed.teamCode
        }
      }
    });

    return team;
  });

  return NextResponse.json({
    ok: true,
    teamId: updatedTeam?.id ?? null,
    teamCode: updatedTeam?.code ?? "RESERVE"
  });
}
