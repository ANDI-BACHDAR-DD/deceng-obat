"use client";

import { ImageUp } from "lucide-react";
import { useState, type DragEvent } from "react";
import { cn } from "@/lib/utils";

/** The frame that holds the photo. While somebody waits, a beam of light reads it from top to bottom. */
export function Viewfinder({ picture, scanning, done, onFile }: { picture: string | null; scanning: boolean; done: boolean; onFile: (file: File) => void }) {
  const [over, setOver] = useState(false);
  function drop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    const file = event.dataTransfer.files[0];
    if (file && !scanning) onFile(file);
  }
  const corner = cn("absolute size-9 border-[3px] transition-colors duration-300", done ? "border-mint" : "border-cyan", over && "border-ink");
  return (
    <div onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop} className="relative aspect-[4/5] w-full rounded-[1.75rem] bg-well p-3.5 max-lg:max-h-[27rem] lansia:border-2">
      <span aria-hidden="true" className={cn(corner, "top-0 left-0 rounded-tl-[1.75rem] border-r-0 border-b-0")} />
      <span aria-hidden="true" className={cn(corner, "top-0 right-0 rounded-tr-[1.75rem] border-b-0 border-l-0")} />
      <span aria-hidden="true" className={cn(corner, "bottom-0 left-0 rounded-bl-[1.75rem] border-t-0 border-r-0")} />
      <span aria-hidden="true" className={cn(corner, "right-0 bottom-0 rounded-br-[1.75rem] border-t-0 border-l-0")} />
      <div className="relative size-full overflow-hidden rounded-2xl">
        {picture ? (
          // A photo from this device has no address that next/image could fetch.
          // eslint-disable-next-line @next/next/no-img-element
          <img key={picture} src={picture} alt="Etiket yang dipindai" className="animate-settle size-full object-contain" />
        ) : (
          <div className="grid size-full place-content-center justify-items-center gap-3 px-6 text-center text-muted">
            <ImageUp className="size-10 text-cyan-ink" strokeWidth={1.4} aria-hidden="true" />
            <p className="max-w-[24ch] text-body font-medium text-balance">{over ? "Lepaskan fotonya di sini" : "Foto etiketnya dari dekat, tegak, dan terang"}</p>
          </div>
        )}
        {scanning ? (
          <div aria-hidden="true" className="absolute inset-0">
            <div className="absolute inset-0 bg-[#03181d]/35" />
            <div className="animate-beam absolute inset-x-0 h-0">
              <div className="absolute inset-x-0 -top-20 h-40 bg-[radial-gradient(closest-side,rgb(6_182_212/0.55),transparent)]" />
              <div className="absolute inset-x-0 -top-px h-[3px] bg-[#c5f7ff] shadow-[0_0_14px_3px_#06b6d4,0_0_44px_10px_rgb(6_182_212/0.65)]" />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
