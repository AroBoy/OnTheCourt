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
    venueId: z.string().optional(),
    venueName: z.string().max(120).optional(),
    venueAddress: z.string().max(180).optional(),
    venueMapsUrl: z.string().max(500).optional(),
    location: z.string().max(160).optional(),
    startsAt: z.string().min(1),
    registrationDeadline: z.string().optional(),
    maxPlayers: z.coerce.number().int().min(2).max(60),
    recurrence: z.enum(["NONE", "WEEKLY"]).default("NONE")
  });

const updateEventSchema = createEventSchema.extend({
  eventId: z.string().min(1)
});

const finishEventSchema = z.object({
  eventId: z.string().min(1)
});

function redirectWithError(error: string): never {
  redirect(`/app/admin/events/new?error=${encodeURIComponent(error)}`);
}

function redirectWithEditError(eventId: string, error: string): never {
  redirect(`/app/admin/events/${eventId}/edit?error=${encodeURIComponent(error)}`);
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

  const venue = await resolveEventVenue({
    groupId: group.id,
    venueId: parsed.venueId?.trim() || null,
    venueName: parsed.venueName?.trim() || null,
    venueAddress: parsed.venueAddress?.trim() || null,
    venueMapsUrl: parsed.venueMapsUrl?.trim() || null,
    legacyLocation: parsed.location?.trim() || null
  });

  if (!venue) {
    redirectWithError("Wybierz hale z listy albo wpisz nowa hale.");
  }

  const event = await prisma.event.create({
    data: {
      groupId: group.id,
      createdById: user.id,
      title: parsed.title,
      venueId: venue.venueId,
      location: venue.location,
      locationUrl: venue.locationUrl,
      startsAt,
      registrationDeadline,
      maxPlayers: parsed.maxPlayers,
      status: "OPEN",
      recurrenceRule: parsed.recurrence === "WEEKLY" ? "FREQ=WEEKLY" : null
    }
  });

  redirect(`/app/games/${event.id}`);
}

export async function updateEventAction(formData: FormData) {
  const { user, group } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);

  const parsedResult = updateEventSchema.safeParse(Object.fromEntries(formData));

  if (!parsedResult.success) {
    const eventId = String(formData.get("eventId") ?? "");
    redirectWithEditError(eventId, parsedResult.error.issues[0]?.message ?? "Niepoprawne dane gry.");
  }

  const parsed = parsedResult.data;
  const existingEvent = await prisma.event.findFirst({
    where: {
      id: parsed.eventId,
      groupId: group.id
    },
    include: {
      attendance: {
        where: {
          registeredStatus: "GOING"
        }
      }
    }
  });

  if (!existingEvent) {
    redirect("/app/games");
  }

  const startsAt = parseDateTimeLocal(parsed.startsAt);
  const registrationDeadline = parsed.registrationDeadline
    ? parseDateTimeLocal(parsed.registrationDeadline)
    : null;

  if (!startsAt) {
    redirectWithEditError(parsed.eventId, "Podaj poprawna date i godzine gry.");
  }

  if (parsed.registrationDeadline && !registrationDeadline) {
    redirectWithEditError(parsed.eventId, "Podaj poprawny deadline zapisow.");
  }

  if (registrationDeadline && registrationDeadline.getTime() > startsAt.getTime()) {
    redirectWithEditError(parsed.eventId, "Deadline zapisow nie moze byc pozniej niz start gry.");
  }

  if (parsed.maxPlayers < existingEvent.attendance.length) {
    redirectWithEditError(parsed.eventId, `Limit graczy nie moze byc mniejszy niz obecna liczba zapisanych: ${existingEvent.attendance.length}.`);
  }

  const venue = await resolveEventVenue({
    groupId: group.id,
    venueId: parsed.venueId?.trim() || null,
    venueName: parsed.venueName?.trim() || null,
    venueAddress: parsed.venueAddress?.trim() || null,
    venueMapsUrl: parsed.venueMapsUrl?.trim() || null,
    legacyLocation: parsed.location?.trim() || null,
    errorRedirect: (error) => redirectWithEditError(parsed.eventId, error)
  });

  if (!venue) {
    redirectWithEditError(parsed.eventId, "Wybierz hale z listy albo wpisz nowa hale.");
  }

  await prisma.event.update({
    where: { id: existingEvent.id },
    data: {
      title: parsed.title,
      venueId: venue.venueId,
      location: venue.location,
      locationUrl: venue.locationUrl,
      startsAt,
      registrationDeadline,
      maxPlayers: parsed.maxPlayers,
      recurrenceRule: parsed.recurrence === "WEEKLY" ? "FREQ=WEEKLY" : null
    }
  });

  revalidatePath("/app");
  revalidatePath("/app/games");
  revalidatePath(`/app/games/${existingEvent.id}`);
  redirect(`/app/games/${existingEvent.id}?updated=1`);
}

async function resolveEventVenue({
  groupId,
  venueId,
  venueName,
  venueAddress,
  venueMapsUrl,
  legacyLocation,
  errorRedirect = redirectWithError
}: {
  groupId: string;
  venueId: string | null;
  venueName: string | null;
  venueAddress: string | null;
  venueMapsUrl: string | null;
  legacyLocation: string | null;
  errorRedirect?: (error: string) => never;
}) {
  if (venueMapsUrl && !isHttpUrl(venueMapsUrl)) {
    errorRedirect("Link Google Maps musi zaczynac sie od http:// albo https://.");
  }

  if (venueName) {
    const venue = await prisma.venue.upsert({
      where: {
        groupId_name: {
          groupId,
          name: venueName
        }
      },
      update: {
        address: venueAddress ?? undefined,
        mapsUrl: venueMapsUrl ?? undefined
      },
      create: {
        groupId,
        name: venueName,
        address: venueAddress,
        mapsUrl: venueMapsUrl
      }
    });

    return {
      venueId: venue.id,
      location: venue.name,
      locationUrl: venue.mapsUrl ?? (venue.address ? createGoogleMapsSearchUrl(venue.address) : createGoogleMapsSearchUrl(venue.name))
    };
  }

  if (venueId) {
    const venue = await prisma.venue.findFirst({
      where: {
        id: venueId,
        groupId
      }
    });

    if (!venue) {
      errorRedirect("Wybrana hala nie istnieje w tej grupie.");
      return null;
    }

    return {
      venueId: venue.id,
      location: venue.name,
      locationUrl: venue.mapsUrl ?? (venue.address ? createGoogleMapsSearchUrl(venue.address) : createGoogleMapsSearchUrl(venue.name))
    };
  }

  if (legacyLocation) {
    return {
      venueId: null,
      location: legacyLocation,
      locationUrl: createGoogleMapsSearchUrl(legacyLocation)
    };
  }

  return null;
}

function createGoogleMapsSearchUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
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
