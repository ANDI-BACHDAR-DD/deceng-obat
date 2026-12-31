import { readFileSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { dateAt } from "@/lib/care/days";
import { DEMO_MEMBERS, demoFamily } from "@/lib/care/demo";
import { cardOf, NOBODY } from "@/lib/card/card";
import { cardPdf } from "@/lib/card/pdf";

const now = dateAt("2026-12-31", 14);
const family = demoFamily(now);
beforeAll(() => {
  vi.stubGlobal("fetch", async (path: string) => new Response(new Uint8Array(readFileSync(new URL(`../public${path}`, import.meta.url)))));
});
async function pagesOf(blob: Blob, keep?: string): Promise<number> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (keep && process.env.KEEP_PDF) writeFileSync(`${process.env.KEEP_PDF}/${keep}.pdf`, bytes);
  const text = new TextDecoder("latin1").decode(bytes);
  expect(text.startsWith("%PDF-")).toBe(true);
  return (text.match(/\/Type \/Page\b(?!s)/g) ?? []).length;
}

describe("the card on paper", () => {
  it("gives everybody a page", async () => {
    expect(await pagesOf(await cardPdf(family.members.map((member) => cardOf(member, family.medications, family.logs, NOBODY, now))))).toBe(4);
  });
  it("goes on to more pages when the list is long, and survives long words and emoji", async () => {
    const hendra = family.members.find((row) => row.id === DEMO_MEMBERS.hendra)!;
    const [pill] = family.medications.filter((row) => row.member_id === hendra.id);
    const many = Array.from({ length: 18 }, (_, at) => ({ ...pill!, id: `10000000-0000-4000-8000-0000000000${String(at).padStart(2, "0")}`, brand_name: at % 3 === 0 ? `Warfarin ${at}` : `Obat dengan nama yang panjang sekali nomor ${at}`, generic_active_ingredient: at % 3 === 0 ? "Warfarin" : "Hidroklorotiazid + Losartan kalium" }));
    const card = cardOf({ ...hendra, name: "Bapak Hendra Kusumawardhana Wirjoatmodjo 👴", allergies: ["Penisilin", "Sulfa", "Aspirin", "Kontras yodium", "Lateks", "Sefalosporin"], conditions: ["Hipertensi", "Diabetes tipe 2", "Fibrilasi atrium", "Gagal ginjal kronis"] }, many, [], { name: "Andi, anak pertama", phone: "081234567890", note: "Memakai alat pacu jantung sejak 2019. Cuci darah setiap Senin dan Kamis." }, now);
    expect(await pagesOf(await cardPdf([card]), "long")).toBe(3);
  });
});
