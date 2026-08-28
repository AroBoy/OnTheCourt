import { BottomNav } from "@/components/app-shell/bottom-nav";
import { HelpHint } from "@/components/help/help-hint";
import { prisma } from "@/db/prisma";
import { setAttendanceAction } from "@/features/attendance/actions";
import { switchGroupAction } from "@/features/app/group-actions";
import { getCanManageGroup } from "@/features/app/roles";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { getDashboardData } from "@/features/dashboard/queries";
import { resolveMapsUrl } from "@/lib/maps";

export default async function AppDashboardPage() {
  const { user, profile, group, organization } = await requireCurrentPlayerContext();
  const [{ nextEvent, myAttendance }, userGroups, canManage] = await Promise.all([
    getDashboardData(group.id, profile.id, organization.id),
    getAvailableGroups(user.id),
    getCanManageGroup(user.id, group.id)
  ]);
  const goingCount =
    nextEvent?.attendance.filter((attendance) => attendance.registeredStatus === "GOING").length ?? 0;
  const startsAt = nextEvent?.startsAt
    ? new Intl.DateTimeFormat("pl-PL", {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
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
  const nextEventMapsUrl = nextEvent ? resolveMapsUrl(nextEvent.location, nextEvent.locationUrl) : null;
  const profileReady = isProfileReady(profile);
  const attendanceReady =
    myAttendance?.registeredStatus === "GOING" || myAttendance?.registeredStatus === "NOT_GOING";
  const hasProgress = profile.totalXp > 0 || profile.currentMmr !== 1000;
  const showPlayerGuide = !profileReady || !attendanceReady || !hasProgress;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-court-orange">
            {group.name}
          </p>
          <h1 className="text-2xl font-bold">Czesc, {user.name ?? "zawodniku"}</h1>
        </div>
        <div className="grid size-11 place-items-center rounded-full border border-white/10 bg-white/10 text-sm font-bold">
          OTC
        </div>
      </header>

      {showPlayerGuide ? (
        <section className="mt-5 rounded-lg border border-[color:var(--team-accent)]/30 bg-black/30 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase text-[var(--team-accent)]">Twoj start</p>
              <h2 className="mt-1 text-xl font-black">3 kroki do gry</h2>
            </div>
            <a href="/app/help" className="rounded-md border border-white/15 px-3 py-2 text-xs font-black">
              Pomoc
            </a>
          </div>
          <div className="mt-4 space-y-2">
            <StartStep done={profileReady}>Uzupelnij karte zawodnika</StartStep>
            <StartStep done={attendanceReady}>Ustaw status przy najblizszej grze</StartStep>
            <StartStep done={hasProgress}>Zdobadz pierwsze XP po meczu</StartStep>
          </div>
          <div className="mt-3">
            <HelpHint title="Co mam zrobic najpierw?">
              Najpierw uzupelnij profil, potem przy najblizszej grze kliknij GRAM albo NIE GRAM. Oceny i XP pojawia
              sie dopiero po zakonczonej grze.
            </HelpHint>
          </div>
        </section>
      ) : (
        <div className="mt-5">
          <a href="/app/help" className="inline-flex rounded-md border border-white/15 px-3 py-2 text-xs font-black text-slate-200">
            Jak to dziala?
          </a>
        </div>
      )}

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
                    {item.group.name}
                  </button>
                </form>
              );
            })}
          </div>
        </section>
      ) : null}

      {canManage ? (
        <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs font-bold uppercase text-slate-400">Panel admina</p>
          <h2 className="mt-1 text-xl font-black">{getAdminNextStep(nextEvent?.status)}</h2>
          <p className="mt-1 text-sm text-slate-400">
            {nextEvent ? getAdminNextStepHelper(nextEvent.status) : "Zacznij od dodania gry albo wyslania linku do grupy."}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <a href="/app/admin/events/new" className="rounded-md bg-[var(--team-accent)] px-3 py-3 text-center text-sm font-bold text-[var(--team-accent-text)]">
              Nowa gra
            </a>
            <a href="/app/admin/groups/new" className="rounded-md border border-white/15 px-3 py-3 text-center text-sm font-bold">
              Nowa grupa
            </a>
            <a href="/app/admin/invites" className="rounded-md border border-white/15 px-3 py-3 text-center text-sm font-bold">
              Zaproszenia
            </a>
            <a href="/app/admin/group" className="rounded-md border border-white/15 px-3 py-3 text-center text-sm font-bold">
              Role w grupie
            </a>
          </div>
        </section>
      ) : null}

      {nextEvent ? (
        <section className="mt-6 rounded-lg border border-[color:var(--team-accent)]/40 bg-black/30 p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-slate-300">Next game</p>
              <h2 className="mt-1 text-3xl font-black uppercase">{startsAt}</h2>
              <a
                href={nextEventMapsUrl ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex text-slate-300 underline decoration-white/20 underline-offset-4 hover:text-white"
              >
                {nextEvent.location}
              </a>
              <p className="mt-2 inline-flex rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-black uppercase text-slate-200">
                {formatEventStatus(nextEvent.status)}
              </p>
            </div>
            <div className="rounded-md bg-[var(--team-accent)] px-3 py-2 text-right text-[var(--team-accent-text)]">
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
            <a href="/app/admin/events/new" className="mt-4 inline-block rounded-md bg-[var(--team-accent)] px-4 py-3 font-bold text-[var(--team-accent-text)]">
              Dodaj gre
            </a>
          ) : null}
        </section>
      )}

      <BottomNav active="HOME" />
    </main>
  );
}

async function getAvailableGroups(userId: string) {
  const [profiles, managedOrganizations] = await Promise.all([
    prisma.playerProfile.findMany({
      where: { userId },
      include: {
        group: {
          include: {
            organization: true
          }
        }
      },
      orderBy: { createdAt: "asc" }
    }),
    prisma.organizationMembership.findMany({
      where: {
        userId,
        status: "ACTIVE",
        role: {
          in: ["OWNER", "ADMIN"]
        }
      },
      include: {
        organization: {
          include: {
            groups: {
              where: {
                status: "ACTIVE"
              },
              include: {
                organization: true
              },
              orderBy: {
                createdAt: "asc"
              }
            }
          }
        }
      }
    })
  ]);
  const groupsById = new Map(
    profiles.map((profile) => [
      profile.groupId,
      {
        groupId: profile.groupId,
        group: profile.group
      }
    ])
  );

  for (const membership of managedOrganizations) {
    for (const managedGroup of membership.organization.groups) {
      groupsById.set(managedGroup.id, {
        groupId: managedGroup.id,
        group: managedGroup
      });
    }
  }

  return [...groupsById.values()];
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

function StartStep({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-white/10 bg-white/[0.04] px-3 py-3">
      <span
        className={
          done
            ? "rounded-full bg-court-green px-2 py-1 text-[10px] font-black text-black"
            : "rounded-full border border-white/15 px-2 py-1 text-[10px] font-black text-slate-300"
        }
      >
        {done ? "OK" : "TODO"}
      </span>
      <p className="text-sm font-bold text-slate-100">{children}</p>
    </div>
  );
}

function isProfileReady(profile: {
  jerseyNumber: number | null;
  preferredPosition: unknown;
  favoriteTeam: string | null;
}) {
  return profile.jerseyNumber != null && Boolean(profile.preferredPosition) && Boolean(profile.favoriteTeam);
}

function formatEventStatus(status?: "OPEN" | "CLOSED" | "PLAYING" | "FINISHED" | "CANCELLED") {
  if (status === "OPEN") {
    return "Zapisy otwarte";
  }

  if (status === "CLOSED") {
    return "Zapisy zamkniete";
  }

  if (status === "PLAYING") {
    return "Gra trwa";
  }

  if (status === "FINISHED") {
    return "Po grze";
  }

  if (status === "CANCELLED") {
    return "Anulowana";
  }

  return "Brak statusu";
}

function getAdminNextStep(status?: "OPEN" | "CLOSED" | "PLAYING" | "FINISHED" | "CANCELLED") {
  if (!status) {
    return "Przygotuj pierwsza gre";
  }

  if (status === "OPEN") {
    return "Przed gra: zapisy i sklady";
  }

  if (status === "PLAYING") {
    return "W trakcie: tablica";
  }

  if (status === "FINISHED") {
    return "Po grze: oceny i nagrody";
  }

  return "Sprawdz status gry";
}

function getAdminNextStepHelper(status: "OPEN" | "CLOSED" | "PLAYING" | "FINISHED" | "CANCELLED") {
  if (status === "OPEN") {
    return "Zbieraj deklaracje GRAM/NIE GRAM, potem zaproponuj sklady i ewentualnie zrob transfery.";
  }

  if (status === "PLAYING") {
    return "Najwazniejsza jest tablica: punkty, kwarty i zakonczenie meczu.";
  }

  if (status === "FINISHED") {
    return "Otworz lub zamknij oceny, a system rozliczy XP i bonusy MMR.";
  }

  return "Wejdz w gre i wybierz kolejna akcje organizatora.";
}
