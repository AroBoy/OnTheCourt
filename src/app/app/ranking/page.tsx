import { BottomNav } from "@/components/app-shell/bottom-nav";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { prisma } from "@/db/prisma";

export default async function RankingPage() {
  const { group } = await requireCurrentPlayerContext();
  const players = await prisma.playerProfile.findMany({
    where: { groupId: group.id },
    orderBy: { currentMmr: "desc" }
  });

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <h1 className="text-3xl font-black">Ranking</h1>
      <div className="mt-5 space-y-2">
        {players.map((player, index) => (
          <div key={player.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.04] p-4">
            <div>
              <p className="text-xs font-bold uppercase text-slate-400">#{index + 1}</p>
              <p className="font-bold">{player.displayName}</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-black text-court-orange">{player.currentMmr}</p>
              <p className="text-xs text-slate-400">MMR</p>
            </div>
          </div>
        ))}
      </div>
      <BottomNav active="RANKING" />
    </main>
  );
}
