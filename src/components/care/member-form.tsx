"use client";

import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BLOOD_TYPES, memberSchema, RELATIONS, type Member, type Relation } from "@/lib/care/types";
import { formatNumber, parseNumber, RELATION_NAMES } from "@/lib/care/words";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { useCare } from "@/stores/care";

export const splitList = (value: string): string[] => [...new Set(value.split(/[,\n]/).map((part) => part.trim()).filter(Boolean))];

export function problemsOf(issues: readonly { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const found: Record<string, string> = {};
  for (const issue of issues) found[String(issue.path[0])] ??= issue.message;
  return found;
}

/** A message goes as soon as its field is touched. The others stay, because they are still true. */
export function without(problems: Record<string, string>, names: readonly (string | undefined)[]): Record<string, string> {
  return names.some((name) => name && name in problems) ? Object.fromEntries(Object.entries(problems).filter(([name]) => !names.includes(name))) : problems;
}

const PATHS: Record<string, string> = { name: "name", birth: "birth_year", weight: "weight_kg", allergies: "allergies", conditions: "conditions" };

export function MemberForm({ member, relation = "SELF", onDone }: { member?: Member; relation?: Relation; onDone: () => void }) {
  const save = useCare((state) => state.saveMember);
  const remove = useCare((state) => state.removeMember);
  const [form, setForm] = useState({
    relation: member?.relation ?? relation,
    name: member?.name ?? "",
    birth: member?.birth_year ? String(member.birth_year) : "",
    weight: member?.weight_kg ? formatNumber(member.weight_kg) : "",
    blood: member?.blood_type ?? "",
    allergies: member?.allergies.join(", ") ?? "",
    conditions: member?.conditions.join(", ") ?? "",
  });
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [sure, setSure] = useState(false);
  const change = (part: Partial<typeof form>) => {
    setForm((old) => ({ ...old, ...part }));
    setProblems((old) => without(old, Object.keys(part).map((key) => PATHS[key])));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const stamp = new Date().toISOString();
    const result = memberSchema.safeParse({
      id: member?.id ?? crypto.randomUUID(), relation: form.relation, name: form.name, birth_year: parseNumber(form.birth), weight_kg: parseNumber(form.weight),
      blood_type: form.blood === "" ? null : form.blood, allergies: splitList(form.allergies), conditions: splitList(form.conditions), created_at: member?.created_at ?? stamp, updated_at: stamp,
    });
    if (!result.success) return setProblems(problemsOf(result.error.issues));
    if (await save(result.data)) onDone();
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <Select label="Hubungan dengan Anda" value={form.relation} onChange={(event) => change({ relation: event.target.value as Relation })} options={RELATIONS.map((value) => ({ value, label: RELATION_NAMES[value] }))} />
      <Field label="Nama panggilan" value={form.name} problem={problems.name} autoComplete="off" maxLength={60} onChange={(event) => change({ name: event.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tahun lahir" inputMode="numeric" placeholder="1958" value={form.birth} problem={problems.birth_year} onChange={(event) => change({ birth: event.target.value })} />
        <Field label="Berat (kg)" inputMode="decimal" placeholder="60" value={form.weight} problem={problems.weight_kg} onChange={(event) => change({ weight: event.target.value })} />
      </div>
      <Select label="Golongan darah" value={form.blood} onChange={(event) => change({ blood: event.target.value })} options={[{ value: "", label: "Belum tahu" }, ...BLOOD_TYPES.map((value) => ({ value, label: value }))]} />
      <Field label="Alergi obat" value={form.allergies} problem={problems.allergies} placeholder="Penisilin, sulfa" hint="Pisahkan dengan koma. Kosongkan kalau tidak ada." onChange={(event) => change({ allergies: event.target.value })} />
      <Field label="Penyakit yang sedang dirawat" value={form.conditions} problem={problems.conditions} placeholder="Hipertensi, diabetes" onChange={(event) => change({ conditions: event.target.value })} />
      <Button type="submit" variant="primary" size="lg" className="w-full">{member ? "Simpan perubahan" : "Simpan anggota"}</Button>
      {member ? (
        sure ? (
          <div role="group" aria-label={`Hapus ${member.name}`} className="space-y-3 rounded-2xl border border-coral/50 p-4">
            <p className="text-body">Hapus {member.name} beserta semua obat dan riwayatnya? Ini tidak bisa dibatalkan.</p>
            <div className="flex flex-wrap gap-2"><Button variant="danger" onClick={() => void remove(member.id).then(onDone)}>Hapus {member.name}</Button><Button onClick={() => setSure(false)}>Tidak jadi</Button></div>
          </div>
        ) : <Button variant="ghost" className="w-full" onClick={() => setSure(true)}><Trash2 />Hapus anggota ini</Button>
      ) : null}
    </form>
  );
}
