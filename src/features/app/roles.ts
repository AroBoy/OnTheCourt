import { prisma } from "@/db/prisma";

export async function getCanManageGroup(userId: string, groupId: string) {
  const membership = await prisma.groupMembership.findFirst({
    where: {
      userId,
      groupId,
      status: "ACTIVE"
    },
    include: {
      group: {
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
      }
    }
  });

  const organizationRole = membership?.group.organization.memberships[0]?.role;
  return (
    membership?.role === "OWNER" ||
    membership?.role === "ADMIN" ||
    organizationRole === "OWNER" ||
    organizationRole === "ADMIN"
  );
}
