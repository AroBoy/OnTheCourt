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
    <main className="mx-auto min-h-screen w-full max-w-md px-0 pb-24 pt-0 md:max-w-2xl md:px-4 md:pt-5">
      <div className="md:mx-auto md:max-w-md">
        <PlayerCard
          profile={profile}
          level={level}
          editHref={isEditing ? "/app/profile" : "/app/profile?edit=1"}
          isEditing={isEditing}
        />
      </div>

      {isEditing ? (
        <section className="mx-4 mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-5 md:mx-auto md:max-w-md">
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

      <form action={logoutAction} className="mx-4 mt-5 md:mx-auto md:max-w-md">
        <button className="w-full rounded-md border border-white/15 px-4 py-3 font-bold">Wyloguj</button>
      </form>
      <BottomNav active="PROFILE" />
    </main>
  );
}
