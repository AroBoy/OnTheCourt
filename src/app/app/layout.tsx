import { MobileAppShell } from "@/components/app-shell/mobile-app-shell";
import { LoginIntroGate } from "@/components/intro/login-intro";
import { getActiveGroupId } from "@/features/app/active-group";
import { prisma } from "@/db/prisma";
import { getTeamThemeByFavoriteTeam } from "@/domain/teams/nba-team-themes";
import { getCurrentUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const favoriteTeam = user ? await getFavoriteTeamForUser(user.id) : null;
  const theme = getTeamThemeByFavoriteTeam(favoriteTeam);

  return (
    <MobileAppShell theme={theme}>
      <LoginIntroGate />
      {children}
    </MobileAppShell>
  );
}

async function getFavoriteTeamForUser(userId: string) {
  const activeGroupId = await getActiveGroupId();
  const profile = await prisma.playerProfile.findFirst({
    where: {
      userId,
      ...(activeGroupId ? { groupId: activeGroupId } : {})
    },
    orderBy: {
      createdAt: "asc"
    },
    select: {
      favoriteTeam: true
    }
  });

  return profile?.favoriteTeam ?? null;
}
