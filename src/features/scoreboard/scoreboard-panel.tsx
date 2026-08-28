"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MatchStatus } from "@prisma/client";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import {
  adjustScoreAction,
  changePeriodAction,
  createScoreboardMatchAction,
  finishMatchAction,
  finishScoreboardAction,
  startScoreboardAction,
  updateClockAction
} from "@/features/scoreboard/actions";

type ScoreboardMatch = {
  id: string;
  eventId: string;
  teamAName: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  period: number;
  status: MatchStatus;
  clockSecondsRemaining: number;
  clockRunning: boolean;
  clockStartedAt: string | null;
};

type ScoreboardMatchOption = {
  id: string;
  label: string;
  scoreA: number;
  scoreB: number;
  status: MatchStatus;
};

export function ScoreboardPanel({
  eventId,
  match,
  matches,
  canManage,
  canStart,
  eventStatus
}: {
  eventId: string;
  match: ScoreboardMatch | null;
  matches: ScoreboardMatchOption[];
  canManage: boolean;
  canStart: boolean;
  eventStatus: "OPEN" | "CLOSED" | "PLAYING" | "FINISHED" | "CANCELLED";
}) {
  const [secondsRemaining, setSecondsRemaining] = useState(() =>
    match ? getInitialSeconds(match) : 600
  );
  const { wakeLockStatus, audioReady, enableKeepAwake } = useScoreboardKeepAwake(Boolean(match));
  const canEditScoreboard = canManage && eventStatus !== "FINISHED" && eventStatus !== "CANCELLED";

  useEffect(() => {
    if (!match) {
      setSecondsRemaining(600);
      return;
    }

    setSecondsRemaining(getInitialSeconds(match));

    if (!match.clockRunning) {
      return;
    }

    const interval = window.setInterval(() => {
      setSecondsRemaining(getInitialSeconds(match));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [match]);

  useEffect(() => {
    if (!match || !match.clockRunning || secondsRemaining !== 0) {
      return;
    }

    playHorn("end");
  }, [match, secondsRemaining]);

  if (!match) {
    return (
      <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
        <p className="text-xs font-bold uppercase text-court-orange">Tablica</p>
        <h2 className="mt-1 text-2xl font-black">Biali vs Czarni</h2>
        <p className="mt-2 text-sm text-slate-300">
          Tablica pojawi sie po rozpoczeciu gry. Najpierw musza byc zapisane sklady.
        </p>
        {canEditScoreboard && canStart ? (
          <div className="mt-4 grid gap-3">
            <form action={startScoreboardAction}>
              <input type="hidden" name="eventId" value={eventId} />
              <button
                onClick={() => playHorn("start")}
                className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black"
              >
                Rozpocznij tablice
              </button>
            </form>
            <form action={createScoreboardMatchAction}>
              <input type="hidden" name="eventId" value={eventId} />
              <button
                onClick={() => playHorn("start")}
                className="w-full rounded-md border border-white/15 px-4 py-3 font-bold"
              >
                Dodaj mecz
              </button>
            </form>
          </div>
        ) : eventStatus === "FINISHED" ? (
          <p className="mt-4 rounded-md border border-white/10 bg-black/25 px-3 py-2 text-sm text-slate-300">
            Gra jest zakonczona. Tablica jest tylko do odczytu.
          </p>
        ) : null}
      </section>
    );
  }

  return (
    <section className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-[#05080c]">
      <div className="border-b border-white/10 bg-white/[0.04] px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-court-orange">Tablica</p>
            <p className="mt-1 text-sm text-slate-400">{formatMatchStatus(match.status)}</p>
          </div>
          <div className="flex shrink-0 items-start gap-2">
            <button
              type="button"
              onClick={enableKeepAwake}
              className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-left"
            >
              <p className="text-xs font-bold uppercase text-slate-400">Ekran i dzwiek</p>
              <p className="mt-1 text-xs font-black text-white">
                {audioReady ? "Audio OK" : "Wlacz audio"} · {formatWakeLockStatus(wakeLockStatus)}
              </p>
            </button>
            <div className="rounded-md border border-white/10 bg-black/30 px-3 py-2 text-center">
              <p className="text-xs font-bold uppercase text-slate-400">Czesc</p>
              <p className="text-xl font-black">{match.period}</p>
            </div>
          </div>
        </div>
        {matches.length > 0 ? (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {matches.map((item) => (
              <Link
                key={item.id}
                href={`/app/games/${eventId}?tab=scoreboard&match=${item.id}`}
                className={
                  item.id === match.id
                    ? "shrink-0 rounded-md bg-court-orange px-3 py-2 text-xs font-black text-black"
                    : "shrink-0 rounded-md border border-white/15 px-3 py-2 text-xs font-black text-slate-200"
                }
              >
                {item.label} · {item.scoreA}:{item.scoreB}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      <div className="grid gap-4 p-4 landscape:grid-cols-[minmax(0,1fr)_minmax(17.5rem,22.5rem)] lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid content-start gap-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <TeamScore name={match.teamAName} score={match.scoreA} />
            <div className="text-center text-2xl font-black text-slate-500">:</div>
            <TeamScore name={match.teamBName} score={match.scoreB} alignRight />
          </div>

          <div className="rounded-lg border border-court-blue/25 bg-court-blue/10 p-4 text-center">
            <p className="font-mono text-5xl font-black tabular-nums text-white sm:text-6xl lg:text-7xl">
              {formatClock(secondsRemaining)}
            </p>
            <p className="mt-1 text-xs font-bold uppercase text-slate-400">
              {match.clockRunning ? "Czas leci" : "Zegar zatrzymany"}
            </p>
          </div>
        </div>

        {canEditScoreboard && match.status !== "FINISHED" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <ScoreControls
                eventId={eventId}
                matchId={match.id}
                side="A"
                label={match.teamAName}
              />
              <ScoreControls
                eventId={eventId}
                matchId={match.id}
                side="B"
                label={match.teamBName}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <PeriodButton eventId={eventId} matchId={match.id} direction="PREV" label="Poprzednia czesc" />
              <PeriodButton eventId={eventId} matchId={match.id} direction="NEXT" label="Nastepna czesc" />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <ClockButton eventId={eventId} matchId={match.id} action="START" label="Start" />
              <ClockButton eventId={eventId} matchId={match.id} action="PAUSE" label="Pauza" />
              <ClockButton eventId={eventId} matchId={match.id} action="RESET" label="Reset" />
            </div>

            <div className="grid gap-3">
              <form action={finishMatchAction}>
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="matchId" value={match.id} />
                <ConfirmActionButton
                  message="Czy na pewno chcesz zakonczyc ten mecz?"
                  onConfirm={() => playHorn("end")}
                  className="w-full rounded-md border border-white/15 px-4 py-3 font-black"
                >
                  Zakoncz ten mecz
                </ConfirmActionButton>
              </form>
              <form action={createScoreboardMatchAction}>
                <input type="hidden" name="eventId" value={eventId} />
                <ConfirmActionButton
                  message="Czy na pewno chcesz dodac kolejny mecz?"
                  onConfirm={() => playHorn("start")}
                  className="w-full rounded-md border border-court-blue/40 bg-court-blue/10 px-4 py-3 font-black text-blue-100"
                >
                  Dodaj kolejny mecz
                </ConfirmActionButton>
              </form>
              <form action={finishScoreboardAction}>
                <input type="hidden" name="eventId" value={eventId} />
                <input type="hidden" name="matchId" value={match.id} />
                <ConfirmActionButton
                  message="Czy na pewno chcesz zakonczyc gre i przejsc do ocen?"
                  onConfirm={() => playHorn("end")}
                  className="w-full rounded-md bg-court-orange px-4 py-3 font-black text-black"
                >
                  Zakoncz gre i przejdz do ocen
                </ConfirmActionButton>
              </form>
            </div>
          </div>
        ) : canManage ? (
          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-4">
            <p className="text-sm font-black">Tablica zamknieta</p>
            <p className="mt-1 text-sm text-slate-400">
              Wynik jest zapisany. Po zakonczonym meczu nie mozna juz zmieniac punktow, czasu ani kwart.
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function TeamScore({
  name,
  score,
  alignRight = false
}: {
  name: string;
  score: number;
  alignRight?: boolean;
}) {
  return (
    <div className={alignRight ? "text-right" : undefined}>
      <p className="truncate text-sm font-bold uppercase text-slate-400">{name}</p>
      <p className="mt-1 font-mono text-6xl font-black tabular-nums text-white sm:text-7xl lg:text-8xl">{score}</p>
    </div>
  );
}

function ScoreControls({
  eventId,
  matchId,
  side,
  label
}: {
  eventId: string;
  matchId: string;
  side: "A" | "B";
  label: string;
}) {
  return (
    <div className="rounded-md border border-white/10 bg-white/[0.03] p-3">
      <p className="text-sm font-black">{label}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[1, 2, 3, -1].map((delta) => (
          <form key={delta} action={adjustScoreAction}>
            <input type="hidden" name="eventId" value={eventId} />
            <input type="hidden" name="matchId" value={matchId} />
            <input type="hidden" name="side" value={side} />
            <input type="hidden" name="delta" value={delta} />
            <button
              onClick={() => playPointSound()}
              className="w-full rounded-md border border-white/15 px-3 py-2 text-sm font-black"
            >
              {delta > 0 ? `+${delta}` : "-1"}
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}

function PeriodButton({
  eventId,
  matchId,
  direction,
  label
}: {
  eventId: string;
  matchId: string;
  direction: "PREV" | "NEXT";
  label: string;
}) {
  return (
    <form action={changePeriodAction}>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="matchId" value={matchId} />
      <input type="hidden" name="direction" value={direction} />
      <button className="w-full rounded-md border border-white/15 px-3 py-3 text-sm font-bold">
        {label}
      </button>
    </form>
  );
}

function ClockButton({
  eventId,
  matchId,
  action,
  label
}: {
  eventId: string;
  matchId: string;
  action: "START" | "PAUSE" | "RESET";
  label: string;
}) {
  return (
    <form action={updateClockAction}>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="matchId" value={matchId} />
      <input type="hidden" name="action" value={action} />
      <button
        onClick={() => {
          if (action === "START") {
            playHorn("start");
          }

          if (action === "PAUSE") {
            playHorn("end");
          }
        }}
        className="w-full rounded-md border border-white/15 px-3 py-3 text-sm font-bold"
      >
        {label}
      </button>
    </form>
  );
}

function getInitialSeconds(match: ScoreboardMatch) {
  if (!match.clockRunning || !match.clockStartedAt) {
    return match.clockSecondsRemaining;
  }

  const elapsedSeconds = Math.floor(
    (Date.now() - new Date(match.clockStartedAt).getTime()) / 1000
  );

  return Math.max(0, match.clockSecondsRemaining - elapsedSeconds);
}

function formatClock(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

function formatMatchStatus(status: MatchStatus) {
  if (status === "PLAYING") {
    return "Mecz trwa";
  }

  if (status === "FINISHED") {
    return "Mecz zakonczony";
  }

  return "Przed startem";
}

function formatWakeLockStatus(status: WakeLockStatus) {
  if (status === "active") {
    return "Ekran OK";
  }

  if (status === "unsupported") {
    return "Brak blokady";
  }

  if (status === "error") {
    return "Ekran zabl.";
  }

  return "Ekran...";
}

function useScoreboardKeepAwake(active: boolean) {
  const [wakeLockStatus, setWakeLockStatus] = useState<WakeLockStatus>("idle");
  const [audioReady, setAudioReady] = useState(false);

  useEffect(() => {
    if (!active) {
      return;
    }

    let disposed = false;
    let sentinel: WakeLockSentinelLike | null = null;

    async function requestWakeLock() {
      const wakeLock = getWakeLock();

      if (!wakeLock) {
        setWakeLockStatus("unsupported");
        return;
      }

      if (document.visibilityState !== "visible") {
        return;
      }

      try {
        setWakeLockStatus("requesting");
        sentinel = await wakeLock.request("screen");

        if (disposed) {
          await sentinel.release();
          return;
        }

        setWakeLockStatus("active");
        sentinel.addEventListener("release", () => {
          if (!disposed) {
            setWakeLockStatus("idle");
          }
        });
      } catch {
        if (!disposed) {
          setWakeLockStatus("error");
        }
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void requestWakeLock();
      }
    }

    void requestWakeLock();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void sentinel?.release();
    };
  }, [active]);

  async function enableKeepAwake() {
    setAudioReady(await unlockAudio());

    const wakeLock = getWakeLock();

    if (!wakeLock) {
      setWakeLockStatus("unsupported");
      return;
    }

    try {
      setWakeLockStatus("requesting");
      const sentinel = await wakeLock.request("screen");
      setWakeLockStatus("active");
      sentinel.addEventListener("release", () => setWakeLockStatus("idle"));
    } catch {
      setWakeLockStatus("error");
    }
  }

  return { wakeLockStatus, audioReady, enableKeepAwake };
}

function playPointSound() {
  playToneSequence([
    { frequency: 740, duration: 0.055, gain: 0.045 },
    { frequency: 980, duration: 0.05, gain: 0.035 }
  ]);
}

function playHorn(kind: "start" | "end") {
  if (kind === "start") {
    playArenaHorn("start");
    return;
  }

  playArenaHorn("end");
}

function playArenaHorn(kind: "start" | "end") {
  const audioContext = getAudioContext();

  if (!audioContext) {
    return;
  }

  void audioContext.resume();
  const start = audioContext.currentTime;
  const duration = kind === "start" ? 0.55 : 5;
  const baseFrequency = kind === "start" ? 220 : 185;
  const peakGain = kind === "start" ? 0.16 : 0.58;
  const masterGain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(kind === "start" ? 900 : 620, start);
  masterGain.gain.setValueAtTime(0.0001, start);
  masterGain.gain.exponentialRampToValueAtTime(peakGain, start + 0.04);
  masterGain.gain.setValueAtTime(peakGain, start + duration - 0.12);
  masterGain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  filter.connect(masterGain);
  masterGain.connect(audioContext.destination);

  for (const [index, multiplier] of [1, 0.5, 1.5].entries()) {
    const oscillator = audioContext.createOscillator();
    oscillator.type = index === 1 ? "square" : "sawtooth";
    oscillator.frequency.setValueAtTime(baseFrequency * multiplier, start);
    oscillator.detune.setValueAtTime(index === 2 ? 7 : -4, start);
    oscillator.connect(filter);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
}

function playToneSequence(
  tones: Array<{ frequency: number; duration: number; gain: number }>,
  type: OscillatorType = "sine"
) {
  const audioContext = getAudioContext();

  if (!audioContext) {
    return;
  }

  void audioContext.resume();
  let cursor = audioContext.currentTime;

  for (const tone of tones) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(tone.frequency, cursor);
    gain.gain.setValueAtTime(0.0001, cursor);
    gain.gain.exponentialRampToValueAtTime(tone.gain, cursor + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, cursor + tone.duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(cursor);
    oscillator.stop(cursor + tone.duration + 0.02);
    cursor += tone.duration;
  }
}

async function unlockAudio() {
  const audioContext = getAudioContext();

  if (!audioContext) {
    return false;
  }

  await audioContext.resume();
  playToneSequence([{ frequency: 880, duration: 0.04, gain: 0.025 }]);
  return audioContext.state === "running";
}

function getAudioContext() {
  if (sharedAudioContext) {
    return sharedAudioContext;
  }

  const AudioContextConstructor = window.AudioContext ?? window.webkitAudioContext;

  if (!AudioContextConstructor) {
    return null;
  }

  sharedAudioContext = new AudioContextConstructor();
  return sharedAudioContext;
}

function getWakeLock() {
  return "wakeLock" in navigator
    ? (navigator as NavigatorWithWakeLock).wakeLock
    : undefined;
}

let sharedAudioContext: AudioContext | null = null;

type WakeLockStatus = "idle" | "requesting" | "active" | "unsupported" | "error";

type WakeLockSentinelLike = EventTarget & {
  release: () => Promise<void>;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
