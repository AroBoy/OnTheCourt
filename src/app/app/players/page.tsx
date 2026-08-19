import Link from "next/link";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { prisma } from "@/db/prisma";

export default async function PlayersPage() {
  const { group } = await requireCurrentPlayerContext();
  const players = await prisma.playerProfile.findMany({
    where: { groupId: group.id },
    orderBy: { displayName: "asc" }
  });

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <h1 className="text-3xl font-black">Players</h1>
      <div className="mt-5 grid grid-cols-2 gap-3">
        {players.map((player) => (
          <Link
            key={player.id}
            href={`/app/players/${player.id}`}
            className="rounded-lg border border-white/10 bg-white/[0.04] p-4 transition hover:border-court-orange/60"
          >
            <div className="grid size-12 place-items-center rounded-full bg-court-orange text-sm font-black text-black">
              {player.displayName.slice(0, 2).toUpperCase()}
            </div>
            <p className="mt-3 font-bold">{player.displayName}</p>
            <p className="text-sm text-slate-400">MMR {player.currentMmr}</p>
          </Link>
        ))}
      </div>
      <BottomNav active="PLAYERS" />
    </main>
  );
}
