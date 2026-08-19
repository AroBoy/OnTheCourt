"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireUser } from "@/lib/auth/session";
import { slugify } from "@/lib/slug";
import { setActiveGroupId } from "@/features/app/active-group";

const createGroupSchema = z.object({
  organizationName: z.string().min(2).max(100),
  groupName: z.string().min(2).max(100)
});

function redirectWithError(error: string): never {
  redirect(`/app/onboarding?error=${encodeURIComponent(error)}`);
}

async function createUniqueOrganizationSlug(baseSlug: string) {
  const normalizedBase = baseSlug || "organization";
  let candidate = normalizedBase;
  let suffix = 2;

  while (await prisma.organization.findUnique({ where: { slug: candidate } })) {
    candidate = `${normalizedBase}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

export async function createGroupAction(formData: FormData) {
  const user = await requireUser();
  const parsedResult = createGroupSchema.safeParse(Object.fromEntries(formData));

  if (!parsedResult.success) {
    redirectWithError("Podaj nazwe organizacji i grupy.");
  }

  const parsed = parsedResult.data;

  const organizationSlug = await createUniqueOrganizationSlug(slugify(parsed.organizationName));
  const groupSlug = slugify(parsed.groupName);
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

    const organization = await tx.organization.create({
      data: {
        name: parsed.organizationName,
        slug: organizationSlug
      }
    });

    await tx.organizationMembership.create({
      data: {
        userId: user.id,
        organizationId: organization.id,
        role: "OWNER"
      }
    });

    const group = await tx.group.create({
      data: {
        organizationId: organization.id,
        sportId: sport.id,
        name: parsed.groupName,
        slug: groupSlug
      }
    });
    createdGroupId = group.id;

    await tx.groupMembership.create({
      data: {
        userId: user.id,
        groupId: group.id,
        role: "OWNER"
      }
    });

    await tx.playerProfile.create({
      data: {
        userId: user.id,
        groupId: group.id,
        displayName: user.name ?? "Owner",
        currentMmr: 1000
      }
    });
  });

  if (createdGroupId) {
    await setActiveGroupId(createdGroupId);
  }

  redirect("/app");
}
