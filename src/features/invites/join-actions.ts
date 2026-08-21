"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/db/prisma";
import { setActiveGroupId } from "@/features/app/active-group";
import { requireUser } from "@/lib/auth/session";
import { hashToken } from "@/lib/auth/tokens";

export async function acceptInviteAction(formData: FormData) {
  const user = await requireUser();
  const token = String(formData.get("token") ?? "");

  if (!token) {
    redirect("/app");
  }

  const now = new Date();
  const invite = await prisma.inviteToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      organization: true,
      group: true
    }
  });

  if (
    !invite ||
    !invite.group ||
    invite.revokedAt ||
    invite.expiresAt < now ||
    (invite.maxUses != null && invite.uses >= invite.maxUses)
  ) {
    redirect(`/join/${encodeURIComponent(token)}?error=Zaproszenie jest niewazne albo wygaslo.`);
  }

  const inviteGroup = invite.group;

  await prisma.$transaction(async (tx) => {
    await tx.organizationMembership.upsert({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: invite.organizationId
        }
      },
      update: {
        status: "ACTIVE"
      },
      create: {
        userId: user.id,
        organizationId: invite.organizationId,
        role: "PLAYER"
      }
    });

    await tx.groupMembership.upsert({
      where: {
        userId_groupId: {
          userId: user.id,
          groupId: inviteGroup.id
        }
      },
      update: {
        status: "ACTIVE"
      },
      create: {
        userId: user.id,
        groupId: inviteGroup.id,
        role: invite.role
      }
    });

    const existingProfile = await tx.playerProfile.findUnique({
      where: {
        userId_groupId: {
          userId: user.id,
          groupId: inviteGroup.id
        }
      }
    });

    if (!existingProfile) {
      await tx.playerProfile.create({
        data: {
          userId: user.id,
          groupId: inviteGroup.id,
          displayName: await createUniqueDisplayName(tx, inviteGroup.id, user.name ?? "Player"),
          currentMmr: 1000
        }
      });
    }

    await tx.inviteToken.update({
      where: { id: invite.id },
      data: {
        uses: {
          increment: 1
        }
      }
    });
  });

  await setActiveGroupId(inviteGroup.id);
  redirect("/app?joined=1");
}

async function createUniqueDisplayName(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  groupId: string,
  baseName: string
) {
  const normalizedBase = baseName.trim() || "Player";
  let candidate = normalizedBase;
  let suffix = 2;

  while (
    await tx.playerProfile.findUnique({
      where: {
        groupId_displayName: {
          groupId,
          displayName: candidate
        }
      }
    })
  ) {
    candidate = `${normalizedBase} ${suffix}`;
    suffix += 1;
  }

  return candidate;
}
