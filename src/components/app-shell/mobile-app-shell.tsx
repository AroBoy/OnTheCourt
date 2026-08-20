"use client";

import { type ReactNode, type TouchEvent, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const mainRoutes = ["/app", "/app/games", "/app/players", "/app/profile"];
const swipeThreshold = 72;
const verticalTolerance = 56;

type TouchPoint = {
  x: number;
  y: number;
};

export function MobileAppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const touchStartRef = useRef<TouchPoint | null>(null);
  const activeIndex = mainRoutes.indexOf(pathname);
  const canSwipeMainRoutes = activeIndex >= 0;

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
    <div onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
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
