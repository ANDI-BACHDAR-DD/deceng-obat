import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { checkInteractions } from "@/lib/ai/check-interactions";
import { limiter } from "@/lib/ai/limit";
import { imageType, LONGEST, scanLabel } from "@/lib/ai/scan-label";
import { parseLabel } from "@/lib/scan/parse";
import { SAMPLES } from "@/lib/scan/samples";

function model(text: string, seen: string[] = []) {
  return new MockLanguageModelV4({
    doGenerate: async (options) => {
      seen.push(JSON.stringify(options.prompt));
      return { content: [{ type: "text", text }], finishReason: { unified: "stop", raw: "stop" }, usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } }, warnings: [] };
    },
  });
}
const always = () => true;
const own = { host: "obat.test", "sec-fetch-site": "same-origin", origin: "https://obat.test" };
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
const photo = (body: Uint8Array, headers: Record<string, string> = {}) => new Request("https://obat.test/api/ai/scan-label", { method: "POST", headers: { ...own, "content-type": "image/jpeg", ...headers }, body: new Uint8Array(body) });
const reading = parseLabel(SAMPLES[0].text);

describe("reading a photo", () => {
  it("returns the fields, and the model gets the picture and the rule not to guess", async () => {
    const seen: string[] = [];
    const response = await scanLabel(photo(JPEG), model(JSON.stringify(reading), seen), always);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(reading);
    expect(seen[0]).toContain("image/jpeg");
    expect(seen[0]).toContain("Never complete a dose");
  });
  it.each([
    ["another site", JPEG, { "sec-fetch-site": "cross-site" }, 403],
    ["another origin", JPEG, { origin: "https://evil.test" }, 403],
    ["a broken origin", JPEG, { origin: "null" }, 403],
    ["a PDF that calls itself a photo", new TextEncoder().encode("%PDF-1.7 ........"), {}, 415],
    ["nothing", new Uint8Array(), {}, 415],
    ["a file that is too large", JPEG, { "content-length": String(LONGEST + 1) }, 413],
  ])("refuses %s before it costs anything", async (_, body, headers, status) => {
    const seen: string[] = [];
    expect((await scanLabel(photo(body, headers as Record<string, string>), model("{}", seen), always)).status).toBe(status);
    expect(seen).toEqual([]);
  });
  it("says so when it is switched off, asked too often, or broken", async () => {
    expect((await scanLabel(photo(JPEG), null, always)).status).toBe(503);
    expect((await scanLabel(photo(JPEG), model("{}"), () => false)).status).toBe(429);
    expect((await scanLabel(photo(JPEG), model("not json"), always)).status).toBe(502);
    expect((await scanLabel(photo(JPEG), model(JSON.stringify({ ...reading, medicines: [{ dose_amount: -1 }] })), always)).status).toBe(502);
  });
  it("knows pictures by their first bytes", () => {
    expect(imageType(JPEG)).toBe("image/jpeg");
    expect(imageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47]))).toBe("image/png");
    expect(imageType(new TextEncoder().encode("RIFF....WEBP"))).toBe("image/webp");
    expect(imageType(new TextEncoder().encode("GIF89a"))).toBeNull();
  });
});

describe("a second look at a combination", () => {
  const ask = (body: unknown, headers: Record<string, string> = {}) => new Request("https://obat.test/api/ai/check-interactions", { method: "POST", headers: { ...own, "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  const medicines = [{ name: "Zyloric", ingredient: "Allopurinol" }, { name: "Captopril", ingredient: "Captopril" }];
  const note = { a: "Zyloric", b: "Captopril", level: "MODERATE", effect: "Ruam lebih mudah muncul.", advice: "Tanyakan dokter." };
  it("keeps only pairs that were asked about", async () => {
    const response = await checkInteractions(ask({ medicines }), model(JSON.stringify({ notes: [note, { ...note, b: "Warfarin" }, { ...note, b: "Zyloric" }] })), always);
    expect(await response.json()).toEqual({ notes: [note] });
  });
  it("takes names of medicines and nothing about the person", async () => {
    expect((await checkInteractions(ask({ medicines, person: "Pak Hendra" }), model("{}"), always)).status).toBe(400);
    expect((await checkInteractions(ask({ medicines: medicines.slice(1) }), model("{}"), always)).status).toBe(400);
    expect((await checkInteractions(ask({ medicines }, { "content-type": "text/plain" }), model("{}"), always)).status).toBe(415);
    expect((await checkInteractions(ask({ medicines }, { "sec-fetch-site": "cross-site" }), model("{}"), always)).status).toBe(403);
    expect((await checkInteractions(ask({ medicines }), null, always)).status).toBe(503);
  });
});

it("counts each visitor for an hour, and all of them for a day", () => {
  const allow = limiter(2, 1000, 5, 10_000);
  expect([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 3)]).toEqual([true, true, false, true]);
  expect([allow("a", 1500), allow("c", 1600), allow("d", 1700), allow("d", 12_000)]).toEqual([true, true, false, true]);
});
