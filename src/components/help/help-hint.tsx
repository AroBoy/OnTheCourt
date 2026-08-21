import { HelpCircle } from "lucide-react";
import type { ReactNode } from "react";

export function HelpHint({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="rounded-lg border border-white/10 bg-white/[0.04] p-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 font-bold text-slate-100">
        <HelpCircle className="size-4 text-[var(--team-accent)]" aria-hidden />
        {title}
      </summary>
      <div className="mt-2 text-slate-300">{children}</div>
    </details>
  );
}
