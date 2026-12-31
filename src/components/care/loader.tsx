"use client";

import dynamic from "next/dynamic";

/** Everything below reads IndexedDB and the clock of the device, so the server draws only this outline. */
export const CareLoader = dynamic(() => import("./dashboard").then((module) => module.Dashboard), { ssr: false, loading: () => <Outline title="Jadwal obat keluarga" /> });

export function Outline({ title }: { title: string }) {
  return (
    <div aria-busy="true" className="pt-4">
      <h1 className="sr-only">{title}</h1>
      <p role="status" className="sr-only">Membuka halaman</p>
      <div className="h-12 w-full max-w-[34rem] rounded-full bg-raised opacity-60" />
      <div className="mt-24 grid gap-6 lg:grid-cols-[23rem_1fr]">
        <div className="h-[27rem] rounded-3xl bg-raised opacity-45" />
        <div className="hidden h-[27rem] rounded-3xl bg-raised opacity-45 lg:block" />
      </div>
    </div>
  );
}
