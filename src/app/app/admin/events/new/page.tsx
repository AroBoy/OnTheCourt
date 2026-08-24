import Link from "next/link";
import { redirect } from "next/navigation";
import { requireGroupRole } from "@/domain/authorization/membership";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { createEventAction } from "@/features/events/actions";
import { prisma } from "@/db/prisma";

export default async function NewEventPage({
  searchParams
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const { user, group } = await requireCurrentPlayerContext();
  const params = await searchParams;

  try {
    await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  } catch {
    redirect("/app/games");
  }

  const defaultStartsAt = getDefaultDateTimeLocal(7);
  const defaultDeadline = getDefaultDateTimeLocal(3);
  const venues = await prisma.venue.findMany({
    where: { groupId: group.id },
    orderBy: { name: "asc" }
  });

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-10 pt-5">
      <Link href="/app/games" className="text-sm font-bold text-court-blue">
        Back to games
      </Link>
      <p className="mt-5 text-xs font-bold uppercase tracking-wide text-court-orange">{group.name}</p>
      <h1 className="mt-1 text-3xl font-black">Dodaj gre</h1>

      <form action={createEventAction} className="mt-6 space-y-4 rounded-lg border border-white/10 bg-white/[0.04] p-5">
        {params?.error ? (
          <div className="rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
            {params.error}
          </div>
        ) : null}

        <label className="block">
          <span className="text-sm text-slate-300">Nazwa</span>
          <input
            name="title"
            defaultValue="Tuesday Basketball"
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>

        <div className="rounded-md border border-white/10 bg-black/20 p-3">
          <label className="block">
            <span className="text-sm text-slate-300">Hala z listy</span>
            <select
              name="venueId"
              defaultValue=""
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
            defaultValue={defaultStartsAt}
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Deadline zapisow</span>
          <input
            name="registrationDeadline"
            type="datetime-local"
            defaultValue={defaultDeadline}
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
            defaultValue="15"
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Cyklicznosc</span>
          <select
            name="recurrence"
            defaultValue="NONE"
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          >
            <option value="NONE">Jednorazowo</option>
            <option value="WEEKLY">Co tydzien</option>
          </select>
        </label>

        <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
          Utworz gre
        </button>
      </form>
    </main>
  );
}

function getDefaultDateTimeLocal(daysFromNow: number) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(daysFromNow === 7 ? 19 : 15, 0, 0, 0);

  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}
