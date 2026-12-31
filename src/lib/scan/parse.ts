import { isAntibiotic } from "@/lib/care/stock";
import type { DosageForm, MealTiming, Slot, Unit } from "@/lib/care/types";
import { formatAmount, MEAL_NAMES } from "@/lib/care/words";
import { BRANDS, substanceName, substancesIn } from "@/lib/drugs/substances";
import type { LabelMedicine, LabelReading } from "./shape";

/**
 * Reads the text of an Indonesian pharmacy label without a network: "3 x sehari 1 kapsul sesudah makan" as well as the Latin of a
 * prescription, "S 3 dd 1 tab pc prn". It takes what is written and leaves the rest empty.
 */

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
export function roman(text: string): number | null {
  if (!/^[IVXLC]+$/.test(text)) return null;
  let sum = 0;
  for (let at = 0; at < text.length; at += 1) {
    const value = ROMAN[text[at]!]!;
    sum += value < (ROMAN[text[at + 1] ?? ""] ?? 0) ? -value : value;
  }
  return sum;
}

const COUNT_WORDS: Record<string, number> = { satu: 1, dua: 2, tiga: 3, empat: 4, setengah: 0.5 };
/** "1½", "1 1/2", "0,5", "setengah". */
function amountOf(text: string | undefined): number | null {
  if (!text) return null;
  const plain = text.trim().toLowerCase();
  if (plain in COUNT_WORDS) return COUNT_WORDS[plain]!;
  const mixed = /^(\d+)?\s*(½|¼|¾|1\/2|1\/4|3\/4)$/.exec(plain);
  if (mixed) return Number(mixed[1] ?? 0) + { "½": 0.5, "1/2": 0.5, "¼": 0.25, "1/4": 0.25, "¾": 0.75, "3/4": 0.75 }[mixed[2] as "½"]!;
  const number = Number(plain.replace(",", "."));
  return Number.isFinite(number) && number > 0 ? number : null;
}

const AMOUNT = "(\\d+\\s*[½¼¾]|\\d+\\s+[13]\\/[24]|[13]\\/[24]|[½¼¾]|\\d+(?:[.,]\\d+)?|satu|dua|setengah)";
/** Every way a label names a unit, with the millilitres in it for spoons. "cth" is a teaspoon of 5 ml, "C" a tablespoon of 15. */
const UNIT_WORDS: readonly [RegExp, Unit, number][] = [
  [/^(?:tab(?:let|l)?|kaplet|kapl|pil)\b/i, "tablet", 1],
  [/^(?:kapsul|kaps|caps(?:ule)?|cap)\b/i, "kapsul", 1],
  [/^(?:sendok\s*(?:takar|teh|obat)|sdk\.?\s*takar|sdt|cth|takar)\b/i, "ml", 5],
  [/^(?:sendok\s*makan|sdm)\b/i, "ml", 15],
  [/^c\b/, "ml", 15],
  [/^ml\b/i, "ml", 1],
  [/^(?:tetes|gtt|drops?)\b/i, "tetes", 1],
  [/^(?:semprot|puff|hirup|hisap)\b/i, "semprot", 1],
];
function unitAt(text: string): { unit: Unit; factor: number } | null {
  for (const [pattern, unit, factor] of UNIT_WORDS) if (pattern.test(text)) return { unit, factor };
  return null;
}

const NOT_A_NAME = /^(?:apotek|apotik|puskesmas|rs|rsud|klinik|instalasi|jl|jalan|telp|tgl|tanggal|nama|umur|dokter|dr|no|nomor|untuk|pro|ed|exp|kocok|simpan|semoga|aturan|obat luar|obat dalam|etiket|resep)\b|^r\s*\//i;

function slotsIn(text: string): Slot[] {
  const pattern = /\b([01])\s*-\s*([01])\s*-\s*([01])(?:\s*-\s*([01]))?\b/.exec(text);
  if (pattern) return (["MORNING", "NOON", "EVENING", "BEDTIME"] as const).filter((_, at) => pattern[at + 1] === "1");
  const slots: Slot[] = [];
  if (/\bpagi\b/i.test(text)) slots.push("MORNING");
  if (/\bsiang\b/i.test(text)) slots.push("NOON");
  if (/\b(?:malam|sore)\b/i.test(text) && !/malam sebelum tidur|sebelum tidur malam/i.test(text)) slots.push("EVENING");
  if (/\b(?:sebelum tidur|a\.?n\.?|h\.?s\.?|ante noctem)(?![\p{L}])/iu.test(text)) slots.push("BEDTIME");
  return slots;
}

function mealIn(text: string): MealTiming | null {
  if (/\b(?:p\.?\s?r\.?\s?n\.?|b\.?p\.?)(?![\p{L}])|\b(?:bila|jika|kalau|saat|selama)\s+(?:perlu|demam|panas|nyeri|sakit|pusing|mual|batuk|sesak|gatal)/iu.test(text)) return "PRN_AS_NEEDED";
  if (/\ba\.?\s?c\.?(?![\p{L}])|\bsebelum\s+(?:makan|sarapan)|perut kosong/iu.test(text)) return "BEFORE_MEAL";
  if (/\bd\.?\s?c\.?(?![\p{L}])|\b(?:bersama|saat|sewaktu|dengan)\s+(?:makan|suapan)/iu.test(text)) return "WITH_MEAL";
  if (/\bp\.?\s?c\.?(?![\p{L}])|\b(?:sesudah|setelah|habis)\s+makan/iu.test(text)) return "AFTER_MEAL";
  return null;
}

function howOften(text: string): { times: number | null; amount: number | null; unit: { unit: Unit; factor: number } | null } {
  const latin = /\bs\.?\s*(s|b|t|q)\.?\s*d\.?\s*d\.?/i.exec(text);
  const found = new RegExp(`\\b(\\d{1,2})\\s*(?:x|×|dd|d\\.d\\.?|kali)\\s*(?:sehari|/\\s*hari|per\\s*hari|dd|sehr)?\\s*(?:@|:|,)?\\s*${AMOUNT}?\\s*`, "iu").exec(text);
  const latinTimes = latin ? { s: 1, b: 2, t: 3, q: 4 }[latin[1]!.toLowerCase() as "s"]! : null;
  let amount = amountOf(found?.[2]);
  const rest = found ? text.slice(found.index + found[0].length) : "";
  let unit = found ? unitAt(rest) : null;
  // "3 dd cth ½": the spoon comes before its number.
  if (unit && amount === null) amount = amountOf(new RegExp(`^\\p{L}+\\.?\\s*${AMOUNT}`, "iu").exec(rest)?.[1]);
  if (!unit || amount === null) {
    // "Sekali minum 1 tablet", or the amount before the frequency: "1 kapsul, 3 kali sehari".
    for (const match of text.matchAll(new RegExp(`(?<![\\d.,/x×])${AMOUNT}\\s*`, "giu"))) {
      const next = unitAt(text.slice(match.index + match[0].length));
      // "Tab No. 10" and "60 ml" in the head of a label are quantities and not doses.
      if (!next || (next.unit === "ml" && next.factor === 1 && (amountOf(match[1]) ?? 0) > 20)) continue;
      amount = amountOf(match[1]);
      unit = next;
      break;
    }
  }
  // "7,5 ml" behind a spoon says it exactly.
  const exact = /\(?\s*(\d+(?:[.,]\d+)?)\s*ml\s*\)?/iu.exec(found ? text.slice(found.index) : "");
  if (unit?.unit === "ml" && unit.factor > 1 && exact) return { times: found ? Number(found[1]) : latinTimes, amount: amountOf(exact[1]), unit: { unit: "ml", factor: 1 } };
  return { times: found ? Number(found[1]) : latinTimes, amount, unit };
}

function readOne(text: string): LabelMedicine | null {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const nameLine = lines.find((line) => substancesIn(line).length > 0) ?? lines.find((line) => /[a-z]{4}/i.test(line) && /\d\s*(?:mg|mcg|iu|ml)\b/i.test(line) && !NOT_A_NAME.test(line)) ?? null;
  const { times, amount, unit } = howOften(lines.filter((line) => line !== nameLine).join(" \n ") || text);
  if (!nameLine && times === null) return null;

  const substances = substancesIn(text);
  const strength = /(\d+(?:[.,]\d+)?)\s*(mg|mcg|g|iu)(?:\s*\/\s*(\d+(?:[.,]\d+)?)?\s*ml)?/i.exec(nameLine ?? text);
  const perVolume = strength ? /\/\s*\d*[.,]?\d*\s*ml/i.test(strength[0]) : false;
  const name = nameLine?.replace(/\(.*?\)/g, " ").replace(/\b(?:tab(?:let)?|kaps?(?:ul)?|caps?|sir[ou]p|syr(?:up)?|susp(?:ensi)?|drops?|forte|kaplet|btl|fls?|no)\b\.?.*$/i, "").replace(/\d+(?:[.,]\d+)?\s*(?:mg|mcg|g|iu)\b.*$/i, "").replace(/[^\p{L}\p{N}\s+-]/gu, " ").replace(/\s+/g, " ").trim().replace(/\s+\d+$/, "") || null;
  const isBrand = name !== null && BRANDS.some((brand) => name.toLowerCase().startsWith(brand.name.toLowerCase()));

  const form: DosageForm | null = /\b(?:drops?|tetes|gtt)\b/i.test(text) ? "DROPS" : /\b(?:sir[ou]p|syr(?:up)?|susp(?:ensi)?|sendok|sdt|cth)\b/i.test(text) ? "SYRUP" : /\b(?:inhaler|puff|semprot)\b/i.test(text) ? "INHALER" : /\b(?:kapsul|kaps|caps?(?:ule)?)\b/i.test(text) ? "CAPSULE" : /\b(?:tab(?:let)?|kaplet|pil)\b/i.test(text) ? "TABLET" : null;
  // The number behind "No." is a quantity in the line of the medicine. In a line of its own it may be the number of the prescription,
  // unless it is Roman, which is how pharmacies write quantities.
  const counted = /\b(?:no|nomor|jumlah|jml|isi|qty)\b\.?\s*:?\s*([ivxlc]+|\d+)\b/i.exec(nameLine ?? "") ?? /\b(?:jumlah|jml|isi|qty)\b\.?\s*:?\s*([ivxlc]+|\d+)\b/i.exec(text) ?? /\bNo\.?\s*:?\s*([IVXLC]+)\b/.exec(text);
  const bottle = form === "SYRUP" || form === "DROPS" ? /(?<![/\d.,]\s*)\b(\d{2,3})\s*ml\b/i.exec((nameLine ?? "").replace(/\d+(?:[.,]\d+)?\s*mg\s*\/\s*\d*\s*ml/gi, " ") + "\n" + lines.filter((line) => /\b(?:isi|botol|btl|fls?)\b/i.test(line)).join("\n")) : null;
  const quantity = bottle ? Number(bottle[1]) : counted && form !== "SYRUP" && form !== "DROPS" ? (roman(counted[1]!.toUpperCase()) ?? Number(counted[1])) : null;

  const meal = mealIn(text);
  const gap = /\b(?:tiap|setiap|per)\s*(\d{1,2})\s*(?:-\s*\d{1,2}\s*)?jam\b|\bjeda\s*(\d{1,2})\s*jam\b/i.exec(text);
  const dose = amount !== null && unit ? amount * unit.factor : amount;
  const doseUnit = unit?.unit ?? null;
  const antibiotic = /\bhabiskan\b|\bdihabiskan\b|\bantibioti[kc]a?\b/i.test(text) || isAntibiotic(text);
  const said = [
    dose !== null && doseUnit ? `Minum ${formatAmount(dose, doseUnit)}` : "Minum sesuai etiket",
    times ? `, ${meal === "PRN_AS_NEEDED" ? "paling banyak " : ""}${times} kali sehari` : "",
    meal === "PRN_AS_NEEDED" ? " bila perlu" : meal && meal !== "ANYTIME" ? ` ${MEAL_NAMES[meal].toLowerCase()}` : "",
  ].join("");
  return {
    brand_name: name,
    generic_active_ingredient: substances.length > 0 ? substances.map(substanceName).join(" + ") : isBrand ? null : name,
    strength_label: strength ? strength[0].replace(/\s+/g, " ").replace(/\s*\/\s*/, "/") : null,
    strength_mg: strength && !perVolume && strength[2]!.toLowerCase() === "mg" ? Number(strength[1]!.replace(",", ".")) : null,
    dosage_form: form,
    colour: null,
    second_colour: null,
    dose_amount: dose,
    dose_unit: doseUnit,
    frequency_per_day: times !== null && times >= 1 && times <= 12 ? times : null,
    slots: slotsIn(text),
    meal_timing: meal,
    min_gap_hours: gap ? Number(gap[1] ?? gap[2]) : null,
    is_antibiotic: antibiotic,
    total_quantity: quantity && Number.isFinite(quantity) ? quantity : null,
    plain_indonesian_instructions: `${said}.${antibiotic ? " Habiskan sampai butir terakhir." : ""}${/\bkocok\b/i.test(text) ? " Kocok dulu botolnya." : ""}`,
    food_warnings: [],
  };
}

/** Several labels in one text are separated by an empty line. */
export function parseLabel(text: string): LabelReading {
  const medicines = text.replace(/\r/g, "").split(/\n\s*\n|\n-{3,}\n/).map(readOne).filter((label) => label !== null).slice(0, 4);
  return { is_medicine_label: medicines.length > 0, medicines };
}
