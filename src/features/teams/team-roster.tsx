"use client";

import { type DragEvent, useMemo, useState, useTransition } from "react";
import type { PositionCode, TeamCode } from "@prisma/client";

type RosterPlayer = {
  id: string;
  displayName: string;
  currentMmr: number;
  jerseyNumber: number | null;
  preferredPosition: PositionCode | null;
  secondaryPosition: PositionCode | null;
};

type RosterTeam = {
  id: string;
  code: TeamCode;
  name: string;
  members: RosterPlayer[];
};

export function TeamRoster({
  eventId,
  teams,
  unassignedPlayers,
  canManage
}: {
  eventId: string;
  teams: RosterTeam[];
  unassignedPlayers: RosterPlayer[];
  canManage: boolean;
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

  function movePlayer(playerId: string, targetCode: TeamCode) {
    if (!canManage || targetCode !== "WHITE" && targetCode !== "BLACK") {
      return;
    }

    const player = [...localTeams.flatMap((team) => team.members), ...localUnassignedPlayers].find(
      (item) => item.id === playerId
    );

    if (!player) {
      return;
    }

    setLocalTeams((currentTeams) =>
      ensureMainTeams(currentTeams).map((team) => ({
        ...team,
        members:
          team.code === targetCode
            ? upsertPlayer(team.members.filter((member) => member.id !== playerId), player)
            : team.members.filter((member) => member.id !== playerId)
      }))
    );
    setLocalUnassignedPlayers((currentPlayers) =>
      currentPlayers.filter((item) => item.id !== playerId)
    );

    startTransition(async () => {
      const response = await fetch(`/api/events/${eventId}/teams/move`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          playerProfileId: playerId,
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
            team={team}
            canManage={canManage}
            onMove={movePlayer}
            otherTeamCode={team.code === "WHITE" ? "BLACK" : "WHITE"}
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
              <PlayerRow
                key={player.id}
                player={player}
                canManage={canManage}
                draggable
                onDragStart={(playerId, event) => {
                  event.dataTransfer.setData("text/plain", playerId);
                }}
                actionLabel="Do bialych"
                secondaryActionLabel="Do czarnych"
                onAction={() => movePlayer(player.id, "WHITE")}
                onSecondaryAction={() => movePlayer(player.id, "BLACK")}
              />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function TeamColumn({
  team,
  canManage,
  onMove,
  otherTeamCode
}: {
  team: RosterTeam;
  canManage: boolean;
  onMove: (playerId: string, targetCode: TeamCode) => void;
  otherTeamCode: TeamCode;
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
          <PlayerRow
            key={player.id}
            player={player}
            canManage={canManage}
            draggable
            onDragStart={(playerId, event) => {
              event.dataTransfer.setData("text/plain", playerId);
            }}
            actionLabel={otherTeamCode === "WHITE" ? "Do białych" : "Do czarnych"}
            onAction={() => onMove(player.id, otherTeamCode)}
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

function PlayerRow({
  player,
  canManage,
  draggable = false,
  actionLabel,
  secondaryActionLabel,
  onAction,
  onSecondaryAction,
  onDragStart
}: {
  player: RosterPlayer;
  canManage: boolean;
  draggable?: boolean;
  actionLabel?: string;
  secondaryActionLabel?: string;
  onAction?: () => void;
  onSecondaryAction?: () => void;
  onDragStart?: (playerId: string, event: DragEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      draggable={canManage && draggable}
      onDragStart={(event) => onDragStart?.(player.id, event)}
      className="rounded-md border border-white/10 bg-black/25 px-3 py-2"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between landscape:flex-row landscape:items-center landscape:justify-between">
        <div className="min-w-0">
          <p className="truncate font-bold">{player.displayName}</p>
          <p className="text-xs text-slate-400">
            #{player.jerseyNumber ?? "--"} · {formatPositions(player)} · MMR {player.currentMmr}
          </p>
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

function upsertPlayer(players: RosterPlayer[], player: RosterPlayer) {
  if (players.some((item) => item.id === player.id)) {
    return players;
  }

  return [...players, player].sort((left, right) => right.currentMmr - left.currentMmr);
}

function sumMmr(players: RosterPlayer[]) {
  return players.reduce((sum, player) => sum + player.currentMmr, 0);
}

function formatPositions(player: RosterPlayer) {
  return [player.preferredPosition, player.secondaryPosition].filter(Boolean).join("/") || "--";
}
