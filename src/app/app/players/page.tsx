import Link from "next/link";
import { ChevronRight } from "lucide-react";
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
      <div className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]">
        {players.map((player) => (
          <Link
            key={player.id}
            href={`/app/players/${player.id}`}
            className="flex items-center gap-3 border-b border-white/10 px-3 py-3 transition last:border-b-0 hover:bg-white/[0.06]"
          >
            {player.avatarUrl ? (
              <img
                src={player.avatarUrl}
                alt=""
                className="size-10 shrink-0 rounded-full border border-white/10 object-cover"
              />
            ) : (
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-court-orange text-xs font-black text-black">
                {player.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{player.displayName}</p>
              <p className="text-xs text-slate-400">
                #{player.jerseyNumber ?? "--"} · {player.preferredPosition ?? "FLEX"} · MMR {player.currentMmr}
              </p>
            </div>
            <ChevronRight className="size-4 shrink-0 text-slate-500" aria-hidden />
          </Link>
        ))}
      </div>
      <BottomNav active="PLAYERS" />
    </main>
  );
}
