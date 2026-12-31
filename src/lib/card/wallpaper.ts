"use client";

import { formatShort, type EmergencyCard } from "./card";
import { phoneText } from "./pdf";

const WIDTH = 1080;
const HEIGHT = 2340;
const SIDE = 84;

/** A picture for the lock screen: readable without a code by whoever finds the phone. The upper third stays free for the clock, the lowest part for the buttons. */
export async function drawWallpaper(canvas: HTMLCanvasElement, card: EmergencyCard): Promise<void> {
  const family = getComputedStyle(document.body).fontFamily;
  await Promise.all([500, 700, 800].map((weight) => document.fonts.load(`${weight} 48px ${family}`))).catch(() => undefined);
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("This browser can't draw pictures.");
  draw.fillStyle = "#06090e";
  draw.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = draw.createRadialGradient(WIDTH * 0.8, 0, 0, WIDTH * 0.8, 0, 1300);
  glow.addColorStop(0, "rgb(6 182 212 / 0.28)");
  glow.addColorStop(1, "rgb(6 182 212 / 0)");
  draw.fillStyle = glow;
  draw.fillRect(0, 0, WIDTH, HEIGHT);

  /** Breaks a text into lines and cuts what doesn't fit, so that nothing runs into the next block. */
  const lines = (text: string, size: number, weight: number, width: number, most: number): string[] => {
    draw.font = `${weight} ${size}px ${family}`;
    const out: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && draw.measureText(next).width > width) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
    if (out.length <= most) return out;
    return [...out.slice(0, most - 1), `${out[most - 1]!} …`];
  };
  const write = (text: string, y: number, { size, weight = 500, colour = "#eef6f6", x = SIDE, width = WIDTH - SIDE * 2, most = 1 }: { size: number; weight?: number; colour?: string; x?: number; width?: number; most?: number }): number => {
    const rows = lines(text, size, weight, width, most);
    draw.fillStyle = colour;
    rows.forEach((row, index) => draw.fillText(row, x, y + index * size * 1.24, width));
    return y + rows.length * size * 1.24;
  };

  let y = 860;
  y = write(`Kartu obat darurat, ${formatShort(card.made)}`, y, { size: 40, weight: 700, colour: "#54d5ea" }) + 28;
  y = write(card.name, y + 30, { size: 88, weight: 800 }) - 8;
  if (card.facts.length > 0) y = write(card.facts.map((fact) => (fact.label === "Golongan darah" ? `gol. darah ${fact.value}` : fact.value)).join(", "), y, { size: 44, colour: "#c3d2d6" }) + 4;

  if (card.allergies.length > 0) {
    const rows = lines(card.allergies.join(", "), 62, 800, WIDTH - SIDE * 2 - 88, 2);
    const height = 126 + rows.length * 77;
    draw.fillStyle = "#c81e3f";
    draw.beginPath();
    draw.roundRect(SIDE, y, WIDTH - SIDE * 2, height, 40);
    draw.fill();
    write("Alergi obat", y + 66, { size: 38, weight: 700, colour: "#ffd9e0", x: SIDE + 44 });
    write(card.allergies.join(", "), y + 142, { size: 62, weight: 800, colour: "#ffffff", x: SIDE + 44, width: WIDTH - SIDE * 2 - 88, most: 2 });
    y += height + 74;
  } else y += 50;
  if (card.conditions.length > 0) {
    y = write("Kondisi medis", y, { size: 36, weight: 700, colour: "#8fa3a9" }) + 14;
    y = write(card.conditions.join(", "), y, { size: 48, weight: 700, most: 2 }) + 30;
  }
  // The regular ones and the marked ones. Whatever doesn't fit is counted, so that nobody takes the list for complete.
  if (card.medicines.length > 0) {
    y = write("Obat yang diminum", y, { size: 36, weight: 700, colour: "#8fa3a9" }) + 14;
    const room = Math.max(1, Math.floor((1960 - y) / 62));
    const shown = card.medicines.length > room ? card.medicines.slice(0, Math.max(1, room - 1)) : card.medicines;
    for (const entry of shown) y = write(`${entry.name}${entry.mark ? `, ${entry.mark.toLowerCase()}` : ""}`, y, { size: 44, weight: 700 }) + 8;
    if (shown.length < card.medicines.length) y = write(`dan ${card.medicines.length - shown.length} obat lain`, y, { size: 40, colour: "#c3d2d6" });
  }
  if (card.contact.name || card.contact.phone) {
    write("Hubungi", 2030, { size: 36, weight: 700, colour: "#8fa3a9" });
    write([card.contact.name, phoneText(card.contact.phone)].filter(Boolean).join(", "), 2090, { size: 52, weight: 800, colour: "#3ddba3" });
  }
}
export const toPng = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be written."))), "image/png"));
