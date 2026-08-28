"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireGroupMembership } from "@/domain/authorization/membership";
import { setActiveGroupId } from "@/features/app/active-group";
import { requireUser } from "@/lib/auth/session";

const switchGroupSchema = z.object({
  groupId: z.string().min(1)
});

export async function switchGroupAction(formData: FormData) {
  const user = await requireUser();
  const parsed = switchGroupSchema.parse(Object.fromEntries(formData));

  const memberships = await requireGroupMembership(user.id, parsed.groupId);

  if (memberships.organizationMembership.role === "OWNER" || memberships.organizationMembership.role === "ADMIN") {
    await prisma.$transaction([
      prisma.groupMembership.upsert({
        where: {
          userId_groupId: {
            userId: user.id,
            groupId: parsed.groupId
          }
        },
        update: {
          status: "ACTIVE",
          role: memberships.organizationMembership.role === "OWNER" ? "OWNER" : "ADMIN"
        },
        create: {
          userId: user.id,
          groupId: parsed.groupId,
          status: "ACTIVE",
          role: memberships.organizationMembership.role === "OWNER" ? "OWNER" : "ADMIN"
        }
      }),
      prisma.playerProfile.upsert({
        where: {
          userId_groupId: {
            userId: user.id,
            groupId: parsed.groupId
          }
        },
        update: {},
        create: {
          userId: user.id,
          groupId: parsed.groupId,
          displayName: user.name ?? user.email.split("@")[0],
          currentMmr: 1000
        }
      })
    ]);
  }

  await setActiveGroupId(parsed.groupId);

  redirect("/app");
}
