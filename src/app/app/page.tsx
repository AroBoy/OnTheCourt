import { BottomNav } from "@/components/app-shell/bottom-nav";
import { prisma } from "@/db/prisma";
import { calculateLevel } from "@/domain/xp/calculate-level";
import { setAttendanceAction } from "@/features/attendance/actions";
import { switchGroupAction } from "@/features/app/group-actions";
import { getCanManageGroup } from "@/features/app/roles";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { getDashboardData } from "@/features/dashboard/queries";

export default async function AppDashboardPage() {
  const { user, profile, group, organization } = await requireCurrentPlayerContext();
  const [{ nextEvent, levelConfigs, topPlayers, myAttendance }, userGroups, canManage] = await Promise.all([
    getDashboardData(group.id, profile.id, organization.id),
    prisma.playerProfile.findMany({
      where: { userId: user.id },
      include: {
        group: {
          include: {
            organization: true
          }
        }
      },
      orderBy: { createdAt: "asc" }
    }),
    getCanManageGroup(user.id, group.id)
  ]);
  const level = calculateLevel(profile.totalXp, levelConfigs);
  const goingCount =
    nextEvent?.attendance.filter((attendance) => attendance.registeredStatus === "GOING").length ?? 0;
  const startsAt = nextEvent?.startsAt
    ? new Intl.DateTimeFormat("pl-PL", {
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit"
      }).format(nextEvent.startsAt)
    : null;
  const deadline = nextEvent?.registrationDeadline
    ? new Intl.DateTimeFormat("pl-PL", {
        hour: "2-digit",
        minute: "2-digit"
      }).format(nextEvent.registrationDeadline)
    : null;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-court-orange">
            {organization.name}
          </p>
          <h1 className="text-2xl font-bold">Czesc, {user.name ?? "zawodniku"}</h1>
        </div>
        <div className="grid size-11 place-items-center rounded-full border border-white/10 bg-white/10 text-sm font-bold">
          OTC
        </div>
      </header>

      {userGroups.length > 1 ? (
        <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs font-bold uppercase text-slate-400">Moje grupy</p>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {userGroups.map((item) => {
              const isActive = item.groupId === group.id;

              return (
                <form key={item.groupId} action={switchGroupAction}>
                  <input type="hidden" name="groupId" value={item.groupId} />
                  <button
                    className={
                      isActive
                        ? "whitespace-nowrap rounded-md bg-court-orange px-3 py-2 text-sm font-bold text-black"
                        : "whitespace-nowrap rounded-md border border-white/15 px-3 py-2 text-sm font-bold text-white"
                    }
                  >
                    {item.group.organization.name}
                  </button>
                </form>
              );
            })}
          </div>
        </section>
      ) : null}

      {nextEvent ? (
        <section className="mt-6 rounded-lg border border-court-orange/40 bg-black/30 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-slate-300">Next game</p>
              <h2 className="mt-1 text-3xl font-black uppercase">{startsAt}</h2>
              <p className="mt-1 text-slate-300">{nextEvent.location}</p>
            </div>
            <div className="rounded-md bg-court-orange px-3 py-2 text-right text-black">
              <p className="text-xs font-bold uppercase">Gracze</p>
              <p className="text-xl font-black">
                {goingCount}/{nextEvent.maxPlayers}
              </p>
            </div>
          </div>

          <form action={setAttendanceAction} className="mt-5 grid grid-cols-2 gap-3">
            <input type="hidden" name="eventId" value={nextEvent.id} />
            <button
              name="status"
              value="GOING"
              className={
                myAttendance?.registeredStatus === "GOING"
                  ? "rounded-md bg-court-green px-4 py-3 font-bold text-black"
                  : "rounded-md border border-court-green/50 px-4 py-3 font-bold text-court-green"
              }
            >
              GRAM
            </button>
            <button
              name="status"
              value="NOT_GOING"
              className={
                myAttendance?.registeredStatus === "NOT_GOING"
                  ? "rounded-md bg-slate-200 px-4 py-3 font-bold text-black"
                  : "rounded-md border border-white/15 px-4 py-3 font-bold text-white"
              }
            >
              NIE GRAM
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2 text-sm text-slate-400">
            {deadline ? <span>Zapisy do {deadline}</span> : null}
            <span>Status: {formatAttendanceStatus(myAttendance?.registeredStatus)}</span>
          </div>
          <div className="mt-4 flex -space-x-2">
            {nextEvent.attendance
              .filter((attendance) => attendance.registeredStatus === "GOING")
              .slice(0, 8)
              .map((attendance) => (
                <div
                  key={attendance.id}
                  className="grid size-9 place-items-center rounded-full border border-court-black bg-white/10 text-xs font-bold"
                  title={attendance.playerProfile.displayName}
                >
                  {attendance.playerProfile.displayName.slice(0, 2).toUpperCase()}
                </div>
              ))}
          </div>
        </section>
      ) : (
        <section className="mt-6 rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-300">Next game</p>
          <h2 className="mt-2 text-2xl font-black">Brak nadchodzacego grania</h2>
          {canManage ? (
            <a href="/app/admin/events/new" className="mt-4 inline-block rounded-md bg-court-orange px-4 py-3 font-bold text-black">
              Dodaj gre
            </a>
          ) : null}
        </section>
      )}

      <section className="mt-5 grid grid-cols-2 gap-3">
        <Metric label="LVL" value={`${level.level}`} helper={level.name} />
        <Metric label="MMR" value={`${profile.currentMmr}`} />
        <Metric label="XP" value={`${profile.totalXp}`} />
        <Metric label="FORM" value="--" helper="soon" />
      </section>

      <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
        <p className="text-xs font-bold uppercase text-slate-400">Top MMR</p>
        <div className="mt-3 space-y-2">
          {topPlayers.map((player, index) => (
            <div key={player.id} className="flex items-center justify-between text-sm">
              <span>
                {index + 1}. {player.displayName}
              </span>
              <span className="font-bold text-court-orange">{player.currentMmr}</span>
            </div>
          ))}
        </div>
      </section>

      <BottomNav active="HOME" />
    </main>
  );
}

function Metric({ label, value, helper }: { label: string; value: string; helper?: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <p className="text-xs font-bold uppercase text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-black">{value}</p>
      {helper ? <p className="mt-1 text-xs text-slate-400">{helper}</p> : null}
    </div>
  );
}

function formatAttendanceStatus(status?: "GOING" | "NOT_GOING" | "WAITLIST" | "UNKNOWN") {
  if (status === "GOING") {
    return "GRAM";
  }

  if (status === "NOT_GOING") {
    return "NIE GRA";
  }

  return "UNKNOWN";
}
