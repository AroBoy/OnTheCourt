import { prisma } from "@/db/prisma";

export async function requireGroupMembership(userId: string, groupId: string) {
  const membership = await prisma.groupMembership.findFirst({
    where: {
      userId,
      groupId,
      status: "ACTIVE"
    },
    include: {
      group: {
        include: {
          organization: true
        }
      }
    }
  });

  if (!membership) {
    throw new Error("Group membership required.");
  }

  const organizationMembership = await prisma.organizationMembership.findFirst({
    where: {
      userId,
      organizationId: membership.group.organizationId,
      status: "ACTIVE"
    }
  });

  if (!organizationMembership) {
    throw new Error("Organization membership required.");
  }

  return { groupMembership: membership, organizationMembership };
}

export async function requireGroupRole(
  userId: string,
  groupId: string,
  roles: Array<"OWNER" | "ADMIN" | "PLAYER">
) {
  const memberships = await requireGroupMembership(userId, groupId);

  if (
    !roles.includes(memberships.groupMembership.role) &&
    !roles.includes(memberships.organizationMembership.role)
  ) {
    throw new Error("Insufficient role.");
  }

  return memberships;
}
