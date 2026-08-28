import { cookies } from "next/headers";
import Link from "next/link";
import { LoginIntro } from "@/components/intro/login-intro";
import { prisma } from "@/db/prisma";
import { acceptInviteAction } from "@/features/invites/join-actions";
import { getCurrentUser } from "@/lib/auth/session";
import { hashToken } from "@/lib/auth/tokens";

const loginIntroCookie = "otc_login_intro";

export default async function JoinPage({
  params,
  searchParams
}: {
  params: Promise<{ token: string }>;
  searchParams?: Promise<{ error?: string; intro?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const cookieStore = await cookies();
  const showLoginIntro = query?.intro === "login" || cookieStore.get(loginIntroCookie)?.value === "1";
  const user = await getCurrentUser();
  const invite = await prisma.inviteToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      group: true
    }
  });
  const now = new Date();
  const isValid =
    invite &&
    invite.group &&
    !invite.revokedAt &&
    invite.expiresAt >= now &&
    (invite.maxUses == null || invite.uses < invite.maxUses);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-8">
      <LoginIntro active={showLoginIntro} />
      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5 shadow-2xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-court-orange">On The Court</p>
        <h1 className="mt-3 text-3xl font-black">Zaproszenie do gry</h1>

        {query?.error ? (
          <div className="mt-5 rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
            {query.error}
          </div>
        ) : null}

        {isValid && invite?.group ? (
          <>
            <div className="mt-5 rounded-md border border-white/10 bg-black/25 p-4">
              <p className="text-xs font-bold uppercase text-slate-400">Grupa</p>
              <p className="mt-1 text-xl font-black">{invite.group.name}</p>
              <p className="mt-3 text-sm text-slate-300">
                Dolacz, uzupelnij karte zawodnika i zapisuj sie na najblizsze gry.
              </p>
            </div>

            {user ? (
              <form action={acceptInviteAction} className="mt-5">
                <input type="hidden" name="token" value={token} />
                <button className="w-full rounded-md bg-court-orange px-4 py-3 font-bold text-black">
                  Dolacz do grupy
                </button>
              </form>
            ) : (
              <div className="mt-5 grid gap-3">
                <Link
                  href={`/register?inviteToken=${encodeURIComponent(token)}`}
                  className="rounded-md bg-court-orange px-4 py-3 text-center font-bold text-black"
                >
                  Utworz konto i dolacz
                </Link>
                <Link
                  href={`/login?inviteToken=${encodeURIComponent(token)}`}
                  className="rounded-md border border-white/15 px-4 py-3 text-center font-bold"
                >
                  Mam konto
                </Link>
              </div>
            )}
          </>
        ) : (
          <div className="mt-5 rounded-md border border-red-400/40 bg-red-500/10 px-3 py-2 text-sm text-red-100">
            To zaproszenie jest niewazne albo wygaslo.
          </div>
        )}
      </section>
    </main>
  );
}
