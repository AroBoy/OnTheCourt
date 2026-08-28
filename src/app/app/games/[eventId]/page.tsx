import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { HelpHint } from "@/components/help/help-hint";
import { setAttendanceAction } from "@/features/attendance/actions";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { GameTabSwipe } from "@/features/events/game-tab-swipe";
import { getCanManageGroup } from "@/features/app/roles";
import { finishEventAction } from "@/features/events/actions";
import { ScoreboardPanel } from "@/features/scoreboard/scoreboard-panel";
import {
  addEventGuestAction,
  deleteEventGuestAction,
  generateEventTeamsAction
} from "@/features/teams/actions";
import { TeamRoster } from "@/features/teams/team-roster";
import {
  claimHallContributionXpAction,
  finalizeVotingAction,
  submitAllVotesAction
} from "@/features/voting/actions";
import { prisma } from "@/db/prisma";
import { resolveMapsUrl } from "@/lib/maps";

const voteCategories = [
  { value: "GAME_MVP", label: "MVP", helper: "Najlepszy overall.", reward: 10, mmrReward: 20 },
  { value: "OFFENSIVE_PLAYER", label: "Strzelec", helper: "Punkty, kreacja, pewnosc.", reward: 5, mmrReward: 8 },
  { value: "BEST_DEFENDER", label: "Obronca", helper: "Presja, bloki, przechwyty.", reward: 5, mmrReward: 8 },
  { value: "REBOUNDER", label: "Zbierajacy", helper: "Kto czyscil tablice?", reward: 5, mmrReward: 6 },
  { value: "PLAYMAKER", label: "Rozgrywajacy", helper: "Podania i tempo gry.", reward: 5, mmrReward: 8 },
  { value: "TEAM_PLAYER", label: "Team player", helper: "Najlepsza gra dla zespolu.", reward: 5, mmrReward: 6 }
] as const;

export default async function EventPage({
  params,
  searchParams
}: {
  params: Promise<{ eventId: string }>;
  searchParams?: Promise<{
    awards?: string;
    finished?: string;
    rated?: string;
    teams?: string;
    tab?: string;
    match?: string;
    hallPaid?: string;
    updated?: string;
    guest?: string;
    guestRemoved?: string;
  }>;
}) {
  const { eventId } = await params;
  const paramsData = await searchParams;
  const { user, group, profile } = await requireCurrentPlayerContext();
  const [event, canManage, hallContributionXp] = await Promise.all([
    prisma.event.findFirst({
      where: {
        id: eventId,
        groupId: group.id
      },
      include: {
        attendance: {
          include: { playerProfile: true },
          orderBy: [{ registeredStatus: "asc" }, { statusChangedAt: "asc" }]
        },
        teams: {
          include: {
            members: {
              include: {
                playerProfile: true
              },
              orderBy: {
                playerProfile: {
                  currentMmr: "desc"
                }
              }
            }
          },
          orderBy: {
            sortOrder: "asc"
          }
        },
        guests: {
          orderBy: {
            createdAt: "asc"
          }
        },
        matches: {
          where: {
            status: {
              not: "CANCELLED"
            }
          },
          include: {
            teamA: true,
            teamB: true
          },
          orderBy: {
            createdAt: "desc"
          }
        },
        voteSessions: {
          where: {
            scope: "EVENT"
          },
          include: {
            choices: {
              include: {
                nominee: true,
                nomineeGuest: true
              }
            },
            results: {
              include: {
                winner: true
              },
              orderBy: {
                category: "asc"
              }
            }
          },
          orderBy: {
            createdAt: "desc"
          }
        },
        gameHighlights: {
          where: {
            playerProfileId: profile.id
          }
        }
      }
    }),
    getCanManageGroup(user.id, group.id),
    prisma.xpTransaction.findUnique({
      where: {
        idempotencyKey: `hall-contribution:${eventId}:${profile.id}`
      }
    })
  ]);

  if (!event) {
    notFound();
  }

  const going = event.attendance.filter((item) => item.registeredStatus === "GOING");
  const myAttendance = event.attendance.find((item) => item.playerProfileId === profile.id);
  const playedThisGame = myAttendance?.registeredStatus === "GOING";
  const nominees = going.filter((item) => item.playerProfileId !== profile.id);
  const voteSession = event.voteSessions[0];
  const hallContributionClaimed = Boolean(hallContributionXp);
  const startsAtLabel = formatGameDateTime(event.startsAt);
  const locationMapsUrl = resolveMapsUrl(event.location, event.locationUrl);
  const myHighlight = event.gameHighlights[0];
  const myVotes = voteSession?.choices.filter((choice) => choice.voterProfileId === profile.id) ?? [];
  const choicesByCategory = new Map(myVotes.map((choice) => [choice.category, choice]));
  const resultsByCategory = new Map(
    voteSession?.results.map((result) => [result.category, result]) ?? []
  );
  const voteSummariesByCategory = new Map(
    voteCategories.map((category) => {
      const choices = voteSession?.choices.filter((choice) => choice.category === category.value) ?? [];
      const counts = new Map<string, { name: string; count: number; kind: "PLAYER" | "GUEST" }>();

      for (const choice of choices) {
        const nomineeKey = choice.nomineeProfileId
          ? `player:${choice.nomineeProfileId}`
          : choice.nomineeGuestId
            ? `guest:${choice.nomineeGuestId}`
            : null;

        if (!nomineeKey) {
          continue;
        }

        const existing = counts.get(nomineeKey);
        counts.set(nomineeKey, {
          name: choice.nominee?.displayName ?? choice.nomineeGuest?.displayName ?? "Nieznany",
          count: (existing?.count ?? 0) + 1,
          kind: choice.nomineeGuestId ? "GUEST" : "PLAYER"
        });
      }

      const maxVotes = Math.max(0, ...[...counts.values()].map((item) => item.count));
      const winners = [...counts.values()].filter((item) => item.count === maxVotes && maxVotes > 0);

      return [
        category.value,
        {
          winners,
          votesCount: maxVotes
        }
      ];
    })
  );
  const assignedPlayerIds = new Set(
    event.teams.flatMap((team) => team.members.map((member) => member.playerProfileId))
  );
  const assignedGuestIds = new Set(
    event.guests.filter((guest) => guest.teamId).map((guest) => guest.id)
  );
  const rosterTeams = event.teams.map((team) => ({
    id: team.id,
    code: team.code,
    name: team.name,
    members: [
      ...team.members.map((member) => ({
        id: member.playerProfile.id,
        kind: "PLAYER" as const,
        displayName: member.playerProfile.displayName,
        currentMmr: member.playerProfile.currentMmr,
        jerseyNumber: member.playerProfile.jerseyNumber,
        preferredPosition: member.playerProfile.preferredPosition,
        secondaryPosition: member.playerProfile.secondaryPosition,
        skillLevel: null,
        note: null
      })),
      ...event.guests
        .filter((guest) => guest.teamId === team.id)
        .map((guest) => ({
          id: guest.id,
          kind: "GUEST" as const,
          displayName: guest.displayName,
          currentMmr: 0,
          jerseyNumber: null,
          preferredPosition: null,
          secondaryPosition: null,
          skillLevel: guest.skillLevel,
          note: guest.note
        }))
    ]
  }));
  const unassignedPlayers = going
    .filter((item) => !assignedPlayerIds.has(item.playerProfileId))
    .map((item) => ({
      id: item.playerProfile.id,
      kind: "PLAYER" as const,
      displayName: item.playerProfile.displayName,
      currentMmr: item.playerProfile.currentMmr,
      jerseyNumber: item.playerProfile.jerseyNumber,
      preferredPosition: item.playerProfile.preferredPosition,
      secondaryPosition: item.playerProfile.secondaryPosition,
      skillLevel: null,
      note: null
    }));
  const unassignedGuests = event.guests
    .filter((guest) => !assignedGuestIds.has(guest.id))
    .map((guest) => ({
      id: guest.id,
      kind: "GUEST" as const,
      displayName: guest.displayName,
      currentMmr: 0,
      jerseyNumber: null,
      preferredPosition: null,
      secondaryPosition: null,
      skillLevel: guest.skillLevel,
      note: guest.note
    }));
  const voteNominees = [
    ...nominees.map((item) => ({
      value: `player:${item.playerProfileId}`,
      label: item.playerProfile.displayName
    })),
    ...event.guests.map((guest) => ({
      value: `guest:${guest.id}`,
      label: `${guest.displayName} (gosc)`
    }))
  ];
  const selectedTab = resolveSelectedTab(paramsData?.tab, event.status);
  const activeMatch =
    event.matches.find((match) => match.id === paramsData?.match) ?? event.matches[0] ?? null;
  const matchOptions = [...event.matches]
    .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime())
    .map((match, index) => ({
      id: match.id,
      label: `Mecz ${index + 1}`,
      scoreA: match.scoreA ?? 0,
      scoreB: match.scoreB ?? 0,
      status: match.status
    }));
  const hasMainTeams =
    event.teams.some((team) => team.code === "WHITE") &&
    event.teams.some((team) => team.code === "BLACK");
  const scoreboardMatch = activeMatch
    ? {
        id: activeMatch.id,
        eventId: activeMatch.eventId,
        teamAName: activeMatch.teamA.name,
        teamBName: activeMatch.teamB.name,
        scoreA: activeMatch.scoreA ?? 0,
        scoreB: activeMatch.scoreB ?? 0,
        period: activeMatch.period,
        status: activeMatch.status,
        clockSecondsRemaining: activeMatch.clockSecondsRemaining,
        clockRunning: activeMatch.clockRunning,
        clockStartedAt: activeMatch.clockStartedAt?.toISOString() ?? null
      }
    : null;
  const attendancePanel = (
    <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-center justify-between">
        <p className="font-bold">Twoj status</p>
        <p className="text-sm text-court-orange">{formatAttendanceStatus(myAttendance?.registeredStatus)}</p>
      </div>
      {event.status === "FINISHED" ? (
        <p className="mt-3 text-sm text-slate-300">Gra jest zakonczona, zapisy sa zamkniete.</p>
      ) : (
        <>
          <form action={setAttendanceAction} className="mt-4 grid grid-cols-2 gap-3">
            <input type="hidden" name="eventId" value={event.id} />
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
                  : "rounded-md border border-white/15 px-4 py-3 font-bold"
              }
            >
              NIE GRAM
            </button>
          </form>
          <div className="mt-3">
            <HelpHint title="Co oznacza status?">
              GRAM oznacza, ze liczysz sie do listy zawodnikow i skladow. NIE GRAM pomaga grupie wiedziec, ze nie
              trzeba na Ciebie czekac. Bez wyboru zostaje UNKNOWN.
            </HelpHint>
          </div>
        </>
      )}
    </section>
  );
  const playersList = (
    <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <h2 className="text-lg font-black">Lista graczy {going.length}/{event.maxPlayers}</h2>
      <div className="mt-3 space-y-2">
        {going.map((item) => (
          <div key={item.id} className="flex items-center justify-between rounded-md bg-black/20 px-3 py-2">
            <span>{item.playerProfile.displayName}</span>
            <span className="text-sm text-slate-400">MMR {item.playerProfile.currentMmr}</span>
          </div>
        ))}
        {event.guests.map((guest) => (
          <div key={guest.id} className="flex items-center justify-between rounded-md border border-amber-300/20 bg-amber-300/10 px-3 py-2">
            <span className="font-bold">{guest.displayName}</span>
            <span className="text-sm text-amber-100">GOSC · {guest.skillLevel ?? "--"}</span>
          </div>
        ))}
      </div>
      {event.guests.length > 0 ? (
        <p className="mt-2 text-xs text-slate-500">
          Goscie sa dodani tylko do tej gry i nie maja XP/MMR.
        </p>
      ) : null}
    </section>
  );
  const organizerPanel =
    canManage && event.status !== "FINISHED" && event.status !== "CANCELLED" ? (
      <section className="mt-5 rounded-lg border border-[color:var(--team-accent)]/30 bg-black/30 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-[var(--team-accent)]">Panel organizatora</p>
            <h2 className="mt-1 text-xl font-black">{getOrganizerStep(event.status)}</h2>
          </div>
          <span className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-xs font-black uppercase text-slate-200">
            {formatEventStatus(event.status)}
          </span>
        </div>
        <div className="mt-4 grid gap-2 text-sm text-slate-300">
          <AdminFlowItem active={event.status === "OPEN" || event.status === "CLOSED"}>
            Zapisy i potwierdzeni gracze
          </AdminFlowItem>
          <AdminFlowItem active={event.status === "OPEN" || event.status === "CLOSED"}>
            Sklady: propozycja MMR + reczne transfery
          </AdminFlowItem>
          <AdminFlowItem active={event.status === "PLAYING"}>
            Tablica: punkty, kwarty, zegar
          </AdminFlowItem>
          <AdminFlowItem active={false}>
            Po meczu: oceny, XP i MMR
          </AdminFlowItem>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link href={`/app/games/${event.id}?tab=lineups`} className="rounded-md border border-white/15 px-4 py-3 text-center font-bold">
            Przejdz do skladow
          </Link>
          <Link href={`/app/games/${event.id}?tab=scoreboard`} className="rounded-md border border-white/15 px-4 py-3 text-center font-bold">
            Otworz tablice
          </Link>
        </div>
        <form action={finishEventAction} className="mt-3">
          <input type="hidden" name="eventId" value={event.id} />
          <ConfirmActionButton
            message="Czy na pewno chcesz zakonczyc gre i przejsc do ocen?"
            className="w-full rounded-md bg-[var(--team-accent)] px-4 py-3 font-bold text-[var(--team-accent-text)]"
          >
            Zakoncz gre i otworz oceny
          </ConfirmActionButton>
        </form>
      </section>
    ) : null;
  const lineupsPanel = (
    <>
      {canManage && going.length + event.guests.length >= 2 ? (
        <section className="mt-5 rounded-lg border border-court-blue/30 bg-court-blue/10 p-4">
          <p className="text-sm font-bold text-blue-100">Panel skladow</p>
          <p className="mt-1 text-sm text-slate-300">
            Propozycja dzieli graczy i gosci rowno, minimalizuje roznice sily skladow i rozdziela centrow C.
          </p>
          <form action={generateEventTeamsAction} className="mt-4">
            <input type="hidden" name="eventId" value={event.id} />
            <button className="w-full rounded-md bg-court-blue px-4 py-3 font-bold text-black">
              Podziel sklady
            </button>
          </form>
        </section>
      ) : null}
      {canManage && event.status !== "FINISHED" && event.status !== "CANCELLED" ? (
        <section className="mt-5 rounded-lg border border-amber-300/30 bg-amber-300/10 p-4">
          <p className="text-sm font-bold text-amber-100">Gosc jednorazowy</p>
          <p className="mt-1 text-sm text-slate-300">
            Dodaj osobe bez konta tylko do tej gry. Gosc nie liczy sie do MMR, XP ani profilu.
          </p>
          <form action={addEventGuestAction} className="mt-4 grid gap-3">
            <input type="hidden" name="eventId" value={event.id} />
            <label className="block">
              <span className="text-xs font-bold uppercase text-slate-400">Ksywa</span>
              <input
                name="displayName"
                required
                maxLength={60}
                placeholder="np. Bartek od Kuby"
                className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-amber-200"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-bold uppercase text-slate-400">Poziom</span>
                <select
                  name="skillLevel"
                  defaultValue="3"
                  className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-amber-200"
                >
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                  <option value="5">5</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold uppercase text-slate-400">Sklad</span>
                <select
                  name="teamCode"
                  defaultValue="UNASSIGNED"
                  className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-amber-200"
                >
                  <option value="UNASSIGNED">Bez</option>
                  <option value="WHITE">Biali</option>
                  <option value="BLACK">Czarni</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold uppercase text-slate-400">Notatka</span>
              <input
                name="note"
                maxLength={160}
                placeholder="opcjonalnie"
                className="mt-1 w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-amber-200"
              />
            </label>
            <button className="rounded-md bg-amber-300 px-4 py-3 font-bold text-black">
              Dodaj goscia
            </button>
          </form>
        </section>
      ) : null}
      {event.teams.length > 0 || event.guests.length > 0 ? (
        <TeamRoster
          eventId={event.id}
          teams={rosterTeams}
          unassignedPlayers={[...unassignedPlayers, ...unassignedGuests]}
          canManage={canManage}
          deleteGuestAction={deleteEventGuestAction}
        />
      ) : (
        <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs font-bold uppercase text-court-orange">Sklady</p>
          <h2 className="mt-1 text-xl font-black">Brak zapisanych skladow</h2>
          <p className="mt-2 text-sm text-slate-300">
            Lista graczy jest w zakladce Info. Tutaj beda widoczne tylko gotowe sklady Biali i Czarni.
          </p>
        </section>
      )}
    </>
  );
  const ratingsPanel = (
    <>
      {canManage && event.status === "FINISHED" && voteSession?.status === "OPEN" ? (
        <section className="mt-5 rounded-lg border border-amber-300/40 bg-amber-300/10 p-4">
          <p className="text-sm font-bold text-amber-100">Zamkniecie ocen</p>
          <p className="mt-1 text-sm text-slate-300">
            Po zamknieciu system policzy zwyciezcow, przyzna XP oraz bonus MMR. MVP dostaje najwiekszy wzrost.
          </p>
          <form action={finalizeVotingAction} className="mt-4">
            <input type="hidden" name="eventId" value={event.id} />
            <ConfirmActionButton
              message="Czy na pewno chcesz zamknac oceny i przyznac nagrody?"
              className="w-full rounded-md bg-amber-300 px-4 py-3 font-bold text-black"
            >
              Zamknij oceny i przyznaj nagrody
            </ConfirmActionButton>
          </form>
        </section>
      ) : null}
      {event.status === "FINISHED" ? (
        <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase text-court-orange">Oceny po grze</p>
              <h2 className="mt-1 text-xl font-black">Oddaj glosy</h2>
            </div>
            <p className="rounded-md bg-white/10 px-3 py-2 text-sm font-bold">
              {myVotes.length}/{voteCategories.length}
            </p>
          </div>
          <div className="mt-3">
            <HelpHint title="Jak dziala glosowanie?">
              Glosy sa tajne. Za oddanie glosu w kazdej kategorii dostajesz +1 XP. Jesli kilka osob ma najwiecej
              glosow w kategorii, kazda z nich dostaje nagrode.
            </HelpHint>
          </div>

          {playedThisGame ? (
            <section className="mt-4 rounded-md border border-white/10 bg-black/20 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-black">Zrzutka na hale</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Odhacz po dorzuceniu sie do hali. Bonus: +1 XP raz na gre.
                  </p>
                </div>
                <p className="rounded-md bg-white/10 px-2 py-1 text-xs font-black text-slate-200">+1 XP</p>
              </div>
              {hallContributionClaimed ? (
                <div className="mt-3 flex items-center gap-2 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-3 text-sm font-bold text-green-100">
                  <span className="grid size-5 place-items-center rounded border border-court-green bg-court-green text-xs text-black">
                    ✓
                  </span>
                  Zrzutka odhaczona
                </div>
              ) : (
                <form action={claimHallContributionXpAction} className="mt-3">
                  <input type="hidden" name="eventId" value={event.id} />
                  <button className="flex w-full items-center gap-2 rounded-md border border-white/15 px-3 py-3 text-left text-sm font-bold">
                    <span className="grid size-5 place-items-center rounded border border-white/30 text-xs" />
                    Odhacz zrzutke i dodaj +1 XP
                  </button>
                </form>
              )}
            </section>
          ) : null}

          {voteSession?.status === "FINALIZED" ? (
            <div className="mt-4 rounded-md border border-white/10 bg-black/20 p-3">
              <p className="text-sm font-bold">Glosowanie jest zamkniete.</p>
              <p className="mt-1 text-sm text-slate-400">
                Wyniki, XP i bonusy MMR sa ponizej. Przy remisie nagrode dostaje kazdy lider kategorii.
              </p>
            </div>
          ) : !playedThisGame ? (
            <p className="mt-4 text-sm text-slate-300">
              Glosowac moga tylko gracze zapisani jako GRAM w tej grze.
            </p>
          ) : voteNominees.length === 0 ? (
            <p className="mt-4 text-sm text-slate-300">
              Do ocen potrzeba przynajmniej dwoch uczestnikow.
            </p>
          ) : (
            <form action={submitAllVotesAction} className="mt-4 space-y-3">
              <input type="hidden" name="eventId" value={event.id} />
              {voteCategories.map((category) => {
                const selectedChoice = choicesByCategory.get(category.value);
                const selectedValue = selectedChoice?.nomineeProfileId
                  ? `player:${selectedChoice.nomineeProfileId}`
                  : selectedChoice?.nomineeGuestId
                    ? `guest:${selectedChoice.nomineeGuestId}`
                    : "";

                return (
                  <div
                    key={category.value}
                    className="rounded-md border border-white/10 bg-black/20 p-3"
                  >
                    <label className="block">
                      <span className="text-sm font-bold">{category.label}</span>
                      <span className="mt-0.5 block text-xs text-slate-400">{category.helper}</span>
                      <span className="mt-1 block text-xs text-slate-500">
                        Za glos +1 XP · zwyciezca +{category.reward} XP i +{category.mmrReward} MMR
                      </span>
                      <select
                        name={category.value}
                        defaultValue={selectedValue}
                        required
                        className="mt-3 w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-court-blue"
                      >
                        <option value="" disabled>
                          Wybierz gracza
                        </option>
                        {voteNominees.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                );
              })}
              <label className="block rounded-md border border-white/10 bg-black/20 p-3">
                <span className="text-sm font-bold">Najlepsza akcja meczu</span>
                <span className="mt-0.5 block text-xs text-slate-400">
                  Opcjonalnie opisz akcje, ktora najbardziej zapadla Ci w pamiec.
                </span>
                <textarea
                  name="bestAction"
                  defaultValue={myHighlight?.text ?? ""}
                  maxLength={280}
                  rows={3}
                  placeholder="np. blok przy remisie, trojka z rogu, asysta za plecami..."
                  className="mt-3 w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-white outline-none focus:border-court-blue"
                />
              </label>
              <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
                Zapisz wszystkie oceny
              </button>
            </form>
          )}
        </section>
      ) : (
        <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
          <p className="text-xs font-bold uppercase text-court-orange">Oceny po grze</p>
          <h2 className="mt-1 text-xl font-black">Jeszcze nie teraz</h2>
          <p className="mt-2 text-sm text-slate-300">
            Oceny pojawia sie tutaj po zakonczeniu gry.
          </p>
        </section>
      )}
      {event.status === "FINISHED" && voteSession?.status === "FINALIZED" ? (
        <section className="mt-5 rounded-lg border border-amber-300/40 bg-[#17120b] p-4">
          <p className="text-xs font-bold uppercase text-amber-200">Nagrody meczu</p>
          <h2 className="mt-1 text-xl font-black">Wyniki ocen</h2>
          <div className="mt-4 space-y-2">
            {voteCategories.map((category) => {
              const result = resultsByCategory.get(category.value);
              const summary = voteSummariesByCategory.get(category.value);
              const winnerLabel = formatWinnersLabel(summary?.winners ?? []);
              const hasPlayerWinner = summary?.winners.some((winner) => winner.kind === "PLAYER") ?? false;

              return (
                <div
                  key={category.value}
                  className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-black/25 px-3 py-3"
                >
                  <div>
                    <p className="text-sm font-black">{category.label}</p>
                    <p className="text-xs text-slate-400">
                      {winnerLabel} · {summary?.votesCount ?? result?.votesCount ?? 0} gl.
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="rounded-md bg-amber-300 px-3 py-2 text-sm font-black text-black">
                      +{hasPlayerWinner ? category.reward : 0} XP
                    </p>
                    <p className="mt-1 text-xs font-bold text-amber-100">
                      +{hasPlayerWinner ? category.mmrReward : 0} MMR
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </>
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5 sm:max-w-2xl sm:px-5 lg:max-w-6xl lg:px-6">
      <p className="inline-flex rounded-full border border-[color:var(--team-accent)]/40 bg-[var(--team-soft-accent)] px-3 py-1 text-xs font-black uppercase text-[var(--team-accent)]">
        {formatEventStatus(event.status)}
      </p>
      <div className="mt-1 flex items-start justify-between gap-3">
        <h1 className="text-3xl font-black">{event.title}</h1>
        {canManage ? (
          <Link
            href={`/app/admin/events/${event.id}/edit`}
            className="shrink-0 rounded-md border border-white/15 px-3 py-2 text-sm font-bold"
          >
            Edytuj
          </Link>
        ) : null}
      </div>
      <p className="mt-2 text-base font-black text-white">{startsAtLabel}</p>
      <a
        href={locationMapsUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-flex text-slate-300 underline decoration-white/20 underline-offset-4 hover:text-white"
      >
        {event.location}
      </a>

      {paramsData?.finished ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Gra zakonczona. Oceny sa otwarte.
        </div>
      ) : null}
      {paramsData?.updated ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Zmiany gry zapisane.
        </div>
      ) : null}
      {paramsData?.rated ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Glos zapisany. +1 XP za oddanie glosu w kategorii.
        </div>
      ) : null}
      {paramsData?.hallPaid ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Zrzutka odhaczona. +1 XP dopisany do profilu.
        </div>
      ) : null}
      {paramsData?.awards ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Oceny zamkniete. Zwyciezcy kategorii dostali XP i bonus MMR.
        </div>
      ) : null}
      {paramsData?.teams ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Sklady zapisane.
        </div>
      ) : null}
      {paramsData?.guest ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Gosc dodany do tej gry.
        </div>
      ) : null}
      {paramsData?.guestRemoved ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Gosc usuniety z tej gry.
        </div>
      ) : null}

      <nav className="mt-5 grid grid-cols-4 gap-2 rounded-lg border border-white/10 bg-white/[0.04] p-1 text-center text-xs font-black">
        <GameTab href={`/app/games/${event.id}?tab=info`} active={selectedTab === "info"}>
          Info
        </GameTab>
        <GameTab href={`/app/games/${event.id}?tab=lineups`} active={selectedTab === "lineups"}>
          Sklady
        </GameTab>
        <GameTab href={`/app/games/${event.id}?tab=scoreboard`} active={selectedTab === "scoreboard"}>
          Tablica
        </GameTab>
        <GameTab href={`/app/games/${event.id}?tab=ratings`} active={selectedTab === "ratings"}>
          Oceny
        </GameTab>
      </nav>

      <GameTabSwipe eventId={event.id} selectedTab={selectedTab}>
        {selectedTab === "info" ? (
          <>
            {organizerPanel}
            {attendancePanel}
            {playersList}
          </>
        ) : null}

        {selectedTab === "lineups" ? lineupsPanel : null}

        {selectedTab === "scoreboard" ? (
          <ScoreboardPanel
            eventId={event.id}
            match={scoreboardMatch}
            matches={matchOptions}
            canManage={canManage}
            canStart={hasMainTeams}
            eventStatus={event.status}
          />
        ) : null}

        {selectedTab === "ratings" ? ratingsPanel : null}
      </GameTabSwipe>

      <BottomNav active="GAMES" />
    </main>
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

function formatEventStatus(status: "OPEN" | "CLOSED" | "PLAYING" | "FINISHED" | "CANCELLED") {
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

  return "Anulowana";
}

function formatGameDateTime(date: Date) {
  return new Intl.DateTimeFormat("pl-PL", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function getOrganizerStep(status: "OPEN" | "CLOSED" | "PLAYING" | "FINISHED" | "CANCELLED") {
  if (status === "PLAYING") {
    return "Prowadz tablice";
  }

  if (status === "OPEN" || status === "CLOSED") {
    return "Przygotuj gre";
  }

  if (status === "FINISHED") {
    return "Rozlicz oceny";
  }

  return "Gra anulowana";
}

function AdminFlowItem({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <div
      className={
        active
          ? "rounded-md border border-[color:var(--team-accent)]/40 bg-[var(--team-soft-accent)] px-3 py-2 font-bold text-white"
          : "rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-slate-400"
      }
    >
      {children}
    </div>
  );
}

function formatWinnersLabel(winners: Array<{ name: string; count: number; kind: "PLAYER" | "GUEST" }>) {
  if (winners.length === 0) {
    return "Brak glosow";
  }

  if (winners.length === 1) {
    return formatWinnerName(winners[0]);
  }

  return `Remis: ${winners.map(formatWinnerName).join(", ")}`;
}

function formatWinnerName(winner: { name: string; kind: "PLAYER" | "GUEST" }) {
  return winner.kind === "GUEST" ? `${winner.name} (gosc)` : winner.name;
}

function resolveSelectedTab(tab: string | undefined, status: "OPEN" | "CLOSED" | "PLAYING" | "FINISHED" | "CANCELLED") {
  if (tab === "info" || tab === "lineups" || tab === "scoreboard" || tab === "ratings") {
    return tab;
  }

  if (status === "FINISHED") {
    return "ratings";
  }

  if (status === "PLAYING") {
    return "scoreboard";
  }

  return "lineups";
}

function GameTab({
  href,
  active,
  children
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={
        active
          ? "rounded-md bg-court-orange px-2 py-2 text-black"
          : "rounded-md px-2 py-2 text-slate-300"
      }
    >
      {children}
    </Link>
  );
}
