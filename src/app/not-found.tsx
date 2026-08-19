import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-8">
      <section className="rounded-lg border border-white/10 bg-white/[0.04] p-5 shadow-2xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-court-orange">On The Court</p>
        <h1 className="mt-3 text-3xl font-black">Nie znaleziono strony</h1>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          Ten adres nie istnieje albo prowadzi do wygaslego widoku.
        </p>
        <Link
          href="/app"
          className="mt-6 block rounded-md bg-court-orange px-4 py-3 text-center font-bold text-black"
        >
          Przejdz do aplikacji
        </Link>
      </section>
    </main>
  );
}
