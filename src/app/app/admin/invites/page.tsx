import Link from "next/link";
import { headers } from "next/headers";
import { requireGroupRole } from "@/domain/authorization/membership";
import { prisma } from "@/db/prisma";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { createGroupInviteAction, revokeInviteAction } from "@/features/invites/actions";

export default async function InvitesPage({
  searchParams
}: {
  searchParams?: Promise<{ createdGroup?: string; revoked?: string; token?: string }>;
}) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const params = await searchParams;
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "localhost:3000";
  const protocol = headerStore.get("x-forwarded-proto") ?? (host.includes("localhost") ? "http" : "https");
  const baseUrl = `${protocol}://${host}`;
  const createdInviteUrl = params?.token ? `${baseUrl}/join/${params.token}` : null;
  const invites = await prisma.inviteToken.findMany({
    where: {
      organizationId: organization.id,
      groupId: group.id
    },
    include: {
      createdBy: true
    },
    orderBy: {
      createdAt: "desc"
    },
    take: 12
  });
  const now = new Date();

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-10 pt-5">
      <Link href="/app" className="text-sm font-bold text-court-blue">
        Wroc
      </Link>
      <p className="mt-5 text-xs font-bold uppercase tracking-wide text-court-orange">
        {group.name}
      </p>
      <h1 className="mt-1 text-3xl font-black">Zaproszenia</h1>

      {params?.createdGroup ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Grupa utworzona. Teraz wygeneruj link dla zawodnikow.
        </div>
      ) : null}
      {params?.revoked ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Zaproszenie wylaczone.
        </div>
      ) : null}

      <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-5">
        <p className="text-sm font-bold">Link do grupy</p>
        <p className="mt-1 text-sm text-slate-400">
          Kazdy z linkiem moze dolaczyc jako zawodnik i zapisac sie na gry w tej grupie.
        </p>
        <form action={createGroupInviteAction} className="mt-4">
          <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
            Wygeneruj link
          </button>
        </form>
        {createdInviteUrl ? (
          <div className="mt-4 rounded-md border border-court-blue/40 bg-court-blue/10 p-3">
            <p className="text-xs font-bold uppercase text-blue-100">Nowy link</p>
            <p className="mt-2 break-all text-sm font-bold text-white">{createdInviteUrl}</p>
          </div>
        ) : null}
      </section>

      <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
        <p className="text-xs font-bold uppercase text-slate-400">Ostatnie linki</p>
        <div className="mt-3 space-y-2">
          {invites.map((invite) => {
            const isExpired = invite.expiresAt < now;
            const isUsedUp = invite.maxUses != null && invite.uses >= invite.maxUses;
            const isActive = !invite.revokedAt && !isExpired && !isUsedUp;

            return (
              <div key={invite.id} className="rounded-md border border-white/10 bg-black/20 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className={isActive ? "text-sm font-black text-green-100" : "text-sm font-black text-slate-400"}>
                      {isActive ? "Aktywny" : "Nieaktywny"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Uzycia {invite.uses}/{invite.maxUses ?? "--"} · do {invite.expiresAt.toLocaleDateString("pl-PL")}
                    </p>
                  </div>
                  {isActive ? (
                    <form action={revokeInviteAction}>
                      <input type="hidden" name="inviteId" value={invite.id} />
                      <button className="rounded-md border border-white/15 px-3 py-2 text-xs font-bold">
                        Wylacz
                      </button>
                    </form>
                  ) : null}
                </div>
              </div>
            );
          })}
          {invites.length === 0 ? (
            <p className="text-sm text-slate-400">Nie ma jeszcze zaproszen dla tej grupy.</p>
          ) : null}
        </div>
      </section>
    </main>
  );
}
