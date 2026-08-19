import { prisma } from "@/db/prisma";

export async function getDashboardData(groupId: string, playerProfileId: string, organizationId: string) {
  const [nextEvent, levelConfigs, topPlayers] = await Promise.all([
    prisma.event.findFirst({
      where: {
        groupId,
        status: {
          in: ["OPEN", "CLOSED", "PLAYING"]
        },
        startsAt: {
          gte: new Date()
        }
      },
      include: {
        attendance: {
          include: {
            playerProfile: true
          },
          orderBy: [
            { registeredStatus: "asc" },
            { statusChangedAt: "asc" }
          ]
        }
      },
      orderBy: {
        startsAt: "asc"
      }
    }),
    prisma.levelConfig.findMany({
      where: { organizationId },
      orderBy: { minXp: "asc" }
    }),
    prisma.playerProfile.findMany({
      where: { groupId },
      orderBy: { currentMmr: "desc" },
      take: 3
    })
  ]);

  const myAttendance = nextEvent?.attendance.find(
    (attendance) => attendance.playerProfileId === playerProfileId
  );

  return {
    nextEvent,
    levelConfigs,
    topPlayers,
    myAttendance
  };
}
