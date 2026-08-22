"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { OrganizationRole } from "@prisma/client";
import { requireGroupRole } from "@/domain/authorization/membership";
import { prisma } from "@/db/prisma";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { setActiveGroupId } from "@/features/app/active-group";
import { hashPassword } from "@/lib/auth/password";
import { slugify } from "@/lib/slug";

const createGroupSchema = z.object({
  groupName: z.string().min(2).max(100)
});

const updateMemberRoleSchema = z.object({
  membershipId: z.string().min(1),
  role: z.enum(["ADMIN", "PLAYER"])
});

const resetMemberPasswordSchema = z.object({
  membershipId: z.string().min(1),
  newPassword: z.string().min(8).max(128)
});

export async function createOrganizationGroupAction(formData: FormData) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsedResult = createGroupSchema.safeParse(Object.fromEntries(formData));

  if (!parsedResult.success) {
    redirect("/app/admin/groups/new?error=Podaj nazwe grupy.");
  }

  const groupName = parsedResult.data.groupName.trim();
  const groupSlug = await createUniqueGroupSlug(organization.id, slugify(groupName));
  let createdGroupId: string | null = null;

  await prisma.$transaction(async (tx) => {
    const sport = await tx.sport.upsert({
      where: { code: "BASKETBALL" },
      update: {},
      create: {
        code: "BASKETBALL",
        name: "Basketball",
        teamSize: 5,
        scoreUnit: "POINTS",
        config: {
          positions: ["PG", "SG", "SF", "PF", "C"],
          selfAssessmentLimit: 3
        }
      }
    });

    const createdGroup = await tx.group.create({
      data: {
        organizationId: organization.id,
        sportId: sport.id,
        name: groupName,
        slug: groupSlug
      }
    });
    createdGroupId = createdGroup.id;

    await tx.groupMembership.create({
      data: {
        userId: user.id,
        groupId: createdGroup.id,
        role: "OWNER"
      }
    });

    await tx.playerProfile.create({
      data: {
        userId: user.id,
        groupId: createdGroup.id,
        displayName: await createUniqueDisplayName(tx, createdGroup.id, user.name ?? "Owner"),
        currentMmr: 1000
      }
    });
  });

  if (createdGroupId) {
    await setActiveGroupId(createdGroupId);
  }

  redirect("/app/admin/invites?createdGroup=1");
}

export async function updateGroupMemberRoleAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER"]);
  const parsed = updateMemberRoleSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    redirect("/app/admin/group?error=Niepoprawna rola.");
  }

  const targetMembership = await prisma.groupMembership.findFirst({
    where: {
      id: parsed.data.membershipId,
      groupId: group.id,
      status: "ACTIVE"
    }
  });

  if (!targetMembership) {
    redirect("/app/admin/group?error=Nie znaleziono czlonka grupy.");
  }

  if (targetMembership.role === "OWNER") {
    redirect("/app/admin/group?error=Nie mozna zmienic wlasciciela grupy z tego ekranu.");
  }

  await prisma.groupMembership.update({
    where: { id: targetMembership.id },
    data: {
      role: parsed.data.role as OrganizationRole
    }
  });

  redirect("/app/admin/group?roles=1");
}

export async function resetGroupMemberPasswordAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = resetMemberPasswordSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    redirect("/app/admin/group?error=Haslo tymczasowe musi miec minimum 8 znakow.");
  }

  const targetMembership = await prisma.groupMembership.findFirst({
    where: {
      id: parsed.data.membershipId,
      groupId: group.id,
      status: "ACTIVE"
    },
    include: {
      user: true
    }
  });

  if (!targetMembership) {
    redirect("/app/admin/group?error=Nie znaleziono czlonka grupy.");
  }

  if (targetMembership.userId === user.id) {
    redirect("/app/admin/group?error=Wlasne haslo zmieniaj przez profil konta.");
  }

  if (targetMembership.role === "OWNER") {
    redirect("/app/admin/group?error=Nie resetujemy hasla glownego admina z tego ekranu.");
  }

  await prisma.user.update({
    where: { id: targetMembership.userId },
    data: {
      passwordHash: await hashPassword(parsed.data.newPassword)
    }
  });

  redirect("/app/admin/group?password=1");
}

async function createUniqueGroupSlug(organizationId: string, baseSlug: string) {
  const normalizedBase = baseSlug || "group";
  let candidate = normalizedBase;
  let suffix = 2;

  while (
    await prisma.group.findUnique({
      where: {
        organizationId_slug: {
          organizationId,
          slug: candidate
        }
      }
    })
  ) {
    candidate = `${normalizedBase}-${suffix}`;
    suffix += 1;
  }

  return candidate;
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
