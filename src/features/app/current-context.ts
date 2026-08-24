import { redirect } from "next/navigation";
import { prisma } from "@/db/prisma";
import { requireUser } from "@/lib/auth/session";
import { getActiveGroupId } from "@/features/app/active-group";

export async function requireCurrentPlayerContext() {
  const user = await requireUser();
  const activeGroupId = await getActiveGroupId();

  const profile = await prisma.playerProfile.findFirst({
    where: {
      userId: user.id,
      ...(activeGroupId ? { groupId: activeGroupId } : {}),
      group: {
        memberships: {
          some: {
            userId: user.id,
            status: "ACTIVE"
          }
        },
        organization: {
          memberships: {
            some: {
              userId: user.id,
              status: "ACTIVE"
            }
          }
        }
      }
    },
    include: {
      group: {
        include: {
          organization: true,
          sport: true
        }
      },
      attributes: true,
      voteResultsWon: {
        select: {
          category: true
        }
      }
    },
    orderBy: {
      createdAt: "asc"
    }
  });

  if (!profile) {
    redirect("/app/onboarding");
  }

  return { user, profile, group: profile.group, organization: profile.group.organization };
}
