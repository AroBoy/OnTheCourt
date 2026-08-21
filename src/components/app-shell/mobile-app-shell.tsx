"use client";

import { type CSSProperties, type ReactNode, type TouchEvent, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { TeamTheme } from "@/domain/teams/nba-team-themes";

const mainRoutes = ["/app", "/app/games", "/app/players", "/app/profile"];
const swipeThreshold = 72;
const verticalTolerance = 56;

type TouchPoint = {
  x: number;
  y: number;
};

export function MobileAppShell({ children, theme }: { children: ReactNode; theme: TeamTheme }) {
  const pathname = usePathname();
  const router = useRouter();
  const touchStartRef = useRef<TouchPoint | null>(null);
  const activeIndex = mainRoutes.indexOf(pathname);
  const canSwipeMainRoutes = activeIndex >= 0;
  const themeStyle = {
    "--team-primary": theme.primary,
    "--team-secondary": theme.secondary,
    "--team-accent": theme.accent,
    "--team-accent-text": theme.accentText,
    "--team-soft-accent": theme.softAccent,
    "--team-glow": theme.glow,
    "--team-panel": theme.panel,
    "--team-label": theme.label
  } as CSSProperties;

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (!canSwipeMainRoutes || shouldIgnoreSwipe(event.target)) {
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

    if (!start || !canSwipeMainRoutes) {
      return;
    }

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;

    if (Math.abs(deltaX) < swipeThreshold || Math.abs(deltaY) > verticalTolerance) {
      return;
    }

    const nextIndex = deltaX < 0 ? activeIndex + 1 : activeIndex - 1;
    const nextRoute = mainRoutes[nextIndex];

    if (nextRoute) {
      router.push(nextRoute);
    }
  }

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="min-h-screen bg-[radial-gradient(circle_at_top_left,var(--team-glow),transparent_28rem),linear-gradient(135deg,var(--team-primary)_0%,#101821_48%,#0c1319_100%)]"
      style={themeStyle}
    >
      <div key={pathname} className="app-screen-transition">
        {children}
      </div>
    </div>
  );
}

function shouldIgnoreSwipe(target: EventTarget) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return Boolean(
    target.closest(
      "a,button,input,select,textarea,label,[role='button'],[role='application'],[data-no-screen-swipe='true']"
    )
  );
}
