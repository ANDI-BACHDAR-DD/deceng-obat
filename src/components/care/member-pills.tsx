"use client";

import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { useEffect, useRef } from "react";
import type { Member } from "@/lib/care/types";
import { RELATION_NAMES } from "@/lib/care/words";
import { cn, SPRING } from "@/lib/utils";

/** "Ayah" says more than a name. Two children, or a relation called "Lainnya", go by their names. */
export function pillName(member: Member, all: readonly Member[]): string {
  return member.relation === "OTHER" || all.filter((other) => other.relation === member.relation).length > 1 ? member.name : RELATION_NAMES[member.relation];
}

export function MemberPills({ members, current, onChoose, onAdd }: { members: Member[]; current: string; onChoose: (id: string) => void; /** Left out in Mode Lansia, where it sits below the medicines. */ onAdd: (() => void) | null }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const here = row.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    // Only the row moves. scrollIntoView would take the page along.
    if (here && row.current) row.current.scrollTo({ left: here.offsetLeft - (row.current.clientWidth - here.offsetWidth) / 2, behavior: "smooth" });
  }, [current]);
  const pill = "relative flex min-h-11 shrink-0 items-center rounded-full px-4 text-body font-semibold whitespace-nowrap transition-colors lansia:min-h-14 lansia:border-2 lansia:px-5 lansia:text-lg";
  return (
    <nav ref={row} aria-label="Anggota keluarga" className="no-scrollbar relative -mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0 lansia:mx-0 lansia:flex-wrap lansia:gap-2.5 lansia:px-0">
      {members.map((member) => {
        const here = member.id === current;
        return (
          <button key={member.id} type="button" aria-pressed={here} title={member.name} onClick={() => onChoose(member.id)} className={cn(pill, here ? "text-canvas" : "text-muted hover:bg-raised-2 hover:text-ink")}>
            {here ? <motion.span layoutId="member" transition={SPRING} className="absolute inset-0 rounded-full bg-ink" /> : null}
            <span className="relative">{pillName(member, members)}</span>
          </button>
        );
      })}
      {onAdd ? <button type="button" onClick={onAdd} className={cn(pill, "gap-1.5 border-dashed text-cyan-ink hover:bg-raised-2")}><Plus className="size-[1.1em]" strokeWidth={2.25} aria-hidden="true" />Tambah anggota</button> : null}
    </nav>
  );
}
