"use client";

import type { jsPDF as JsPdf } from "jspdf";
import { showNumber, waNumber } from "@/lib/remind/message";
import { formatShort, type EmergencyCard } from "./card";
import { formatClock } from "@/lib/care/words";

type Colour = [number, number, number];
const INK: Colour = [11, 29, 34];
const SOFT: Colour = [67, 88, 94];
const LINE: Colour = [201, 215, 217];
const MINT: Colour = [4, 104, 74];
const CORAL: Colour = [190, 18, 60];
const PALE: Colour = [238, 245, 245];
const MARGIN = 16;
const WIDTH = 210 - MARGIN * 2;

let fonts: Promise<[string, string]> | null = null;
/** Inter from this site, so that names in any Latin spelling print as they were typed. The service worker keeps it for offline use. */
function loadFonts(): Promise<[string, string]> {
  fonts ??= Promise.all(["regular", "bold"].map(async (weight) => {
    const response = await fetch(`/fonts/inter-${weight}.ttf`);
    if (!response.ok) throw new Error("The font for the PDF could not be loaded.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let text = "";
    for (let at = 0; at < bytes.length; at += 32_768) text += String.fromCharCode(...bytes.subarray(at, at + 32_768));
    return btoa(text);
  })).then(([regular, bold]): [string, string] => [regular!, bold!]).catch((problem: unknown) => {
    fonts = null;
    throw problem;
  });
  return fonts;
}
/** Emoji and other signs that the font lacks would print as boxes. */
const printable = (text: string) => text.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").replace(/ ,/g, ",").trim();
export const phoneText = (typed: string): string => {
  const number = waNumber(typed);
  return number ? showNumber(number) : typed;
};

/** One A4 page for each person. A long list of medicines goes on to the next page, with the name on top again. */
export async function cardPdf(cards: readonly EmergencyCard[]): Promise<Blob> {
  const [{ jsPDF }, { autoTable }, [regular, bold]] = await Promise.all([import("jspdf"), import("jspdf-autotable"), loadFonts()]);
  const pdf: JsPdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  for (const [style, data] of [["normal", regular], ["bold", bold]] as const) {
    pdf.addFileToVFS(`inter-${style}.ttf`, data);
    pdf.addFont(`inter-${style}.ttf`, "Inter", style);
  }
  pdf.setProperties({ title: `Kartu obat darurat ${cards.map((card) => card.name).join(", ")}`, creator: "Deceng Obat" });

  const write = (text: string, x: number, y: number, { size = 10, heavy = false, colour = INK, width = WIDTH }: { size?: number; heavy?: boolean; colour?: Colour; width?: number } = {}): number => {
    pdf.setFont("Inter", heavy ? "bold" : "normal").setFontSize(size).setTextColor(...colour);
    const lines = pdf.splitTextToSize(printable(text), width) as string[];
    const step = (size * 1.4) / 2.835;
    lines.forEach((line, index) => pdf.text(line, x, y + index * step));
    return y + lines.length * step;
  };

  cards.forEach((card, index) => {
    if (index > 0) pdf.addPage();
    const stamp = `${formatShort(card.made)}, ${formatClock(card.made)}`;
    pdf.setFillColor(...INK).rect(0, 0, 210, 24, "F");
    write("KARTU OBAT DARURAT", MARGIN, 11, { size: 15, heavy: true, colour: [255, 255, 255] });
    write("Tunjukkan kepada petugas IGD", MARGIN, 17.5, { size: 9.5, colour: [200, 220, 222] });
    pdf.setFont("Inter", "normal").setFontSize(9.5).setTextColor(200, 220, 222).text(`Dibuat ${stamp}`, 210 - MARGIN, 17.5, { align: "right" });

    let y = write(card.name, MARGIN, 37, { size: 24, heavy: true, width: WIDTH }) - 1;
    y = write(card.facts.map((fact) => (fact.label === "Golongan darah" ? `golongan darah ${fact.value}` : fact.value)).join(", ") || "Data diri belum diisi", MARGIN, y, { size: 12, colour: SOFT }) + 2;

    // Allergies first, and as the loudest thing on the page.
    const none = card.allergies.length === 0;
    const allergy = none ? "Belum ada alergi yang dicatat. Tetap tanyakan kepada keluarga." : card.allergies.join(", ");
    pdf.setFont("Inter", "bold").setFontSize(none ? 11 : 17);
    const rows = (pdf.splitTextToSize(printable(allergy), WIDTH - 12) as string[]).length;
    const height = 11 + rows * (none ? 5.6 : 8.4);
    pdf.setFillColor(...(none ? PALE : CORAL)).roundedRect(MARGIN, y, WIDTH, height, 2.5, 2.5, "F");
    write("Alergi obat", MARGIN + 6, y + 6.5, { size: 9.5, heavy: true, colour: none ? SOFT : [255, 226, 232] });
    write(allergy, MARGIN + 6, y + (none ? 12.5 : 14.2), { size: none ? 11 : 17, heavy: true, colour: none ? INK : [255, 255, 255], width: WIDTH - 12 });
    y += height + 8;

    if (card.conditions.length > 0) {
      write("Kondisi medis", MARGIN, y, { size: 9.5, heavy: true, colour: SOFT });
      y = write(card.conditions.join(", "), MARGIN, y + 6, { size: 13, heavy: true }) + 3;
    }
    if (card.contact.note.trim()) {
      write("Catatan penting", MARGIN, y, { size: 9.5, heavy: true, colour: SOFT });
      y = write(card.contact.note, MARGIN, y + 5.5, { size: 11 }) + 3;
    }

    write("Obat yang sedang diminum", MARGIN, y, { size: 9.5, heavy: true, colour: SOFT });
    if (card.medicines.length === 0) y = write("Tidak ada obat yang tercatat.", MARGIN, y + 6, { size: 11 }) + 4;
    else {
      const first = pdf.getNumberOfPages();
      autoTable(pdf, {
        startY: y + 2.5, margin: { left: MARGIN, right: MARGIN, top: 26, bottom: 24 }, theme: "plain", rowPageBreak: "avoid",
        head: [["Obat", "Dosis", "Waktu minum", "Terakhir diminum"]],
        body: card.medicines.map((entry) => [printable([entry.name, entry.ingredient].filter(Boolean).join("\n")) === entry.name ? printable(entry.name) : `${printable(entry.name)}\n${printable(entry.ingredient)}`, entry.dose, entry.when, entry.last]),
        styles: { font: "Inter", fontSize: 10, textColor: INK, cellPadding: { top: 2.6, bottom: 2.6, left: 2, right: 2 }, lineColor: LINE, lineWidth: { bottom: 0.25 }, overflow: "linebreak", valign: "top" },
        headStyles: { fontStyle: "bold", fontSize: 8.5, textColor: SOFT, lineWidth: { bottom: 0.6 }, lineColor: INK },
        columnStyles: { 0: { cellWidth: 62, fontStyle: "bold" }, 1: { cellWidth: 26 }, 2: { cellWidth: 52 }, 3: { cellWidth: 38 } },
        didParseCell: (cell) => {
          // Room below the name for the mark.
          if (cell.section === "body" && cell.column.index === 0 && card.medicines[cell.row.index]?.mark) cell.cell.styles.cellPadding = { top: 2.6, bottom: 8, left: 2, right: 2 };
        },
        didDrawCell: (cell) => {
          const mark = cell.section === "body" && cell.column.index === 0 ? card.medicines[cell.row.index]?.mark : null;
          if (!mark) return;
          pdf.setFont("Inter", "bold").setFontSize(8);
          const wide = pdf.getTextWidth(mark) + 4;
          const top = cell.cell.y + cell.cell.height - 7;
          pdf.setFillColor(...(mark === "Pengencer darah" ? CORAL : MINT)).roundedRect(cell.cell.x + 2, top, wide, 5, 1, 1, "F");
          pdf.setTextColor(255, 255, 255).text(mark, cell.cell.x + 4, top + 3.5);
        },
        didDrawPage: () => {
          if (pdf.getNumberOfPages() > first) write(`${card.name}, lanjutan daftar obat`, MARGIN, 18, { size: 12, heavy: true });
        },
      });
      y = (pdf as JsPdf & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
    }

    if (card.contact.name || card.contact.phone) {
      if (y > 250) {
        pdf.addPage();
        y = 24;
      }
      pdf.setFillColor(...PALE).roundedRect(MARGIN, y, WIDTH, 19, 2.5, 2.5, "F");
      write("Hubungi dalam keadaan darurat", MARGIN + 6, y + 6.5, { size: 9.5, heavy: true, colour: SOFT });
      write([card.contact.name, phoneText(card.contact.phone)].filter(Boolean).join(", "), MARGIN + 6, y + 14, { size: 14, heavy: true, width: WIDTH - 12 });
    }
  });

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page).setDrawColor(...LINE).setLineWidth(0.25).line(MARGIN, 279, 210 - MARGIN, 279);
    write("Dicatat oleh keluarga dengan Deceng Obat, bukan rekam medis. Cocokkan dengan etiket atau kemasan obatnya, dan tanyakan apakah ada obat lain, jamu, atau suplemen.", MARGIN, 284, { size: 8, colour: SOFT, width: WIDTH - 22 });
    pdf.setFont("Inter", "normal").setFontSize(8).setTextColor(...SOFT).text(`${page} dari ${pages}`, 210 - MARGIN, 284, { align: "right" });
  }
  return pdf.output("blob");
}
