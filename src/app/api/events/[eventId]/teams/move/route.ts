import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireGroupRole } from "@/domain/authorization/membership";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

export const runtime = "nodejs";

const moveTeamMemberSchema = z.object({
  playerProfileId: z.string().min(1),
  teamCode: z.enum(["WHITE", "BLACK"])
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ eventId: string }> }
) {
  const { eventId } = await params;
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = moveTeamMemberSchema.parse(await request.json());

  const event = await prisma.event.findFirst({
    where: {
      id: eventId,
      groupId: group.id,
      attendance: {
        some: {
          playerProfileId: parsed.playerProfileId,
          registeredStatus: "GOING"
        }
      }
    },
    select: { id: true }
  });

  if (!event) {
    return NextResponse.json({ error: "Event or player not found." }, { status: 404 });
  }

  const targetTeamName = parsed.teamCode === "WHITE" ? "Biali" : "Czarni";
  const targetTeamColor = parsed.teamCode === "WHITE" ? "#f8fafc" : "#020617";
  const targetTeamSortOrder = parsed.teamCode === "WHITE" ? 1 : 2;

  const updatedTeam = await prisma.$transaction(async (tx) => {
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

    await tx.teamMember.deleteMany({
      where: {
        playerProfileId: parsed.playerProfileId,
        team: {
          eventId: event.id
        }
      }
    });

    await tx.teamMember.create({
      data: {
        teamId: team.id,
        playerProfileId: parsed.playerProfileId,
        assignedByUserId: user.id
      }
    });

    await tx.auditLog.create({
      data: {
        organizationId: organization.id,
        eventId: event.id,
        actorUserId: user.id,
        action: "TEAM_MEMBER_MOVED",
        entityType: "PlayerProfile",
        entityId: parsed.playerProfileId,
        metadata: {
          teamCode: parsed.teamCode
        }
      }
    });

    return team;
  });

  return NextResponse.json({ ok: true, teamId: updatedTeam.id, teamCode: updatedTeam.code });
}
