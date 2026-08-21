import Link from "next/link";
import { CalendarDays, Home, UserRound, UsersRound } from "lucide-react";
import type { ComponentType } from "react";

const items = [
  { href: "/app", label: "HOME", icon: Home },
  { href: "/app/games", label: "GAMES", icon: CalendarDays },
  { href: "/app/players", label: "PLAYERS", icon: UsersRound },
  { href: "/app/profile", label: "PROFILE", icon: UserRound }
];

export function BottomNav({ active }: { active: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-court-black/95 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:bottom-4 md:border-0 md:bg-transparent md:px-4 md:pb-0 md:pt-0">
      <div className="mx-auto grid max-w-md grid-cols-4 rounded-2xl border border-white/10 bg-court-black/90 p-1 text-center text-[10px] font-black text-slate-400 shadow-2xl shadow-black/50 backdrop-blur-xl md:max-w-lg">
        {items.map((item) => {
          const isActive = item.label === active;

          return (
            <BottomNavItem
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={isActive}
            />
          );
        })}
      </div>
    </nav>
  );
}

function BottomNavItem({
  href,
  label,
  icon: Icon,
  active
}: {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={
        active
          ? "flex flex-col items-center justify-center gap-1 rounded-xl bg-[var(--team-accent)] px-2 py-2 text-[var(--team-accent-text)] shadow-lg shadow-black/30"
          : "flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 transition hover:bg-white/10 hover:text-white"
      }
    >
      <Icon className="size-5" aria-hidden />
      <span className="leading-none">{label}</span>
    </Link>
  );
}
