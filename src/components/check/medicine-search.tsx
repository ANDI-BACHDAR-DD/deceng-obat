"use client";

import { Plus, Search } from "lucide-react";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { searchMedicines } from "@/lib/drugs/search";
import { cn } from "@/lib/utils";

/** Finds brands and active ingredients. What the list doesn't have can be added too, and is then openly called unknown. */
export function MedicineSearch({ taken, onAdd }: { taken: readonly string[]; onAdd: (name: string, ingredient: string) => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const options = useMemo(() => {
    const found = searchMedicines(query).filter((choice) => !taken.includes(choice.name.toLowerCase())).map((choice) => ({ ...choice, known: true }));
    const typed = query.trim();
    const exact = found.some((choice) => choice.name.toLowerCase() === typed.toLowerCase()) || taken.includes(typed.toLowerCase());
    return typed.length < 3 || exact ? found : [...found, { name: typed, ingredient: typed, known: false }];
  }, [query, taken]);
  const shown = open && options.length > 0;
  const pick = (index: number) => {
    const choice = options[index];
    if (!choice) return;
    onAdd(choice.name, choice.ingredient);
    setQuery("");
    setAt(0);
  };
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setAt((old) => (options.length === 0 ? 0 : (old + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length));
    } else if (event.key === "Enter" && shown) {
      event.preventDefault();
      pick(at);
    } else if (event.key === "Escape") setOpen(false);
  }
  return (
    <div className="relative" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <label htmlFor={id} className="mb-1.5 block text-note font-medium text-muted">Tambah merek atau zat aktif</label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[1.125rem] -translate-y-1/2 text-faint" aria-hidden="true" />
        <input
          id={id} role="combobox" aria-expanded={shown} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={shown ? `${id}-${at}` : undefined}
          autoComplete="off" spellCheck={false} maxLength={80} placeholder="Panadol, ibuprofen, antasida" value={query}
          onChange={(event) => { setQuery(event.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          className="h-12 w-full rounded-xl border border-line-strong bg-well pr-3.5 pl-10.5 text-base transition-colors placeholder:text-faint hover:border-faint focus:border-cyan focus:outline-2 focus:outline-offset-0 focus:outline-cyan/40 lansia:border-2"
        />
      </div>
      <ul id={`${id}-list`} role="listbox" aria-label="Obat yang cocok" hidden={!shown} className="glass glass-thick absolute inset-x-0 top-full z-20 mt-1.5 max-h-80 overflow-y-auto rounded-2xl p-1.5 shadow-float">
        {options.map((choice, index) => (
          <li key={`${choice.known}-${choice.name}`} id={`${id}-${index}`} role="option" aria-selected={index === at} onPointerDown={(event) => event.preventDefault()} onPointerMove={() => setAt(index)} onClick={() => pick(index)} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-2", index === at && "bg-raised-2")}>
            <span className="min-w-0 flex-1"><b className="block text-body leading-tight font-semibold">{choice.name}</b>{choice.known ? (choice.ingredient === choice.name ? null : <span className="block text-note text-muted">{choice.ingredient}</span>) : <span className="block text-note text-muted">Tidak ada di daftar kami, tetap tambahkan</span>}</span>
            <Plus className="size-4 shrink-0 text-cyan-ink" aria-hidden="true" />
          </li>
        ))}
      </ul>
    </div>
  );
}
