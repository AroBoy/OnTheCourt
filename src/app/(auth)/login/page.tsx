import Link from "next/link";
import { loginAction } from "@/lib/auth/actions";

export default async function LoginPage({
  searchParams
}: {
  searchParams?: Promise<{ error?: string; inviteToken?: string }>;
}) {
  const params = await searchParams;
  const hasInvalidCredentials = params?.error === "invalid-credentials";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-8">
      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5 shadow-2xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-court-orange">On The Court</p>
        <h1 className="mt-3 text-3xl font-bold">Logowanie</h1>
        {hasInvalidCredentials ? (
          <div className="mt-5 rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
            Nieprawidlowy email lub haslo.
          </div>
        ) : null}
        <form action={loginAction} className="mt-6 space-y-4">
          {params?.inviteToken ? (
            <input type="hidden" name="inviteToken" value={params.inviteToken} />
          ) : null}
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
              required
              className="mt-1 w-full rounded-md border border-white/10 bg-black/30 px-3 py-3 text-white outline-none focus:border-court-blue"
            />
          </label>
          <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
            Zaloguj
          </button>
        </form>
        <p className="mt-5 text-sm text-slate-300">
          Nie masz konta?{" "}
          <Link
            href={params?.inviteToken ? `/register?inviteToken=${encodeURIComponent(params.inviteToken)}` : "/register"}
            className="font-semibold text-court-blue"
          >
            Zarejestruj sie
          </Link>
        </p>
      </section>
    </main>
  );
}
