import Link from "next/link";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { getCanManageGroup } from "@/features/app/roles";
import { prisma } from "@/db/prisma";

export default async function GamesPage() {
  const { user, group } = await requireCurrentPlayerContext();
  const [events, canManage] = await Promise.all([
    prisma.event.findMany({
      where: { groupId: group.id },
      include: {
        attendance: true
      },
      orderBy: { startsAt: "asc" }
    }),
    getCanManageGroup(user.id, group.id)
  ]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Games</h1>
        {canManage ? (
          <Link href="/app/admin/events/new" className="rounded-md bg-court-orange px-3 py-2 text-sm font-bold text-black">
            Dodaj gre
          </Link>
        ) : null}
      </div>
      <div className="mt-5 space-y-3">
        {events.length === 0 ? (
          <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5">
            <p className="text-sm text-slate-300">Brak gier w tej grupie.</p>
            {canManage ? (
              <Link href="/app/admin/events/new" className="mt-4 inline-block rounded-md bg-court-orange px-4 py-3 font-bold text-black">
                Utworz pierwsza gre
              </Link>
            ) : null}
          </section>
        ) : (
          events.map((event) => {
          const going = event.attendance.filter((item) => item.registeredStatus === "GOING").length;
          return (
            <Link
              key={event.id}
              href={`/app/games/${event.id}`}
              className="block rounded-lg border border-white/10 bg-white/[0.04] p-4 transition hover:border-court-orange/60"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-court-orange">{event.status}</p>
                  <h2 className="mt-1 text-xl font-black">{event.title}</h2>
                  <p className="mt-1 text-sm text-slate-300">{event.location}</p>
                </div>
                <p className="rounded-md bg-white/10 px-3 py-2 text-sm font-bold">
                  {going}/{event.maxPlayers}
                </p>
              </div>
            </Link>
          );
          })
        )}
      </div>
      <BottomNav active="GAMES" />
    </main>
  );
}
