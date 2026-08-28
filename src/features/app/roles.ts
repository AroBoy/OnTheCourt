import { prisma } from "@/db/prisma";

export async function getCanManageGroup(userId: string, groupId: string) {
  const group = await prisma.group.findUnique({
    where: {
      id: groupId
    },
    include: {
      organization: {
        include: {
          memberships: {
            where: {
              userId,
              status: "ACTIVE"
            }
          }
        }
      }
    }
  });
  const membership = await prisma.groupMembership.findFirst({
    where: {
      userId,
      groupId,
      status: "ACTIVE"
    }
  });

  const organizationRole = group?.organization.memberships[0]?.role;
  return (
    membership?.role === "OWNER" ||
    membership?.role === "ADMIN" ||
    organizationRole === "OWNER" ||
    organizationRole === "ADMIN"
  );
}
