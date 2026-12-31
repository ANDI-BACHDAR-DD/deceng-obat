"use client";

import { create } from "zustand";
import { pickVoice } from "@/lib/voice/pick";
import { useCare } from "./care";

type VoiceState = {
  /** What is being read out, so that its button can turn into a stop button. */
  speaking: string | null;
  speak: (id: string, lines: readonly string[]) => Promise<void>;
  stop: () => void;
};

/** Chrome fills the list only after somebody has asked for it. */
function voices(): Promise<SpeechSynthesisVoice[]> {
  const speech = window.speechSynthesis;
  const now = speech.getVoices();
  if (now.length > 0) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      speech.removeEventListener("voiceschanged", done);
      resolve(speech.getVoices());
    };
    const timer = setTimeout(done, 1500);
    speech.addEventListener("voiceschanged", done);
  });
}

const VOICE_PROBLEMS = {
  NO_VOICE: "Perangkat ini belum punya suara bahasa Indonesia. Pasang dari pengaturan perangkat, bagian teks ke ucapan, lalu buka ulang browser.",
  NO_SPEECH: "Browser ini tidak bisa membacakan suara. Coba buka lewat Chrome, Edge, atau Safari.",
  FAILED: "Suaranya tidak keluar. Periksa volume perangkat, lalu coba lagi.",
} as const;
const complain = (problem: keyof typeof VOICE_PROBLEMS) => useCare.getState().say(VOICE_PROBLEMS[problem], "bad");

let turn = 0;
// Browsers forget an utterance that nothing points at, and then its end never comes.
let queue: SpeechSynthesisUtterance[] = [];

export const useVoice = create<VoiceState>((set, get) => ({
  speaking: null,
  async speak(id, lines) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return complain("NO_SPEECH");
    const own = (turn += 1);
    window.speechSynthesis.cancel();
    set({ speaking: id });
    const all = await voices();
    if (own !== turn) return;
    const voice = pickVoice(all);
    // An English voice would spell Indonesian out into nonsense. Some phones list no voices at all and still speak the asked language.
    if (!voice && all.length > 0) {
      set({ speaking: null });
      return complain("NO_VOICE");
    }
    // One utterance for each sentence: Chrome cuts long ones off after 15 seconds.
    queue = lines.filter(Boolean).map((line) => {
      const utterance = new SpeechSynthesisUtterance(line);
      utterance.lang = voice?.lang.replace("_", "-") ?? "id-ID";
      if (voice) utterance.voice = voice;
      utterance.rate = document.documentElement.dataset.lansia === "on" ? 0.82 : 0.92;
      return utterance;
    });
    const last = queue.at(-1);
    if (!last) return set({ speaking: null });
    for (const utterance of queue) {
      utterance.onerror = (event) => {
        if (own !== turn || event.error === "interrupted" || event.error === "canceled") return;
        get().stop();
        complain("FAILED");
      };
    }
    last.onend = () => {
      if (own === turn) set({ speaking: null });
    };
    for (const utterance of queue) window.speechSynthesis.speak(utterance);
    window.speechSynthesis.resume();
  },
  stop() {
    if (get().speaking === null) return;
    turn += 1;
    queue = [];
    window.speechSynthesis.cancel();
    set({ speaking: null });
  },
}));
