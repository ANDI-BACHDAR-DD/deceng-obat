import { describe, expect, it } from "vitest";
import { careDate, dateAt } from "@/lib/care/days";
import { DEMO_MEMBERS, demoFamily } from "@/lib/care/demo";
import { asNeededOf, dosesOf } from "@/lib/care/schedule";
import { alarmsAt } from "@/lib/remind/due";
import { reminder, showNumber, waLink, waNumber } from "@/lib/remind/message";
import { pickVoice } from "@/lib/voice/pick";
import { amountInWords, daySpeech, doseSpeech, inWords, medicineSpeech, neededSpeech, spoken } from "@/lib/voice/text";

const now = dateAt("2026-12-31", 14);
const family = demoFamily(now);
function day(id: string, at = now, logs = family.logs) {
  const member = family.members.find((row) => row.id === id)!;
  return { member, now: at, doses: dosesOf(family.medications.filter((row) => row.member_id === id), logs.filter((log) => log.member_id === id), careDate(at), at) };
}

describe("a reminder for WhatsApp", () => {
  it("is polite, lists what is open and says how to take it", () => {
    expect(reminder({ ...day(DEMO_MEMBERS.hendra, now, []) })).toBe(
      [
        "Selamat siang, Pak Hendra. Mengingatkan obat hari ini yang belum diminum:",
        "*Pagi, pukul 07:00*\n- Amlodipine 5 mg, 1 tablet (terlewat sejak 07:00, jangan minum dobel)\n- Metformin 500 mg, 1 tablet, bersama makanan (terlewat sejak 07:00, jangan minum dobel)",
        "*Malam, pukul 19:00*\n- Metformin 500 mg, 1 tablet, bersama makanan",
        "Kalau sudah diminum, tolong balas pesan ini. Terima kasih.",
      ].join("\n\n"),
    );
  });
  it("speaks to whoever cares for a child, and mentions antibiotics", () => {
    expect(reminder(day(DEMO_MEMBERS.raka))).toMatch(/^Selamat siang\. Minta tolong ingatkan Raka, .*\n\n\*Siang, pukul 13:00\*\n- Paracetamol Sirup 120 mg\/5 ml, 7,5 ml, sesudah makan\n/);
    expect(reminder(day(DEMO_MEMBERS.andi))).toContain("antibiotik, harus habis");
  });
  it("can be about one part of the day, and is empty when all is done", () => {
    const raka = day(DEMO_MEMBERS.raka);
    const noon = reminder({ ...raka, slot: "NOON" })!;
    expect(noon).toContain("obat siang ini");
    expect(noon).not.toContain("Malam");
    expect(reminder({ ...raka, doses: raka.doses.filter((dose) => dose.log) })).toBeNull();
  });
  it("doesn't let a name change the layout", () => {
    const raka = day(DEMO_MEMBERS.raka);
    expect(reminder({ ...raka, member: { ...raka.member, name: "*Raka*\n_x_" } })).toContain("ingatkan Raka x,");
  });
  it.each([
    ["0812-3456-7890", "6281234567890"], ["+62 812 3456 7890", "6281234567890"], ["62812 3456 7890", "6281234567890"], ["812 3456 7890", "6281234567890"], ["+62 0812 3456 7890", "6281234567890"],
    ["+65 9123 4567", "6591234567"], ["0065 9123 4567", "6591234567"], ["0812", null], ["021 555 1234", null], ["ayah", null], ["", null],
  ])("reads the number %j", (typed, number) => expect(waNumber(typed)).toBe(number));
  it("makes a link that carries every sign", () => {
    expect(waLink("7,5 ml & *Pagi*\n100%", "6281234567890")).toBe("https://wa.me/6281234567890?text=7%2C5%20ml%20%26%20*Pagi*%0A100%25");
    expect(waLink("a", null)).toBe("https://wa.me/?text=a");
    expect(waNumber(showNumber("6281234567890"))).toBe("6281234567890");
  });
});

describe("notifications", () => {
  it("come once for each person and part of the day, and not hours late", () => {
    const quiet = { ...family, logs: [] };
    const at = (hour: number, minute = 0) => alarmsAt(quiet, dateAt("2026-12-31", hour, minute), new Set());
    expect(at(6, 59)).toEqual([]);
    expect(at(7).map((alarm) => alarm.title)).toEqual(["Obat pagi Andi", "Obat pagi Pak Hendra", "Obat pagi Bu Sari", "Obat pagi Raka"]);
    expect(at(7)[1]!.body).toBe("Amlodipine, 1 tablet\nMetformin, 1 tablet");
    expect(at(8, 31)).toEqual([]);
    expect(alarmsAt(quiet, dateAt("2026-12-31", 7, 5), new Set(at(7).map((alarm) => alarm.key)))).toEqual([]);
  });
  it("are silent about what was taken", () => expect(alarmsAt(family, dateAt("2026-12-31", 7, 30), new Set()).map((alarm) => alarm.title)).not.toContain("Obat pagi Raka"));
});

describe("for the ear", () => {
  it.each([[0, "nol"], [7, "tujuh"], [10, "sepuluh"], [11, "sebelas"], [15, "lima belas"], [20, "dua puluh"], [100, "seratus"], [120, "seratus dua puluh"], [500, "lima ratus"], [1000, "seribu"], [2500, "dua ribu lima ratus"], [0.5, "setengah"], [7.5, "tujuh setengah"], [0.8, "nol koma delapan"], [2.25, "dua koma dua lima"]])("%s", (value, words) => expect(inWords(value)).toBe(words));
  it("says spoons and units", () => {
    expect(amountInWords(7.5, "ml")).toBe("tujuh setengah mililiter, atau satu setengah sendok takar");
    expect(amountInWords(0.8, "ml")).toBe("nol koma delapan mililiter");
    expect(amountInWords(1, "kapsul")).toBe("satu kapsul");
  });
  it("rewrites what a label says", () => {
    expect(spoken("Minum 1½ sendok takar (7,5 ml), 3x sehari. 120 mg/5 ml")).toBe("Minum satu setengah sendok takar (tujuh setengah mililiter), tiga kali sehari. seratus dua puluh miligram per lima mililiter");
    expect(spoken("Mulai 07:30, 1.000 IU *penting*")).toBe("Mulai tujuh lewat tiga puluh menit, seribu unit penting");
  });
  it("leaves no digit and no short form for the voice to stumble over", () => {
    for (const { medications, logs } of [family]) for (const row of medications) for (const line of [...medicineSpeech(row).slice(1), spoken(row.plain_indonesian_instructions), ...neededSpeech(row, asNeededOf(row, logs, now)).slice(1)]) expect(line).not.toMatch(/\d|\bmg\b|\bml\b|½/);
  });
  it("reads a day in its order, and warns about a late dose", () => {
    const { member, doses } = day(DEMO_MEMBERS.hendra, now, []);
    expect(daySpeech(member.name, doses)).toEqual([
      "Obat Pak Hendra hari ini. Masih ada tiga yang belum diminum.",
      "Pagi, pukul tujuh.", "Amlodipine, satu tablet. Ini terlewat, jangan minum dua dosis sekaligus.", "Metformin, satu tablet, bersama makanan. Ini terlewat, jangan minum dua dosis sekaligus.",
      "Malam, pukul sembilan belas.", "Metformin, satu tablet, bersama makanan.",
    ]);
    expect(daySpeech("Raka", [])).toEqual(["Hari ini tidak ada obat terjadwal untuk Raka."]);
    expect(doseSpeech(day(DEMO_MEMBERS.andi).doses[0]!)).toEqual(["Amoxicillin.", expect.stringMatching(/^Sudah diminum pukul tujuh lewat/)]);
  });
  it("picks an Indonesian voice on the device, then any Indonesian one, then a Malay one, and never an English one", () => {
    const voice = (lang: string, localService = true) => ({ lang, localService, name: `${lang}${localService}` });
    expect(pickVoice([voice("en-US"), voice("id-ID", false), voice("ms-MY"), voice("id_ID")])?.name).toBe("id_IDtrue");
    expect(pickVoice([voice("en-US"), voice("ms-MY"), voice("id-ID", false)])?.name).toBe("id-IDfalse");
    expect(pickVoice([voice("en-US"), voice("ms-MY")])?.lang).toBe("ms-MY");
    expect(pickVoice([voice("in-ID")])?.lang).toBe("in-ID");
    expect(pickVoice([voice("en-US")])).toBeNull();
  });
});
