import Link from "next/link";
import { createOrganizationGroupAction } from "@/features/groups/actions";
import { requireCurrentPlayerContext } from "@/features/app/current-context";
import { requireGroupRole } from "@/domain/authorization/membership";

export default async function NewGroupPage({
  searchParams
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const { user, group, organization } = await requireCurrentPlayerContext();
  await requireGroupRole(user.id, group.id, ["OWNER", "ADMIN"]);
  const params = await searchParams;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-10 pt-5">
      <Link href="/app" className="text-sm font-bold text-court-blue">
        Wroc
      </Link>
      <p className="mt-5 text-xs font-bold uppercase tracking-wide text-court-orange">
        {organization.name}
      </p>
      <h1 className="mt-1 text-3xl font-black">Nowa grupa</h1>
      <p className="mt-2 text-sm text-slate-300">
        Utworzysz osobna grupe w tej samej organizacji. Po utworzeniu przejdziesz od razu do zaproszen.
      </p>

      <form action={createOrganizationGroupAction} className="mt-6 space-y-4 rounded-lg border border-white/10 bg-white/[0.04] p-5">
        {params?.error ? (
          <div className="rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
            {params.error}
          </div>
        ) : null}
        <label className="block">
          <span className="text-sm text-slate-300">Nazwa grupy</span>
          <input
            name="groupName"
            placeholder="np. Czwartkowy basket"
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>
        <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
          Utworz grupe
        </button>
      </form>
    </main>
  );
}
