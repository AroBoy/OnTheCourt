"use client";

import { type ReactNode, type TouchEvent, useRef } from "react";
import { useRouter } from "next/navigation";

const gameTabs = ["info", "lineups", "scoreboard", "ratings"] as const;
const swipeThreshold = 64;
const verticalTolerance = 52;

type GameTab = (typeof gameTabs)[number];
type TouchPoint = {
  x: number;
  y: number;
};

export function GameTabSwipe({
  eventId,
  selectedTab,
  children
}: {
  eventId: string;
  selectedTab: GameTab;
  children: ReactNode;
}) {
  const router = useRouter();
  const touchStartRef = useRef<TouchPoint | null>(null);
  const activeIndex = gameTabs.indexOf(selectedTab);

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (shouldIgnoreSwipe(event.target)) {
      touchStartRef.current = null;
      return;
    }

    const touch = event.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY
    };
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;

    if (!start) {
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    if (Math.abs(deltaX) < swipeThreshold || Math.abs(deltaY) > verticalTolerance) {
      return;
    }

    const nextIndex = deltaX < 0 ? activeIndex + 1 : activeIndex - 1;
    const nextTab = gameTabs[nextIndex];

    if (nextTab) {
      router.push(`/app/games/${eventId}?tab=${nextTab}`);
    }
  }

  return (
    <section
      key={selectedTab}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="app-tab-transition"
    >
      {children}
    </section>
  );
}

function shouldIgnoreSwipe(target: EventTarget) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return Boolean(
    target.closest(
      "a,button,input,select,textarea,label,[role='button'],[role='application'],[data-no-tab-swipe='true']"
    )
  );
}
