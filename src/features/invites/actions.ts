"use server";

import { redirect } from "next/navigation";
import { requireGroupRole } from "@/domain/authorization/membership";
import { prisma } from "@/db/prisma";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { createOpaqueToken, hashToken } from "@/lib/auth/tokens";

const inviteDaysToLive = 30;
const defaultMaxUses = 50;

export async function createGroupInviteAction() {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const token = createOpaqueToken(24);
  const expiresAt = new Date(Date.now() + inviteDaysToLive * 24 * 60 * 60 * 1000);

  await prisma.inviteToken.create({
    data: {
      organizationId: organization.id,
      groupId: group.id,
      tokenHash: hashToken(token),
      role: "PLAYER",
      maxUses: defaultMaxUses,
      expiresAt,
      createdById: user.id
    }
  });

  redirect(`/app/admin/invites?token=${encodeURIComponent(token)}`);
}

export async function revokeInviteAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const inviteId = String(formData.get("inviteId") ?? "");

  if (!inviteId) {
    redirect("/app/admin/invites");
  }

  await prisma.inviteToken.updateMany({
    where: {
      id: inviteId,
      groupId: group.id,
      revokedAt: null
    },
    data: {
      revokedAt: new Date()
    }
  });

  redirect("/app/admin/invites?revoked=1");
}
