"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireGroupRole } from "@/domain/authorization/membership";
import { prisma } from "@/db/prisma";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

const createEventSchema = z
  .object({
    title: z.string().min(2).max(120),
    location: z.string().min(2).max(160),
    startsAt: z.string().min(1),
    registrationDeadline: z.string().optional(),
    maxPlayers: z.coerce.number().int().min(2).max(60),
    recurrence: z.enum(["NONE", "WEEKLY"]).default("NONE")
  });

const finishEventSchema = z.object({
  eventId: z.string().min(1)
});

function redirectWithError(error: string): never {
  redirect(`/app/admin/events/new?error=${encodeURIComponent(error)}`);
}

export async function createEventAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);

  const parsedResult = createEventSchema.safeParse(Object.fromEntries(formData));

  if (!parsedResult.success) {
    redirectWithError(parsedResult.error.issues[0]?.message ?? "Niepoprawne dane gry.");
  }

  const parsed = parsedResult.data;
  const startsAt = parseDateTimeLocal(parsed.startsAt);
  const registrationDeadline = parsed.registrationDeadline
    ? parseDateTimeLocal(parsed.registrationDeadline)
    : null;

  if (!startsAt) {
    redirectWithError("Podaj poprawna date i godzine gry.");
  }

  if (parsed.registrationDeadline && !registrationDeadline) {
    redirectWithError("Podaj poprawny deadline zapisow.");
  }

  if (registrationDeadline && registrationDeadline.getTime() > startsAt.getTime()) {
    redirectWithError("Deadline zapisow nie moze byc pozniej niz start gry.");
  }

  const event = await prisma.event.create({
    data: {
      groupId: group.id,
      createdById: user.id,
      title: parsed.title,
      location: parsed.location,
      startsAt,
      registrationDeadline,
      maxPlayers: parsed.maxPlayers,
      status: "OPEN",
      recurrenceRule: parsed.recurrence === "WEEKLY" ? "FREQ=WEEKLY" : null
    }
  });

  redirect(`/app/games/${event.id}`);
}

function parseDateTimeLocal(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);

  if (!match) {
    return null;
  }

  const [, year, month, day, hour, minute] = match;
  const date = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    0,
    0
  );

  return Number.isNaN(date.getTime()) ? null : date;
}

export async function finishEventAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const parsed = finishEventSchema.parse(Object.fromEntries(formData));

  const event = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id
    },
    include: {
      matches: {
        where: {
          status: {
            in: ["PLANNED", "PLAYING"]
          }
        }
      },
      voteSessions: {
        where: {
          scope: "EVENT"
        }
      }
    }
  });

  if (!event) {
    throw new Error("Event not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.event.update({
      where: { id: event.id },
      data: { status: "FINISHED" }
    });

    await tx.match.updateMany({
      where: {
        eventId: event.id,
        status: {
          in: ["PLANNED", "PLAYING"]
        }
      },
      data: {
        status: "FINISHED",
        finishedAt: new Date(),
        clockRunning: false,
        clockStartedAt: null
      }
    });

    if (event.voteSessions.length === 0) {
      await tx.voteSession.create({
        data: {
          eventId: event.id,
          scope: "EVENT",
          status: "OPEN"
        }
      });
    }
  });

  revalidatePath("/app");
  revalidatePath("/app/games");
  revalidatePath(`/app/games/${event.id}`);
  redirect(`/app/games/${event.id}?tab=ratings&finished=1`);
}
