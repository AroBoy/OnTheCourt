import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireGroupRole } from "@/domain/authorization/membership";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { updateEventAction } from "@/features/events/actions";
import { prisma } from "@/db/prisma";

export default async function EditEventPage({
  params,
  searchParams
}: {
  params: Promise<{ eventId: string }>;
  searchParams?: Promise<{ error?: string }>;
}) {
  const { eventId } = await params;
  const paramsData = await searchParams;
  const { user, group } = await requireCurrentPlayerContext();

  try {
    await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  } catch {
    redirect("/app/games");
  }

  const [event, venues] = await Promise.all([
    prisma.event.findFirst({
      where: {
        id: eventId,
        groupId: group.id
      }
    }),
    prisma.venue.findMany({
      where: { groupId: group.id },
      orderBy: { name: "asc" }
    })
  ]);

  if (!event) {
    notFound();
  }

  const startsAt = getDateTimeLocalValue(event.startsAt);
  const registrationDeadline = event.registrationDeadline
    ? getDateTimeLocalValue(event.registrationDeadline)
    : "";
  const recurrence = event.recurrenceRule === "FREQ=WEEKLY" ? "WEEKLY" : "NONE";
  const hasCurrentVenue = Boolean(event.venueId);

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-10 pt-5">
      <Link href={`/app/games/${event.id}`} className="text-sm font-bold text-court-blue">
        Back to game
      </Link>
      <p className="mt-5 text-xs font-bold uppercase tracking-wide text-court-orange">{group.name}</p>
      <h1 className="mt-1 text-3xl font-black">Edytuj gre</h1>

      <form action={updateEventAction} className="mt-6 space-y-4 rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <input type="hidden" name="eventId" value={event.id} />

        {paramsData?.error ? (
          <div className="rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
            {paramsData.error}
          </div>
        ) : null}

        <label className="block">
          <span className="text-sm text-slate-300">Nazwa</span>
          <input
            name="title"
            defaultValue={event.title}
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>

        <div className="rounded-md border border-white/10 bg-black/20 p-3">
          <label className="block">
            <span className="text-sm text-slate-300">Hala z listy</span>
            <select
              name="venueId"
              defaultValue={event.venueId ?? ""}
              className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
            >
              <option value="">Nowa hala albo wpis reczny</option>
              {venues.map((venue) => (
                <option key={venue.id} value={venue.id}>
                  {venue.name}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-3 grid gap-3">
            <label className="block">
              <span className="text-sm text-slate-300">Nowa hala</span>
              <input
                name="venueName"
                defaultValue={hasCurrentVenue ? "" : event.location}
                placeholder="np. Hala Sportowa Marklowice"
                className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
              />
            </label>
            <label className="block">
              <span className="text-sm text-slate-300">Adres nowej hali</span>
              <input
                name="venueAddress"
                placeholder="np. Wyzwolenia 71, Marklowice"
                className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
              />
            </label>
            <label className="block">
              <span className="text-sm text-slate-300">Link Google Maps nowej hali</span>
              <input
                name="venueMapsUrl"
                type="url"
                defaultValue={hasCurrentVenue ? "" : event.locationUrl ?? ""}
                placeholder="https://maps.app.goo.gl/..."
                className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
              />
            </label>
          </div>
        </div>

        <label className="block">
          <span className="text-sm text-slate-300">Data i godzina</span>
          <input
            name="startsAt"
            type="datetime-local"
            defaultValue={startsAt}
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Deadline zapisow</span>
          <input
            name="registrationDeadline"
            type="datetime-local"
            defaultValue={registrationDeadline}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Limit graczy</span>
          <input
            name="maxPlayers"
            type="number"
            min="2"
            max="60"
            defaultValue={event.maxPlayers}
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Cyklicznosc</span>
          <select
            name="recurrence"
            defaultValue={recurrence}
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          >
            <option value="NONE">Jednorazowo</option>
            <option value="WEEKLY">Co tydzien</option>
          </select>
        </label>

        <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
          Zapisz zmiany
        </button>
      </form>
    </main>
  );
}

function getDateTimeLocalValue(date: Date) {
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}
