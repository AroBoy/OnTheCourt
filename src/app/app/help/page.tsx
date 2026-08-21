import Link from "next/link";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { HelpHint } from "@/components/help/help-hint";
import { requireCurrentPlayerContext } from "@/features/app/current-context";

export default async function HelpPage() {
  const { profile, group } = await requireCurrentPlayerContext();

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-24 pt-5">
      <Link href="/app" className="text-sm font-bold text-court-blue">
        Wroc
      </Link>
      <p className="mt-5 text-xs font-bold uppercase tracking-wide text-[var(--team-accent)]">
        {group.name}
      </p>
      <h1 className="mt-1 text-3xl font-black">Jak to dziala?</h1>
      <p className="mt-2 text-sm text-slate-300">
        Krotka instrukcja dla gracza. Najwazniejsze akcje to karta profilu, zapis na gre i glosowanie po meczu.
      </p>

      <section className="mt-5 rounded-lg border border-white/10 bg-white/[0.04] p-4">
        <p className="text-xs font-bold uppercase text-slate-400">Szybki start</p>
        <div className="mt-3 space-y-2">
          <GuideStep done={isProfileReady(profile)}>
            Uzupelnij karte zawodnika: numer, pozycja i ulubiony zespol.
          </GuideStep>
          <GuideStep done={false}>
            Wejdz w najblizsza gre i wybierz GRAM albo NIE GRAM.
          </GuideStep>
          <GuideStep done={profile.totalXp > 0}>
            Po zakonczonej grze oddaj glosy w kategoriach. Za kazdy glos dostajesz +1 XP.
          </GuideStep>
        </div>
      </section>

      <section className="mt-5 space-y-3">
        <HelpHint title="Profil i karta zawodnika">
          Profil to Twoja karta w grupie. Pozycja pomaga pozniej sensownie dzielic sklady, a ulubiony zespol
          ustawia kolory aplikacji i karty.
        </HelpHint>

        <HelpHint title="Zapisy na gre">
          Przy najblizszej grze wybierz GRAM, jesli bedziesz. Wybierz NIE GRAM, gdy wiesz, ze Cie nie bedzie.
          Gdy nic nie klikniesz, status zostaje UNKNOWN.
        </HelpHint>

        <HelpHint title="Sklady i pozycje">
          Sklady sa ukladane z osob, ktore potwierdzily GRAM. Pozycje PG, SG, SF, PF i C pomagaja rozdzielic
          graczy rowniej, szczegolnie centrow.
        </HelpHint>

        <HelpHint title="Oceny po meczu">
          Po zakonczonej grze pojawia sie zakladka ocen. Glosowanie jest tajne. Mozesz wskazac graczy w kilku
          kategoriach, np. MVP, strzelec, obronca albo playmaker.
        </HelpHint>

        <HelpHint title="XP i MMR">
          XP pokazuje aktywnosc i postep. MMR to sila/ranking gracza w grupie. MMR rosnie glownie za zwyciestwa
          i nagrody po glosowaniu, a XP takze za samo oddanie glosu.
        </HelpHint>
      </section>

      <BottomNav active="HOME" />
    </main>
  );
}

function GuideStep({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-white/10 bg-black/20 px-3 py-3">
      <span
        className={
          done
            ? "mt-0.5 rounded-full bg-court-green px-2 py-1 text-[10px] font-black text-black"
            : "mt-0.5 rounded-full border border-white/15 px-2 py-1 text-[10px] font-black text-slate-300"
        }
      >
        {done ? "OK" : "TODO"}
      </span>
      <p className="text-sm text-slate-200">{children}</p>
    </div>
  );
}

function isProfileReady(profile: { jerseyNumber: number | null; preferredPosition: unknown; favoriteTeam: string | null }) {
  return profile.jerseyNumber != null && Boolean(profile.preferredPosition) && Boolean(profile.favoriteTeam);
}
