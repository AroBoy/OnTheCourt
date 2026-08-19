import { createGroupAction } from "@/features/onboarding/actions";

export default async function OnboardingPage({
  searchParams
}: {
  searchParams?: Promise<{ error?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-5 py-8">
      <p className="text-sm font-semibold uppercase tracking-wide text-court-orange">Start</p>
      <h1 className="mt-3 text-3xl font-bold">Utworz pierwsza grupe</h1>
      <form action={createGroupAction} className="mt-6 space-y-4 rounded-lg border border-white/10 bg-white/[0.04] p-5">
        {params?.error ? (
          <div className="rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
            {params.error}
          </div>
        ) : null}
        <label className="block">
          <span className="text-sm text-slate-300">Nazwa organizacji</span>
          <input
            name="organizationName"
            defaultValue="Basket Marklowice"
            required
            className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
          />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Nazwa grupy</span>
          <input
            name="groupName"
            defaultValue="Basketball Group"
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
