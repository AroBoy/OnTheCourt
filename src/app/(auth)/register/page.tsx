import Link from "next/link";
import { registerAction } from "@/lib/auth/actions";

export default async function RegisterPage({
  searchParams
}: {
  searchParams?: Promise<{ inviteToken?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-8">
      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5 shadow-2xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-court-orange">On The Court</p>
        <h1 className="mt-3 text-3xl font-bold">Nowe konto</h1>
        <form action={registerAction} className="mt-6 space-y-4">
          {params?.inviteToken ? (
            <input type="hidden" name="inviteToken" value={params.inviteToken} />
          ) : null}
          <label className="block">
            <span className="text-sm text-slate-300">Imie lub ksywa</span>
            <input
              name="name"
              required
              className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-300">Email</span>
            <input
              name="email"
              type="email"
              required
              className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-300">Haslo</span>
            <input
              name="password"
              type="password"
              minLength={8}
              required
              className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
            />
          </label>
          <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
            Utworz konto
          </button>
        </form>
        <p className="mt-5 text-sm text-slate-300">
          Masz juz konto?{" "}
          <Link
            href={params?.inviteToken ? `/login?inviteToken=${encodeURIComponent(params.inviteToken)}` : "/login"}
            className="font-semibold text-court-blue"
          >
            Zaloguj sie
          </Link>
        </p>
      </section>
    </main>
  );
}
