import { prisma } from "@/db/prisma";

export async function requireGroupMembership(userId: string, groupId: string) {
  const group = await prisma.group.findUnique({
    where: {
      id: groupId
    },
    include: {
      organization: true
    }
  });

  if (!group) {
    throw new Error("Group membership required.");
  }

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

  const organizationMembership = await prisma.organizationMembership.findFirst({
    where: {
      userId,
      organizationId: group.organizationId,
      status: "ACTIVE"
    }
  });

  if (!organizationMembership) {
    throw new Error("Organization membership required.");
  }

  if (!membership && organizationMembership.role !== "OWNER" && organizationMembership.role !== "ADMIN") {
    throw new Error("Group membership required.");
  }

  return {
    groupMembership: membership ?? {
      id: `organization-${organizationMembership.id}`,
      userId,
      groupId,
      role: organizationMembership.role,
      status: organizationMembership.status,
      createdAt: organizationMembership.createdAt,
      updatedAt: organizationMembership.updatedAt,
      group
    },
    organizationMembership
  };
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
