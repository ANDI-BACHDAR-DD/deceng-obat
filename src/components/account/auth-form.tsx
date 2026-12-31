"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { cloud, googleEnabled, RESET_KEY } from "@/lib/supabase";
import { useSync } from "@/stores/sync";

type Mode = "sign-in" | "sign-up" | "reset";
const ACTION: Record<Mode, string> = { "sign-in": "Masuk", "sign-up": "Buat akun", reset: "Kirim tautan" };

/** Says what to do next. The raw messages of the account server are written for developers. */
export function explain(message: string): string {
  const text = message.toLowerCase();
  if (text.includes("invalid login")) return "Email dan kata sandinya tidak cocok. Periksa keduanya, atau atur ulang kata sandi.";
  if (text.includes("not confirmed")) return "Konfirmasi dulu emailnya. Tautannya ada di pesan yang kami kirim.";
  if (text.includes("already registered")) return "Email ini sudah punya akun. Pilih Masuk.";
  if (text.includes("rate limit") || text.includes("security purposes")) return "Terlalu sering dicoba. Tunggu satu menit, lalu coba lagi.";
  if (text.includes("password")) return "Pilih kata sandi yang lebih panjang: paling sedikit 8 huruf, dengan angka.";
  if (text.includes("fetch") || text.includes("network")) return "Server akun tidak bisa dihubungi. Jadwal di perangkat ini tetap jalan.";
  return "Belum berhasil. Coba lagi sebentar lagi.";
}
const messageOf = (problem: unknown) => (problem instanceof Error ? problem.message : "");

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [google, setGoogle] = useState(false);
  const refresh = useSync((state) => state.refresh);
  useEffect(() => {
    let here = true;
    void googleEnabled().then((enabled) => here && setGoogle(enabled));
    return () => {
      here = false;
    };
  }, []);
  function change(next: Mode) {
    setMode(next);
    setError(null);
    setSent(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setError(null);
    try {
      const { auth } = await cloud();
      const callback = `${location.origin}/auth/callback`;
      if (mode === "sign-in") {
        const { error: problem } = await auth.signInWithPassword({ email, password });
        if (problem) throw problem;
        await refresh();
      } else if (mode === "sign-up") {
        const { data, error: problem } = await auth.signUp({ email, password, options: { emailRedirectTo: callback } });
        if (problem) throw problem;
        if (data.session) await refresh();
        else setSent(`Buka tautan yang kami kirim ke ${email}. Setelah itu, masuk di sini.`);
      } else {
        const { error: problem } = await auth.resetPasswordForEmail(email, { redirectTo: callback });
        if (problem) throw problem;
        // Remembered here and not in the address, which has to be exactly the one that the account server allows.
        try {
          localStorage.setItem(RESET_KEY, String(Date.now()));
        } catch {
          // Without storage, the link signs in and the password can be changed later.
        }
        setSent(`Kalau ${email} punya akun, tautannya sedang dikirim. Buka di perangkat ini.`);
      }
    } catch (problem) {
      setError(explain(messageOf(problem)));
    } finally {
      setBusy(false);
    }
  }
  async function withGoogle() {
    setError(null);
    try {
      const { error: problem } = await (await cloud()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } });
      if (problem) throw problem;
    } catch (problem) {
      setError(explain(messageOf(problem)));
    }
  }

  if (sent) return <div role="status" className="space-y-3"><h2 className="text-xl font-semibold tracking-[-0.02em]">Periksa email Anda</h2><p className="text-body text-muted">{sent}</p><Button onClick={() => change("sign-in")}>Kembali ke halaman masuk</Button></div>;
  return (
    <div className="space-y-5">
      {mode === "reset" ? <h2 className="text-xl font-semibold tracking-[-0.02em]">Atur ulang kata sandi</h2> : <Segmented label="Akun Deceng" value={mode} onChange={change} options={[{ value: "sign-in", label: "Masuk" }, { value: "sign-up", label: "Buat akun" }]} />}
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        {mode !== "reset" ? <Field label="Kata sandi" name="password" type="password" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} minLength={mode === "sign-up" ? 8 : undefined} hint={mode === "sign-up" ? "Paling sedikit 8 huruf." : undefined} required /> : null}
        {error ? <p role="alert" className="text-note font-medium text-coral-ink">{error}</p> : null}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? "Sebentar" : ACTION[mode]}</Button>
      </form>
      {google && mode !== "reset" ? <Button size="lg" className="w-full" onClick={() => void withGoogle()}>Lanjutkan dengan Google</Button> : null}
      <button type="button" onClick={() => change(mode === "reset" ? "sign-in" : "reset")} className="rounded text-note text-muted underline underline-offset-4 hover:text-ink">{mode === "reset" ? "Kembali ke halaman masuk" : "Lupa kata sandi?"}</button>
    </div>
  );
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    setBusy(true);
    try {
      const { error } = await (await cloud()).auth.updateUser({ password });
      if (error) setMessage(explain(error.message));
      else onDone();
    } catch {
      setMessage(explain("network"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <h2 className="text-xl font-semibold tracking-[-0.02em]">Pilih kata sandi baru</h2>
      <Field label="Kata sandi baru" name="password" type="password" autoComplete="new-password" minLength={8} hint="Paling sedikit 8 huruf." required />
      {message ? <p role="alert" className="text-note font-medium text-coral-ink">{message}</p> : null}
      <Button type="submit" variant="primary" size="lg" disabled={busy}>Simpan kata sandi</Button>
    </form>
  );
}
