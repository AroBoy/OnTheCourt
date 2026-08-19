"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import type { PlayerAttributes, PlayerProfile, PositionCode } from "@prisma/client";
import type { LevelDefinition } from "@/domain/xp/calculate-level";

type PlayerCardProfile = PlayerProfile & {
  attributes?: PlayerAttributes | null;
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
  compact = false
}: {
  profile: PlayerCardProfile;
  level: LevelDefinition;
  compact?: boolean;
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
  const stats = calculateCardStats(profile);
  const archetype = getArchetype(profile);

  return (
    <button
      type="button"
      aria-pressed={isFlipped}
      onClick={() => setIsFlipped((current) => !current)}
      className="group block w-full text-left outline-none"
      style={{ perspective: "1200px" }}
    >
      <section
        className="relative min-h-[680px] rounded-lg transition duration-500 group-focus-visible:ring-2 group-focus-visible:ring-court-orange"
        style={{
          transformStyle: "preserve-3d",
          transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)"
        }}
      >
        <CardFace>
          <div className="relative h-full overflow-hidden rounded-lg border border-amber-200 bg-black shadow-2xl">
            <ChromeFrame />
            <Hologram />

            <div className="absolute inset-4 rounded-md border border-amber-200/40 bg-[linear-gradient(145deg,rgba(10,15,20,0.95),rgba(23,18,11,0.88)_45%,rgba(0,0,0,0.96))]" />
            <div className="absolute inset-x-8 top-16 h-80 skew-x-[-12deg] border border-amber-200/30 bg-[linear-gradient(135deg,rgba(250,204,21,0.18),rgba(56,189,248,0.08),transparent)]" />

            <div className="absolute left-8 top-8 z-10">
              <p className="text-7xl font-black leading-none text-amber-200 drop-shadow-[0_3px_0_rgba(0,0,0,0.8)]">
                {overall}
              </p>
              <p className="mt-1 text-2xl font-black text-white">{positionLine}</p>
              <div className="mt-7 inline-block border border-amber-300 bg-black/70 px-3 py-2 shadow-lg">
                <p className="text-lg font-black uppercase text-amber-200">Premium</p>
                <p className="text-[10px] font-black uppercase tracking-[0.35em] text-white">Edition</p>
              </div>
              <div className="mt-7 w-12 rounded-md border border-white/30 bg-white/95 p-1 shadow-lg">
                <img src="/brand/logo_grodziec.webp" alt="On The Court" className="h-auto w-full" />
              </div>
            </div>

            <div className="absolute right-8 top-10 z-10 w-28 border-l border-amber-200/50 bg-black/35 pl-4">
              <InfoLine label="Height" value={height} />
              <InfoLine label="Age" value={age} />
              <InfoLine label="From" value={city} />
              <InfoLine label="Level" value={`${level.level}`} />
            </div>

            <div className="absolute inset-x-10 top-24 z-0 h-[390px] overflow-hidden rounded-b-[42px]">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt=""
                  className="h-full w-full scale-125 object-cover object-center opacity-95 drop-shadow-[0_18px_22px_rgba(0,0,0,0.8)]"
                />
              ) : (
                <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_30%,rgba(250,204,21,0.28),transparent_13rem),linear-gradient(180deg,rgba(255,255,255,0.08),rgba(0,0,0,0.2))]">
                  <span className="text-8xl font-black text-amber-200">{initials}</span>
                </div>
              )}
              <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_45%,rgba(0,0,0,0.2)_62%,rgba(0,0,0,0.95)_100%)]" />
            </div>

            <div className="absolute bottom-28 left-8 right-8 z-20">
              <p className="text-xl font-black uppercase text-amber-200">{profile.favoritePlayer ?? "On The Court"}</p>
              <h2 className="mt-1 break-words text-5xl font-black uppercase leading-[0.95] text-white drop-shadow-[0_4px_0_rgba(0,0,0,0.75)]">
                {profile.displayName}
              </h2>
              <div className="mt-4 flex items-center gap-2">
                <div className="flex-1 border border-amber-300 bg-[linear-gradient(90deg,rgba(250,204,21,0.86),rgba(255,255,255,0.96)_45%,rgba(250,204,21,0.9))] px-3 py-2">
                  <p className="truncate text-lg font-black uppercase text-black">{archetype}</p>
                </div>
                <div className="grid size-16 place-items-center border border-amber-300 bg-black text-3xl font-black text-amber-200">
                  {profile.jerseyNumber ?? "--"}
                </div>
              </div>
            </div>

            {!compact ? (
              <div className="absolute bottom-7 left-8 right-8 z-20 grid grid-cols-6 divide-x divide-amber-200/20 border-t border-amber-200/30 pt-3">
                <CardStat label="PTS" value={stats.pts} />
                <CardStat label="REB" value={stats.reb} />
                <CardStat label="AST" value={stats.ast} />
                <CardStat label="STL" value={stats.stl} />
                <CardStat label="BLK" value={stats.blk} />
                <CardStat label="DEF" value={stats.def} />
              </div>
            ) : null}
          </div>
        </CardFace>

        <CardFace back>
          <div className="relative h-full overflow-hidden rounded-lg border border-amber-200 bg-black shadow-2xl">
            <ChromeFrame />
            <Hologram />
            <div className="absolute inset-4 rounded-md border border-amber-200/40 bg-[linear-gradient(145deg,rgba(7,16,24,0.95),rgba(10,15,20,0.94)_52%,rgba(0,0,0,0.98))]" />

            <div className="relative z-10 flex h-full flex-col p-8">
              <div className="border-b border-amber-200/30 pb-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-[0.35em] text-court-blue">
                      Scouting Report
                    </p>
                    <h2 className="mt-2 break-words text-4xl font-black uppercase leading-none text-white">
                      {profile.displayName}
                    </h2>
                  </div>
                  <div className="w-12 shrink-0 rounded-md border border-white/30 bg-white/95 p-1 shadow-lg">
                    <img src="/brand/logo_grodziec.webp" alt="On The Court" className="h-auto w-full" />
                  </div>
                </div>
                <p className="mt-2 text-xl font-black text-amber-200">
                  {positionLine} / {positionLabel}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <BackStat label="OVR" value={overall} />
                <BackStat label="MMR" value={profile.currentMmr} />
                <BackStat label="XP" value={profile.totalXp} />
                <BackStat label="Tier" value={level.name} />
                <BackStat label="Height" value={height} />
                <BackStat label="Age" value={age} />
              </div>

              <div className="mt-5 space-y-3">
                <BackLine label="From" value={city} />
                <BackLine label="Role" value={roleHint} />
                <BackLine label="Fav player" value={profile.favoritePlayer ?? "--"} />
                <BackLine label="Fav team" value={profile.favoriteTeam ?? "--"} />
              </div>

              {!compact ? (
                <div className="mt-auto grid grid-cols-6 divide-x divide-amber-200/20 border-t border-amber-200/30 pt-3">
                  <CardStat label="PTS" value={stats.pts} />
                  <CardStat label="REB" value={stats.reb} />
                  <CardStat label="AST" value={stats.ast} />
                  <CardStat label="STL" value={stats.stl} />
                  <CardStat label="BLK" value={stats.blk} />
                  <CardStat label="DEF" value={stats.def} />
                </div>
              ) : null}
            </div>
          </div>
        </CardFace>
      </section>
    </button>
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

function calculateCardStats(profile: PlayerCardProfile) {
  const offense = profile.attributes?.offense ?? 50;
  const defense = profile.attributes?.defense ?? 50;
  const teamwork = profile.attributes?.teamwork ?? 50;
  const impact = profile.attributes?.impact ?? 50;
  const isCenter = profile.preferredPosition === "C";
  const isGuard = profile.preferredPosition === "PG" || profile.preferredPosition === "SG";

  return {
    pts: clamp(Math.round(offense + impact * 0.25), 40, 99),
    reb: clamp(Math.round((isCenter ? 18 : 0) + defense * 0.35 + impact * 0.45), 40, 99),
    ast: clamp(Math.round(teamwork * 0.7 + (isGuard ? 18 : 8)), 40, 99),
    stl: clamp(Math.round(defense * 0.65 + teamwork * 0.2), 40, 99),
    blk: clamp(Math.round(defense * 0.5 + impact * 0.18 + (isCenter ? 20 : 0)), 40, 99),
    def: clamp(Math.round(defense + impact * 0.12), 40, 99)
  };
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
      <div className="absolute inset-2 rounded-md border-2 border-amber-100/80" />
      <div className="absolute inset-3 rounded-md border border-yellow-500/80" />
      <div className="absolute inset-x-7 top-2 h-1 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
      <div className="absolute inset-x-7 bottom-2 h-1 bg-gradient-to-r from-transparent via-amber-200/80 to-transparent" />
    </>
  );
}

function Hologram() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_54%_24%,rgba(255,255,255,0.22),transparent_11rem),radial-gradient(circle_at_18%_12%,rgba(250,204,21,0.28),transparent_16rem),radial-gradient(circle_at_90%_34%,rgba(56,189,248,0.18),transparent_13rem),linear-gradient(130deg,rgba(250,204,21,0.12),transparent_28%,rgba(56,189,248,0.08)_52%,transparent_72%)]" />
      <div className="absolute inset-0 opacity-50 mix-blend-screen [background-image:linear-gradient(116deg,transparent_0%,rgba(255,255,255,0.2)_18%,transparent_31%,rgba(250,204,21,0.18)_46%,transparent_58%,rgba(56,189,248,0.14)_76%,transparent_100%)] transition duration-500 group-hover:translate-x-4 group-hover:-translate-y-3" />
      <div className="absolute -left-16 top-44 h-px w-[150%] rotate-[-25deg] bg-amber-200/30" />
      <div className="absolute -left-16 top-60 h-px w-[150%] rotate-[-25deg] bg-court-blue/25" />
      <div className="absolute -right-20 bottom-40 h-px w-[150%] rotate-[-25deg] bg-amber-200/40" />
    </>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-4">
      <p className="text-xs font-black uppercase text-amber-200">{label}</p>
      <p className="mt-1 break-words text-lg font-black uppercase leading-tight text-white">{value}</p>
    </div>
  );
}

function CardStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-1 text-center">
      <p className="text-xs font-black text-amber-200">{label}</p>
      <p className="mt-1 text-2xl font-black italic text-white">{value}</p>
    </div>
  );
}

function BackStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-white/10 bg-black/30 p-3 text-center">
      <p className="text-[10px] font-black uppercase text-slate-300">{label}</p>
      <p className="mt-1 truncate text-xl font-black text-amber-200">{value}</p>
    </div>
  );
}

function BackLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-white/10 bg-black/30 px-3 py-2">
      <p className="text-[10px] font-black uppercase text-slate-400">{label}</p>
      <p className="truncate text-sm font-bold text-white">{value}</p>
    </div>
  );
}
