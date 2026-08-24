import { notFound } from "next/navigation";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { calculateLevel } from "@/domain/xp/calculate-level";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { PlayerCard } from "@/features/profile/player-card";
import { prisma } from "@/db/prisma";

export default async function PlayerPage({ params }: { params: Promise<{ playerId: string }> }) {
  const { playerId } = await params;
  const { group, organization } = await requireCurrentPlayerContext();
  const [player, levelConfigs] = await Promise.all([
    prisma.playerProfile.findFirst({
      where: {
        id: playerId,
        groupId: group.id
      },
      include: {
        attributes: true,
        voteResultsWon: {
          select: {
            category: true
          }
        }
      }
    }),
    prisma.levelConfig.findMany({
      where: { organizationId: organization.id },
      orderBy: { minXp: "asc" }
    })
  ]);

  if (!player) {
    notFound();
  }

  const level = calculateLevel(player.totalXp, levelConfigs);

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <PlayerCard profile={player} level={level} />
      <BottomNav active="PLAYERS" />
    </main>
  );
}
