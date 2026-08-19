import Link from "next/link";
import { Pencil, X } from "lucide-react";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { calculateLevel } from "@/domain/xp/calculate-level";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { PlayerCard } from "@/features/profile/player-card";
import { ProfileForm } from "@/features/profile/profile-form";
import { logoutAction } from "@/lib/auth/actions";
import { prisma } from "@/db/prisma";

export default async function ProfilePage({
  searchParams
}: {
  searchParams?: Promise<{ edit?: string; error?: string }>;
}) {
  const { user, profile, organization } = await requireCurrentPlayerContext();
  const params = await searchParams;
  const isEditing = params?.edit === "1" || Boolean(params?.error);
  const levelConfigs = await prisma.levelConfig.findMany({
    where: { organizationId: organization.id },
    orderBy: { minXp: "asc" }
  });
  const level = calculateLevel(profile.totalXp, levelConfigs);

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Profile</h1>
        <Link
          href={isEditing ? "/app/profile" : "/app/profile?edit=1"}
          className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-black uppercase text-slate-200 transition hover:border-court-orange/60 hover:text-white"
        >
          {isEditing ? <X className="size-4" aria-hidden="true" /> : <Pencil className="size-4" aria-hidden="true" />}
          {isEditing ? "Zamknij" : "Edytuj"}
        </Link>
      </div>

      <div className="mt-5">
        <PlayerCard profile={profile} level={level} />
      </div>

      {isEditing ? (
        <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-5">
          <p className="text-xs font-bold uppercase text-slate-400">Edytuj karte</p>
          <p className="mt-1 text-sm text-slate-400">{user.email}</p>
          {params?.error ? (
            <div className="mt-4 rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
              {params.error}
            </div>
          ) : null}
          <ProfileForm
          displayName={profile.displayName}
          jerseyNumber={profile.jerseyNumber}
          heightCm={profile.heightCm}
          age={profile.age}
          city={profile.city}
          preferredPosition={profile.preferredPosition}
            favoritePlayer={profile.favoritePlayer}
            favoriteTeam={profile.favoriteTeam}
          />
        </section>
      ) : null}

      <form action={logoutAction} className="mt-5">
        <button className="w-full rounded-md border border-white/15 px-4 py-3 font-bold">Wyloguj</button>
      </form>
      <BottomNav active="PROFILE" />
    </main>
  );
}
