export type VoiceLike = Pick<SpeechSynthesisVoice, "lang" | "localService" | "name">;

/**
 * An Indonesian voice, or a Malay one, which reads Indonesian well enough to be understood. An English one doesn't, so then there is none.
 * Voices on the device come first: the others send the text to a server of the browser's maker.
 */
export function pickVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  const language = (voice: T) => voice.lang.replace("_", "-").toLowerCase().split("-")[0]!;
  // Old Android versions still say "in".
  const rank = (voice: T) => (["id", "in"].includes(language(voice)) ? 0 : language(voice) === "ms" ? 2 : 9) + (voice.localService ? 0 : 1);
  return voices.filter((voice) => rank(voice) < 9).toSorted((a, b) => rank(a) - rank(b))[0] ?? null;
}
