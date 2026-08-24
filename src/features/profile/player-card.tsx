"use client";

import Link from "next/link";
import { useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { Pencil, RotateCw, X } from "lucide-react";
import type { PlayerAttributes, PlayerProfile, PositionCode, VoteCategory } from "@prisma/client";
import type { LevelDefinition } from "@/domain/xp/calculate-level";
import { getTeamThemeByFavoriteTeam, type TeamTheme } from "@/domain/teams/nba-team-themes";

type PlayerCardProfile = PlayerProfile & {
  attributes?: PlayerAttributes | null;
  voteResultsWon?: Array<{ category: VoteCategory }> | null;
};

const positionLabels: Record<PositionCode, string> = {
  PG: "Point Guard",
  SG: "Shooting Guard",
  SF: "Small Forward",
  PF: "Power Forward",
  C: "Center"
};

const roleHints: Record<PositionCode, string> = {
  PG: "Tempo, podania, pierwszy kontakt z pilka",
  SG: "Rzut, spacing, szybkie decyzje",
  SF: "Uniwersalny wing po obu stronach",
  PF: "Fizycznosc, zaslony, gra blisko kosza",
  C: "Zbiorki, ochrona kosza, balans skladu"
};

export function PlayerCard({
  profile,
  level,
  compact = false,
  editHref,
  isEditing = false
}: {
  profile: PlayerCardProfile;
  level: LevelDefinition;
  compact?: boolean;
  editHref?: string;
  isEditing?: boolean;
}) {
  const [isFlipped, setIsFlipped] = useState(false);
  const initials = profile.displayName.slice(0, 2).toUpperCase();
  const position = profile.preferredPosition;
  const secondaryPosition = profile.secondaryPosition;
  const positionLine = [position, secondaryPosition].filter(Boolean).join(" | ") || "FLEX";
  const positionLabel = position ? positionLabels[position] : "Flex";
  const roleHint = position ? roleHints[position] : "Pozycja do ustawienia w profilu";
  const height = profile.heightCm ? `${profile.heightCm} CM` : "--";
  const age = profile.age ? `${profile.age}` : "--";
  const city = profile.city?.trim() || "--";
  const overall = calculateOverall(profile);
  const awards = calculateAwardCounters(profile);
  const archetype = getArchetype(profile);
  const theme = getTeamThemeByFavoriteTeam(profile.favoriteTeam);
  const cardStyle = {
    "--card-primary": theme.primary,
    "--card-secondary": theme.secondary,
    "--card-accent": theme.accent,
    "--card-accent-text": theme.accentText,
    "--card-soft-accent": theme.softAccent,
    "--card-glow": theme.glow,
    "--card-panel": theme.panel,
    "--card-label": theme.label,
    transformStyle: "preserve-3d",
    transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)"
  } as CSSProperties;

  function toggleCard() {
    setIsFlipped((current) => !current);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    toggleCard();
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={isFlipped}
      aria-label="Obroc karte zawodnika"
      onClick={toggleCard}
      onKeyDown={handleKeyDown}
      className="group block w-full cursor-pointer text-left outline-none"
      style={{ perspective: "1200px" }}
    >
      <section
        className="relative min-h-[calc(100svh-5.4rem)] rounded-none transition duration-500 group-focus-visible:ring-2 group-focus-visible:ring-court-orange md:min-h-[680px] md:rounded-lg"
        style={cardStyle}
      >
        <CardFace>
          <div className="relative h-full overflow-hidden rounded-none border border-[var(--card-accent)] bg-black shadow-2xl md:rounded-lg">
            <ChromeFrame />
            <Hologram />

            <div className="absolute inset-4 rounded-md border border-[color:var(--card-accent)]/40 bg-[linear-gradient(145deg,var(--card-primary),var(--card-secondary)_48%,rgba(0,0,0,0.96))]" />
            <div className="absolute inset-x-8 top-16 h-80 skew-x-[-12deg] border border-[color:var(--card-accent)]/30 bg-[linear-gradient(135deg,var(--card-soft-accent),rgba(85,37,131,0.24),transparent)]" />
            <TeamLogoWatermark theme={theme} />

            <div className="absolute left-8 top-8 z-10">
              <p className="text-7xl font-black leading-none text-[var(--card-accent)] drop-shadow-[0_3px_0_rgba(0,0,0,0.8)]">
                {overall}
              </p>
              <p className="mt-1 text-2xl font-black text-white">{positionLine}</p>
              <div className="mt-7 inline-block border border-[var(--card-accent)] bg-black/70 px-3 py-2 shadow-lg">
                <p className="text-lg font-black uppercase text-[var(--card-accent)]">Premium</p>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-white">Edition</p>
              </div>
              <div className="mt-7 w-12 rounded-md border border-white/30 bg-white/95 p-1 shadow-lg">
                <img src="/brand/logo_grodziec.webp" alt="On The Court" className="h-auto w-full" />
              </div>
            </div>

            <div className="absolute right-7 top-10 z-10 w-32 border-l border-[color:var(--card-accent)]/50 bg-[var(--card-panel)] py-1 pl-3 pr-2">
              <InfoLine label="Height" value={height} />
              <InfoLine label="Age" value={age} />
              <InfoLine label="From" value={city} compact />
              <InfoLine label="Level" value={`${level.level}`} />
            </div>

            <div className="absolute right-9 top-[17.25rem] z-10 grid size-14 place-items-center rounded-full border border-[color:var(--card-accent)]/60 bg-white/95 p-2 shadow-[0_0_28px_var(--card-glow)]">
              <TeamLogo theme={theme} />
            </div>

            <CardControls editHref={editHref} isEditing={isEditing} />

            <div className="absolute inset-x-10 top-24 z-0 h-[390px] overflow-hidden rounded-b-[42px]">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt=""
                  className="h-full w-full object-cover object-center opacity-95 drop-shadow-[0_18px_22px_rgba(0,0,0,0.8)]"
                />
              ) : (
                <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_30%,var(--card-glow),transparent_13rem),linear-gradient(180deg,rgba(255,255,255,0.08),rgba(0,0,0,0.2))]">
                  <span className="text-8xl font-black text-[var(--card-accent)]">{initials}</span>
                </div>
              )}
              <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgba(0,0,0,0.2)_62%,rgba(0,0,0,0.95)_100%)]" />
            </div>

            <div className="absolute bottom-28 left-8 right-8 z-20">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/75">Lubi zawodnika</p>
              <p className="mt-0.5 truncate text-xl font-black uppercase text-[var(--card-accent)]">
                {profile.favoritePlayer ?? "On The Court"}
              </p>
              <h2 className="mt-1 break-words text-5xl font-black uppercase leading-[0.95] text-white drop-shadow-[0_4px_0_rgba(0,0,0,0.75)]">
                {profile.displayName}
              </h2>
              <div className="mt-4 flex items-center gap-2">
                <div className="flex-1 border border-[var(--card-accent)] bg-[linear-gradient(90deg,var(--card-accent),rgba(255,255,255,0.96)_45%,var(--card-accent))] px-3 py-2">
                  <p className="truncate text-lg font-black uppercase text-black">{archetype}</p>
                </div>
                <div className="grid size-16 place-items-center border border-[var(--card-accent)] bg-black text-3xl font-black text-[var(--card-accent)]">
                  {profile.jerseyNumber ?? "--"}
                </div>
              </div>
            </div>

            {!compact ? (
              <div className="absolute bottom-7 left-8 right-8 z-20 border-t border-[color:var(--card-accent)]/30 pt-3">
                <div className="grid grid-cols-6 gap-1.5">
                  <AwardCounter label="MVP" value={awards.GAME_MVP} />
                  <AwardCounter label="DEF" value={awards.BEST_DEFENDER} />
                  <AwardCounter label="TEAM" value={awards.TEAM_PLAYER} />
                  <AwardCounter label="OFF" value={awards.OFFENSIVE_PLAYER} />
                  <AwardCounter label="REB" value={awards.REBOUNDER} />
                  <AwardCounter label="PLAY" value={awards.PLAYMAKER} />
                </div>
              </div>
            ) : null}
          </div>
        </CardFace>

        <CardFace back>
          <div className="relative h-full overflow-hidden rounded-none border border-[var(--card-accent)] bg-black shadow-2xl md:rounded-lg">
            <ChromeFrame />
            <Hologram />
            <div className="absolute inset-4 rounded-md border border-[color:var(--card-accent)]/40 bg-[linear-gradient(145deg,var(--card-primary),var(--card-secondary)_52%,rgba(0,0,0,0.98))]" />
            <TeamLogoWatermark theme={theme} />
            <CardControls editHref={editHref} isEditing={isEditing} />

            <div className="relative z-10 flex h-full flex-col p-5 sm:p-6">
              <div className="border-b border-[color:var(--card-accent)]/30 pb-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.35em] text-[var(--card-label)]">
                      Scouting Report
                    </p>
                    <h2 className="mt-2 break-words text-3xl font-black uppercase leading-none text-white sm:text-4xl">
                      {profile.displayName}
                    </h2>
                  </div>
                  <div className="w-12 shrink-0 rounded-md border border-white/30 bg-white/95 p-1 shadow-lg">
                    <img src="/brand/logo_grodziec.webp" alt="On The Court" className="h-auto w-full" />
                  </div>
                </div>
                <p className="mt-2 text-lg font-black text-[var(--card-accent)] sm:text-xl">
                  {positionLine} / {positionLabel}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <BackStat label="OVR" value={overall} />
                <BackStat label="MMR" value={profile.currentMmr} />
                <BackStat label="XP" value={profile.totalXp} />
                <BackStat label="Tier" value={level.name} />
                <BackStat label="Height" value={height} />
                <BackStat label="Age" value={age} />
              </div>

              <div className="mt-4 grid gap-2">
                <BackLine label="From" value={city} />
                <BackLine label="Role" value={roleHint} />
                <BackLine label="Fav player" value={profile.favoritePlayer ?? "--"} />
                <BackLine label="Fav team" value={profile.favoriteTeam ?? "--"} />
              </div>
            </div>
          </div>
        </CardFace>
      </section>
    </div>
  );
}

function CardControls({
  editHref,
  isEditing
}: {
  editHref?: string;
  isEditing: boolean;
}) {
  const EditIcon = isEditing ? X : Pencil;

  return (
    <div className="absolute bottom-20 right-5 z-30 flex items-center gap-2 md:bottom-5 md:right-6">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3 py-2 text-[10px] font-black uppercase text-white shadow-lg backdrop-blur-md">
        <RotateCw className="size-3.5" aria-hidden="true" />
        Obroc
      </div>
      {editHref ? (
        <Link
          href={editHref}
          onClick={(event) => event.stopPropagation()}
          className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--card-accent)] bg-[var(--card-accent)] px-3 py-2 text-[10px] font-black uppercase text-[var(--card-accent-text)] shadow-lg shadow-black/40"
        >
          <EditIcon className="size-3.5" aria-hidden="true" />
          {isEditing ? "Zamknij" : "Edytuj"}
        </Link>
      ) : null}
    </div>
  );
}

function TeamLogo({ theme }: { theme: TeamTheme }) {
  if (!theme.logoUrl) {
    return <span className="text-sm font-black text-[var(--card-accent-text)]">{theme.code}</span>;
  }

  return (
    <div className="relative grid h-full w-full place-items-center">
      <span className="text-xs font-black text-[var(--card-accent-text)]">{theme.code}</span>
      <img
        src={theme.logoUrl}
        alt=""
        className="absolute inset-0 h-full w-full object-contain"
        onError={(event) => {
          event.currentTarget.hidden = true;
        }}
      />
    </div>
  );
}

function TeamLogoWatermark({ theme }: { theme: TeamTheme }) {
  if (!theme.logoUrl) {
    return null;
  }

  return (
    <img
      src={theme.logoUrl}
      alt=""
      className="absolute -right-16 top-48 z-[1] size-56 rotate-[-10deg] object-contain opacity-[0.08] grayscale mix-blend-screen"
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
    />
  );
}

function calculateOverall(profile: PlayerCardProfile) {
  const offense = profile.attributes?.offense ?? 50;
  const defense = profile.attributes?.defense ?? 50;
  const teamwork = profile.attributes?.teamwork ?? 50;
  const impact = profile.attributes?.impact ?? 50;
  const attributeScore = (offense + defense + teamwork + impact) / 4;
  const mmrBoost = (profile.currentMmr - 1000) / 18;
  return clamp(Math.round(attributeScore + 28 + mmrBoost), 60, 99);
}

function getArchetype(profile: PlayerCardProfile) {
  const offense = profile.attributes?.offense ?? 50;
  const defense = profile.attributes?.defense ?? 50;
  const teamwork = profile.attributes?.teamwork ?? 50;
  const position = profile.preferredPosition;

  if (position === "C") {
    return "Rim Protector";
  }

  if (position === "PG") {
    return "Floor General";
  }

  if (offense >= 70) {
    return "Sharpshooter";
  }

  if (defense >= 75) {
    return "Lockdown";
  }

  if (teamwork >= 75) {
    return "Glue Guy";
  }

  return "Two-Way";
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function CardFace({ children, back = false }: { children: ReactNode; back?: boolean }) {
  return (
    <div
      className="absolute inset-0"
      style={{
        backfaceVisibility: "hidden",
        transform: back ? "rotateY(180deg)" : "rotateY(0deg)"
      }}
    >
      {children}
    </div>
  );
}

function ChromeFrame() {
  return (
    <>
      <div className="absolute inset-2 rounded-md border-2 border-[var(--card-accent)] opacity-80" />
      <div className="absolute inset-3 rounded-md border border-[var(--card-accent)] opacity-70" />
      <div className="absolute inset-x-7 top-2 h-1 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
      <div className="absolute inset-x-7 bottom-2 h-1 bg-gradient-to-r from-transparent via-[var(--card-accent)] to-transparent opacity-80" />
    </>
  );
}

function Hologram() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_54%_24%,rgba(255,255,255,0.22),transparent_11rem),radial-gradient(circle_at_18%_12%,var(--card-glow),transparent_16rem),radial-gradient(circle_at_90%_34%,var(--card-soft-accent),transparent_13rem),linear-gradient(130deg,var(--card-soft-accent),transparent_28%,rgba(255,255,255,0.08)_52%,transparent_72%)]" />
      <div className="absolute inset-0 opacity-50 mix-blend-screen [background-image:linear-gradient(116deg,transparent_0%,rgba(255,255,255,0.2)_18%,transparent_31%,var(--card-soft-accent)_46%,transparent_58%,rgba(255,255,255,0.12)_76%,transparent_100%)] transition duration-500 group-hover:translate-x-4 group-hover:-translate-y-3" />
      <div className="absolute -left-16 top-44 h-px w-[150%] rotate-[-25deg] bg-[var(--card-accent)] opacity-30" />
      <div className="absolute -left-16 top-60 h-px w-[150%] rotate-[-25deg] bg-[var(--card-secondary)] opacity-40" />
      <div className="absolute -right-20 bottom-40 h-px w-[150%] rotate-[-25deg] bg-[var(--card-accent)] opacity-40" />
    </>
  );
}

function calculateAwardCounters(profile: PlayerCardProfile): Record<VoteCategory, number> {
  const counters: Record<VoteCategory, number> = {
    GAME_MVP: 0,
    BEST_DEFENDER: 0,
    TEAM_PLAYER: 0,
    OFFENSIVE_PLAYER: 0,
    REBOUNDER: 0,
    PLAYMAKER: 0
  };

  for (const result of profile.voteResultsWon ?? []) {
    counters[result.category] += 1;
  }

  return counters;
}

function InfoLine({ label, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  const valueSize = value.length > 9 ? "text-sm" : "text-base";

  return (
    <div className="mb-3.5">
      <p className="text-xs font-black uppercase text-[var(--card-accent)]">{label}</p>
      <p className={`mt-1 font-black uppercase leading-tight text-white ${valueSize} ${compact ? "truncate" : "break-words"}`}>
        {value}
      </p>
    </div>
  );
}

function AwardCounter({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 border border-[color:var(--card-accent)]/25 bg-black/45 px-1 py-1.5 text-center">
      <p className="truncate text-[9px] font-black uppercase text-[var(--card-accent)]">{label}</p>
      <p className="mt-0.5 text-lg font-black leading-none text-white">{value}</p>
    </div>
  );
}

function BackStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-0 border border-white/10 bg-black/30 p-2 text-center sm:p-3">
      <p className="text-[10px] font-black uppercase text-slate-300">{label}</p>
      <p className="mt-1 truncate text-lg font-black text-[var(--card-accent)] sm:text-xl">{value}</p>
    </div>
  );
}

function BackLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border border-white/10 bg-black/30 px-3 py-2">
      <p className="text-[10px] font-black uppercase text-slate-400">{label}</p>
      <p className="break-words text-[13px] font-bold leading-tight text-white">{value}</p>
    </div>
  );
}
