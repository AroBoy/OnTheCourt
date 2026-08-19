"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { requireUser } from "@/lib/auth/session";
import { requireGroupMembership } from "@/domain/authorization/membership";

const attendanceSchema = z.object({
  eventId: z.string().min(1),
  status: z.enum(["GOING", "NOT_GOING"])
});

export async function setAttendanceAction(formData: FormData) {
  const user = await requireUser();
  const parsed = attendanceSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findUnique({
    where: { id: parsed.eventId },
    include: {
      group: true
    }
  });

  if (!event) {
    throw new Error("Event not found.");
  }

  if (event.status === "FINISHED" || event.status === "CANCELLED") {
    throw new Error("Attendance is closed for this event.");
  }

  await requireGroupMembership(user.id, event.groupId);

  const profile = await prisma.playerProfile.findUnique({
    where: {
      userId_groupId: {
        userId: user.id,
        groupId: event.groupId
      }
    }
  });

  if (!profile) {
    throw new Error("Player profile required.");
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.attendance.findUnique({
      where: {
        eventId_playerProfileId: {
          eventId: event.id,
          playerProfileId: profile.id
        }
      }
    });

    const nextStatus = existing?.registeredStatus === parsed.status ? "UNKNOWN" : parsed.status;

    await tx.attendance.upsert({
      where: {
        eventId_playerProfileId: {
          eventId: event.id,
          playerProfileId: profile.id
        }
      },
      update: {
        registeredStatus: nextStatus,
        checkedIn: nextStatus === "GOING" ? existing?.checkedIn ?? false : false,
        checkedInAt: nextStatus === "GOING" ? existing?.checkedInAt : null,
        waitlistPosition: null,
        statusChangedAt: new Date()
      },
      create: {
        eventId: event.id,
        playerProfileId: profile.id,
        registeredStatus: nextStatus,
        waitlistPosition: null,
        statusChangedAt: new Date()
      }
    });

    await tx.attendanceHistory.create({
      data: {
        eventId: event.id,
        playerProfileId: profile.id,
        fromStatus: existing?.registeredStatus,
        toStatus: nextStatus,
        changedByUserId: user.id
      }
    });

    if (nextStatus !== "GOING") {
      await tx.teamMember.deleteMany({
        where: {
          playerProfileId: profile.id,
          team: {
            eventId: event.id
          }
        }
      });
    }
  });

  revalidatePath("/app");
  revalidatePath("/app/games");
  revalidatePath(`/app/games/${event.id}`);
}
