import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

/** Google closed gemini-2.5-flash on 1 December 2026 and names this one as its successor. */
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

/** Null when the owner of the site has set no key. The app then reads labels with its own reader and checks with its own rules. */
export function model(): LanguageModel | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return apiKey ? createGoogleGenerativeAI({ apiKey })(MODEL) : null;
}
