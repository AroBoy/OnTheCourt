import Link from "next/link";
import { requireGroupRole } from "@/domain/authorization/membership";
import { prisma } from "@/db/prisma";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { resetGroupMemberPasswordAction, updateGroupMemberRoleAction } from "@/features/groups/actions";

export default async function GroupAdminPage({
  searchParams
}: {
  searchParams?: Promise<{ error?: string; password?: string; roles?: string }>;
}) {
  const { user, group } = await requireCurrentPlayerContext();
  const currentMemberships = await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const params = await searchParams;
  const canManageRoles =
    currentMemberships.groupMembership.role === "OWNER" ||
    currentMemberships.organizationMembership.role === "OWNER";
  const memberships = await prisma.groupMembership.findMany({
    where: {
      groupId: group.id,
      status: "ACTIVE"
    },
    include: {
      user: true,
      group: true
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }]
  });
  const profiles = await prisma.playerProfile.findMany({
    where: {
      groupId: group.id,
      userId: {
        in: memberships.map((membership) => membership.userId)
      }
    },
    select: {
      userId: true,
      displayName: true,
      currentMmr: true,
      preferredPosition: true
    }
  });
  const profileByUserId = new Map(profiles.map((profile) => [profile.userId, profile]));

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 pb-10 pt-5">
      <Link href="/app" className="text-sm font-bold text-court-blue">
        Wroc
      </Link>
      <p className="mt-5 text-xs font-bold uppercase tracking-wide text-[var(--team-accent)]">
        {group.name}
      </p>
      <h1 className="mt-1 text-3xl font-black">Zarzadzanie grupa</h1>
      <p className="mt-2 text-sm text-slate-300">
        Wlasciciel grupy moze nadac lokalnego admina. Lokalny admin moze pomagac przy grze i resetowac hasla
        tymczasowe graczom, ale nie rozdaje kolejnych uprawnien.
      </p>

      {params?.roles ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Rola w grupie zaktualizowana.
        </div>
      ) : null}
      {params?.password ? (
        <div className="mt-5 rounded-md border border-court-green/40 bg-court-green/10 px-3 py-2 text-sm text-green-100">
          Haslo tymczasowe ustawione.
        </div>
      ) : null}
      {params?.error ? (
        <div className="mt-5 rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          {params.error}
        </div>
      ) : null}

      <section className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]">
        {memberships.map((membership) => {
          const profile = profileByUserId.get(membership.userId);
          const displayName = profile?.displayName ?? membership.user.name ?? membership.user.email;
          const canChangeRole = canManageRoles && membership.role !== "OWNER";
          const canResetPassword = membership.role !== "OWNER" && membership.userId !== user.id;

          return (
            <div
              key={membership.id}
              className="grid gap-3 border-b border-white/10 p-4 last:border-b-0 sm:grid-cols-[1fr_auto] sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-lg font-black">{displayName}</p>
                  <RoleBadge role={membership.role} />
                </div>
                <p className="mt-1 text-sm text-slate-400">
                  {membership.user.email}
                  {profile ? ` · ${profile.preferredPosition ?? "FLEX"} · MMR ${profile.currentMmr}` : ""}
                </p>
              </div>

              {canChangeRole || canResetPassword ? (
                <div className="grid gap-2 sm:w-72">
                  {canChangeRole ? (
                    <form action={updateGroupMemberRoleAction} className="grid grid-cols-2 gap-2">
                      <input type="hidden" name="membershipId" value={membership.id} />
                      <button
                        name="role"
                        value="ADMIN"
                        className={
                          membership.role === "ADMIN"
                            ? "rounded-md bg-[var(--team-accent)] px-3 py-2 text-sm font-black text-[var(--team-accent-text)]"
                            : "rounded-md border border-white/15 px-3 py-2 text-sm font-bold text-white"
                        }
                      >
                        Admin
                      </button>
                      <button
                        name="role"
                        value="PLAYER"
                        className={
                          membership.role === "PLAYER"
                            ? "rounded-md bg-white px-3 py-2 text-sm font-black text-black"
                            : "rounded-md border border-white/15 px-3 py-2 text-sm font-bold text-white"
                        }
                      >
                        Gracz
                      </button>
                    </form>
                  ) : null}
                  {canResetPassword ? (
                    <details className="rounded-md border border-white/10 bg-black/15 px-3 py-2">
                      <summary className="cursor-pointer text-xs font-black uppercase text-slate-300">
                        Reset hasla
                      </summary>
                      <form action={resetGroupMemberPasswordAction} className="mt-3 grid gap-2">
                        <input type="hidden" name="membershipId" value={membership.id} />
                        <input
                          name="newPassword"
                          type="text"
                          minLength={8}
                          maxLength={128}
                          placeholder="Nowe haslo tymczasowe"
                          className="w-full rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm font-bold outline-none focus:border-[var(--team-accent)]"
                        />
                        <button className="rounded-md border border-amber-300/40 px-3 py-2 text-sm font-black text-amber-100">
                          Ustaw haslo
                        </button>
                      </form>
                    </details>
                  ) : null}
                </div>
              ) : membership.role === "OWNER" ? (
                <p className="rounded-md border border-white/10 px-3 py-2 text-center text-xs font-bold text-slate-300">
                  Glowny admin
                </p>
              ) : null}
            </div>
          );
        })}
      </section>
    </main>
  );
}

function RoleBadge({ role }: { role: "OWNER" | "ADMIN" | "PLAYER" }) {
  const label = role === "OWNER" ? "OWNER" : role === "ADMIN" ? "ADMIN" : "GRACZ";
  const className =
    role === "OWNER"
      ? "border-amber-300/50 bg-amber-300/15 text-amber-100"
      : role === "ADMIN"
        ? "border-court-blue/50 bg-court-blue/15 text-blue-100"
        : "border-white/10 bg-white/10 text-slate-300";

  return (
    <span className={`rounded-full border px-2 py-1 text-[10px] font-black uppercase ${className}`}>
      {label}
    </span>
  );
}
