"use client";

import { type DragEvent, useMemo, useState, useTransition } from "react";
import type { PositionCode, TeamCode } from "@prisma/client";

type RosterMember = {
  id: string;
  kind: "PLAYER" | "GUEST";
  displayName: string;
  currentMmr: number;
  jerseyNumber: number | null;
  preferredPosition: PositionCode | null;
  secondaryPosition: PositionCode | null;
  skillLevel?: number | null;
  note?: string | null;
};

type RosterTeam = {
  id: string;
  code: TeamCode;
  name: string;
  members: RosterMember[];
};

type RosterTarget = TeamCode | "RESERVE";

export function TeamRoster({
  eventId,
  teams,
  unassignedPlayers,
  canManage,
  deleteGuestAction
}: {
  eventId: string;
  teams: RosterTeam[];
  unassignedPlayers: RosterMember[];
  canManage: boolean;
  deleteGuestAction?: (formData: FormData) => void | Promise<void>;
}) {
  const [localTeams, setLocalTeams] = useState(teams);
  const [localUnassignedPlayers, setLocalUnassignedPlayers] = useState(unassignedPlayers);
  const [isPending, startTransition] = useTransition();
  const visibleTeams = useMemo(() => ensureMainTeams(localTeams), [localTeams]);
  const whiteTeam = visibleTeams.find((team) => team.code === "WHITE");
  const blackTeam = visibleTeams.find((team) => team.code === "BLACK");
  const whiteMmr = sumMmr(whiteTeam?.members ?? []);
  const blackMmr = sumMmr(blackTeam?.members ?? []);
  const mmrDiff = Math.abs(whiteMmr - blackMmr);

  function moveMember(memberId: string, targetCode: RosterTarget) {
    if (!canManage || !["WHITE", "BLACK", "RESERVE"].includes(targetCode)) {
      return;
    }

    const member = [...localTeams.flatMap((team) => team.members), ...localUnassignedPlayers].find(
      (item) => item.id === memberId
    );

    if (!member) {
      return;
    }

    if (targetCode === "RESERVE") {
      setLocalTeams((currentTeams) =>
        ensureMainTeams(currentTeams).map((team) => ({
          ...team,
          members: team.members.filter((item) => item.id !== memberId)
        }))
      );
      setLocalUnassignedPlayers((currentPlayers) => upsertMember(currentPlayers, member));
    } else {
      setLocalTeams((currentTeams) =>
        ensureMainTeams(currentTeams).map((team) => ({
          ...team,
          members:
            team.code === targetCode
              ? upsertMember(team.members.filter((item) => item.id !== memberId), member)
              : team.members.filter((item) => item.id !== memberId)
        }))
      );
      setLocalUnassignedPlayers((currentPlayers) =>
        currentPlayers.filter((item) => item.id !== memberId)
      );
    }

    startTransition(async () => {
      const response = await fetch(`/api/events/${eventId}/teams/move`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          ...(member.kind === "PLAYER" ? { playerProfileId: memberId } : { guestId: memberId }),
          teamCode: targetCode
        })
      });

      if (!response.ok) {
        setLocalTeams(teams);
        setLocalUnassignedPlayers(unassignedPlayers);
      }
    });
  }

  return (
    <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase text-court-orange">Sklady</p>
          <h2 className="mt-1 text-xl font-black">Biali vs Czarni</h2>
          <p className="mt-1 text-sm text-slate-400">
            MMR {whiteMmr} : {blackMmr} · roznica {mmrDiff}
          </p>
        </div>
        {isPending ? <p className="text-xs font-bold uppercase text-amber-200">Zapis...</p> : null}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 landscape:grid-cols-2">
        {visibleTeams.map((team) => (
          <TeamColumn
            key={team.code}
            eventId={eventId}
            team={team}
            canManage={canManage}
            onMove={moveMember}
            otherTeamCode={team.code === "WHITE" ? "BLACK" : "WHITE"}
            deleteGuestAction={deleteGuestAction}
          />
        ))}
      </div>

      {localUnassignedPlayers.length > 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-amber-300/30 bg-black/20 p-3">
          <p className="text-sm font-black">Bez składu</p>
          <p className="mt-1 text-xs text-slate-400">
            Ci gracze sa zapisani jako GRAM, ale nie ma ich jeszcze w skladach.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 landscape:grid-cols-2">
            {localUnassignedPlayers.map((player) => (
              <MemberRow
                key={player.id}
                member={player}
                canManage={canManage}
                draggable
                onDragStart={(memberId, event) => {
                  event.dataTransfer.setData("text/plain", memberId);
                }}
                actionLabel="Do bialych"
                secondaryActionLabel="Do czarnych"
                onAction={() => moveMember(player.id, "WHITE")}
                onSecondaryAction={() => moveMember(player.id, "BLACK")}
                eventId={eventId}
                deleteGuestAction={deleteGuestAction}
              />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function TeamColumn({
  eventId,
  team,
  canManage,
  onMove,
  otherTeamCode,
  deleteGuestAction
}: {
  eventId: string;
  team: RosterTeam;
  canManage: boolean;
  onMove: (playerId: string, targetCode: RosterTarget) => void;
  otherTeamCode: TeamCode;
  deleteGuestAction?: (formData: FormData) => void | Promise<void>;
}) {
  const isWhite = team.code === "WHITE";

  return (
    <div
      onDragOver={(event) => {
        if (canManage) {
          event.preventDefault();
        }
      }}
      onDrop={(event) => {
        if (!canManage) {
          return;
        }

        event.preventDefault();
        const playerId = event.dataTransfer.getData("text/plain");

        if (playerId) {
          onMove(playerId, team.code);
        }
      }}
      className={`rounded-md border p-3 ${
        isWhite
          ? "border-white/30 bg-white/[0.08]"
          : "border-slate-700 bg-black/35"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-black">{team.name}</p>
        <p className="text-sm text-slate-400">
          {team.members.length} os. · {sumMmr(team.members)} MMR
        </p>
      </div>
      <div className="mt-3 space-y-2">
        {team.members.map((player) => (
          <MemberRow
            key={player.id}
            member={player}
            canManage={canManage}
            draggable
            onDragStart={(memberId, event) => {
              event.dataTransfer.setData("text/plain", memberId);
            }}
            actionLabel={otherTeamCode === "WHITE" ? "Do białych" : "Do czarnych"}
            reserveActionLabel="Rezerwa"
            onAction={() => onMove(player.id, otherTeamCode)}
            onReserveAction={() => onMove(player.id, "RESERVE")}
            eventId={eventId}
            deleteGuestAction={deleteGuestAction}
          />
        ))}
        {team.members.length === 0 ? (
          <p className="rounded-md border border-dashed border-white/10 px-3 py-4 text-center text-sm text-slate-500">
            Przeciagnij tutaj zawodnika
          </p>
        ) : null}
      </div>
    </div>
  );
}

function MemberRow({
  member,
  canManage,
  draggable = false,
  actionLabel,
  secondaryActionLabel,
  reserveActionLabel,
  onAction,
  onSecondaryAction,
  onReserveAction,
  onDragStart,
  eventId,
  deleteGuestAction
}: {
  member: RosterMember;
  canManage: boolean;
  draggable?: boolean;
  actionLabel?: string;
  secondaryActionLabel?: string;
  reserveActionLabel?: string;
  onAction?: () => void;
  onSecondaryAction?: () => void;
  onReserveAction?: () => void;
  onDragStart?: (playerId: string, event: DragEvent<HTMLDivElement>) => void;
  eventId: string;
  deleteGuestAction?: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <div
      draggable={canManage && draggable}
      onDragStart={(event) => onDragStart?.(member.id, event)}
      className="rounded-md border border-white/10 bg-black/25 px-3 py-2"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between landscape:flex-row landscape:items-center landscape:justify-between">
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <p className="truncate font-bold">{member.displayName}</p>
            {member.kind === "GUEST" ? (
              <span className="shrink-0 rounded border border-amber-300/40 bg-amber-300/10 px-1.5 py-0.5 text-[10px] font-black text-amber-100">
                GOSC
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-400">
            {member.kind === "GUEST"
              ? `Poziom ${member.skillLevel ?? "--"} · bez MMR`
              : `#${member.jerseyNumber ?? "--"} · ${formatPositions(member)} · MMR ${member.currentMmr}`}
          </p>
          {member.kind === "GUEST" && member.note ? (
            <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{member.note}</p>
          ) : null}
        </div>
        {canManage && actionLabel && onAction ? (
          <div className="flex shrink-0 flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={onAction}
              className="rounded-md border border-white/15 px-2 py-1 text-xs font-bold text-slate-200"
            >
              {actionLabel}
            </button>
            {secondaryActionLabel && onSecondaryAction ? (
              <button
                type="button"
                onClick={onSecondaryAction}
                className="rounded-md border border-white/15 px-2 py-1 text-xs font-bold text-slate-200"
              >
                {secondaryActionLabel}
              </button>
            ) : null}
            {reserveActionLabel && onReserveAction ? (
              <button
                type="button"
                onClick={onReserveAction}
                className="rounded-md border border-amber-300/30 px-2 py-1 text-xs font-bold text-amber-100"
              >
                {reserveActionLabel}
              </button>
            ) : null}
            {member.kind === "GUEST" && deleteGuestAction ? (
              <form action={deleteGuestAction}>
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="guestId" value={member.id} />
                <button
                  type="submit"
                  className="rounded-md border border-red-300/30 px-2 py-1 text-xs font-bold text-red-100"
                >
                  Usun
                </button>
              </form>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ensureMainTeams(teams: RosterTeam[]) {
  const white = teams.find((team) => team.code === "WHITE") ?? {
    id: "white-placeholder",
    code: "WHITE" as TeamCode,
    name: "Biali",
    members: []
  };
  const black = teams.find((team) => team.code === "BLACK") ?? {
    id: "black-placeholder",
    code: "BLACK" as TeamCode,
    name: "Czarni",
    members: []
  };

  return [white, black];
}

function upsertMember(members: RosterMember[], member: RosterMember) {
  if (members.some((item) => item.id === member.id)) {
    return members;
  }

  return [...members, member].sort((left, right) => right.currentMmr - left.currentMmr);
}

function sumMmr(members: RosterMember[]) {
  return members.reduce((sum, member) => sum + member.currentMmr, 0);
}

function formatPositions(member: RosterMember) {
  return [member.preferredPosition, member.secondaryPosition].filter(Boolean).join("/") || "--";
}
