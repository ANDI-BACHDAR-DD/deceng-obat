import { phoneText } from "@/lib/card/pdf";
import { formatShort, type EmergencyCard } from "@/lib/card/card";
import { formatClock } from "@/lib/care/words";
import { cn } from "@/lib/utils";

/** The card as a doctor reads it: black on white in every theme, allergies first. */
export function Paper({ card }: { card: EmergencyCard }) {
  const term = "text-note font-semibold text-[#43585e]";
  return (
    <article aria-label={`Kartu obat darurat ${card.name}`} className="overflow-hidden rounded-3xl bg-white text-[#0b1d22] shadow-float lansia:border-2 lansia:border-line-strong">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-[#0b1d22] px-5 py-3.5 text-white sm:px-7">
        <p className="text-body font-bold">Kartu obat darurat</p>
        <p className="text-note text-[#c8dcde]">{formatShort(card.made)}, {formatClock(card.made)}</p>
      </header>
      <div className="space-y-6 px-5 py-6 sm:px-7">
        <div>
          <h2 className="text-3xl leading-tight font-extrabold tracking-[-0.035em] sm:text-4xl">{card.name}</h2>
          <dl className="mt-3 flex flex-wrap gap-x-7 gap-y-2">
            {card.facts.map((fact) => <div key={fact.label}><dt className={term}>{fact.label}</dt><dd className="text-xl font-bold">{fact.value}</dd></div>)}
            {card.facts.length === 0 ? <p className="text-body text-[#43585e]">Umur, berat, dan golongan darah belum diisi.</p> : null}
          </dl>
        </div>
        {card.allergies.length > 0 ? (
          <div className="rounded-2xl bg-[#be123c] px-5 py-4 text-white"><p className="text-note font-semibold text-[#ffe2e8]">Alergi obat</p><p className="mt-0.5 text-2xl leading-tight font-extrabold tracking-[-0.02em] sm:text-3xl">{card.allergies.join(", ")}</p></div>
        ) : <p className="rounded-2xl bg-[#eef5f5] px-5 py-4 text-body font-medium">Belum ada alergi yang dicatat. Tetap tanyakan kepada keluarga.</p>}
        {card.conditions.length > 0 ? <div><p className={term}>Kondisi medis</p><p className="mt-0.5 text-lg font-bold">{card.conditions.join(", ")}</p></div> : null}
        {card.contact.note.trim() ? <div><p className={term}>Catatan penting</p><p className="mt-0.5 text-body font-medium whitespace-pre-line">{card.contact.note}</p></div> : null}
        <div>
          <p className={term}>Obat yang sedang diminum</p>
          {card.medicines.length === 0 ? <p className="mt-1 text-body">Tidak ada obat yang tercatat.</p> : (
            <ul className="mt-1.5 divide-y divide-[#c9d7d9] border-y border-[#c9d7d9]">
              {card.medicines.map((entry) => (
                <li key={entry.id} className="grid gap-x-6 gap-y-1 border-[#c9d7d9] py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <div><p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-body font-bold">{entry.name}{entry.mark ? <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-bold text-white", entry.mark === "Pengencer darah" ? "bg-[#be123c]" : "bg-[#04684a]")}>{entry.mark}</span> : null}</p>{entry.ingredient ? <p className="text-note text-[#43585e]">{entry.ingredient}</p> : null}</div>
                  <div className="text-note"><p className="font-semibold">{entry.dose}, {entry.when.charAt(0).toLowerCase() + entry.when.slice(1)}</p><p className="text-[#43585e]">Terakhir diminum: {entry.last}</p></div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {card.contact.name || card.contact.phone ? <div className="rounded-2xl bg-[#eef5f5] px-5 py-4"><p className={term}>Hubungi dalam keadaan darurat</p><p className="mt-0.5 flex flex-wrap gap-x-4 text-lg font-bold">{card.contact.name}{card.contact.phone ? <a href={`tel:${card.contact.phone.replace(/[^\d+]/g, "")}`} className="underline decoration-[#84969d] underline-offset-4">{phoneText(card.contact.phone)}</a> : null}</p></div> : null}
        <p className="text-note text-[#43585e]">Dicatat oleh keluarga, bukan rekam medis. Cocokkan dengan etiket obatnya, dan tanyakan apakah ada obat lain, jamu, atau suplemen.</p>
      </div>
    </article>
  );
}
