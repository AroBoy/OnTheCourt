import Link from "next/link";

const items = [
  { href: "/app", label: "HOME" },
  { href: "/app/games", label: "GAMES" },
  { href: "/app/players", label: "PLAYERS" },
  { href: "/app/profile", label: "PROFILE" }
];

export function BottomNav({ active }: { active: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-white/10 bg-court-black/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto grid max-w-md grid-cols-4 text-center text-xs font-semibold text-slate-300">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={item.label === active ? "text-court-orange" : "transition hover:text-white"}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
