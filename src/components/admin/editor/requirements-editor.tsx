"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import type { AdmissionRequirement, ProgramLevel } from "@/lib/types";
import { saveRequirement } from "@/lib/admin/actions";
import { Segmented, Switch } from "@/components/ui/primitives";
import { toast } from "@/components/admin/toast";
import { BiInput, BiText, DateControl, ListEditor, asBi, type Bi } from "./controls";
import { countNeeds, pendingFor, useContentSource, type Lang, type Leaf } from "./content-lang";

const LEVELS: ProgramLevel[] = ["associate", "bachelor", "master", "phd"];

interface Doc { name: Bi; required: boolean; note: Bi }
interface Exam { name: string; min: string; extra?: Record<string, unknown> }
interface Deadline { term: Bi; date: string }
interface Draft { documents: Doc[]; exams: Exam[]; deadlines: Deadline[]; notes: Bi }

const empty = (): Draft => ({ documents: [], exams: [], deadlines: [], notes: { fa: "", en: "" } });

function toDraft(r: AdmissionRequirement | undefined): Draft {
  if (!r) return empty();
  return {
    documents: (r.documents ?? []).map((d) => ({ name: asBi(d.name), required: d.required !== false, note: asBi(d.note) })),
    exams: (r.exams ?? []).map(({ name, min, ...extra }) => ({ name: String(name ?? ""), min: String(min ?? ""), extra })),
    deadlines: (r.deadlines ?? []).map((d) => ({ term: asBi(d.term), date: String(d.date ?? "") })),
    notes: asBi(r.notes),
  };
}

const hasText = (b: Bi) => Boolean(b.fa.trim() || b.en.trim());

function toRow(universityId: string, level: ProgramLevel, d: Draft): Omit<AdmissionRequirement, "id"> {
  return {
    university_id: universityId,
    level,
    documents: d.documents.filter((x) => hasText(x.name)).map((x) => ({ name: x.name, required: x.required, ...(hasText(x.note) ? { note: x.note } : {}) })),
    exams: d.exams.filter((x) => x.name.trim()).map((x) => ({ ...(x.extra as object), name: x.name.trim(), ...(x.min.trim() ? { min: x.min.trim() } : {}) })),
    deadlines: d.deadlines.filter((x) => hasText(x.term) || x.date).map((x) => ({ term: x.term, date: x.date })),
    notes: hasText(d.notes) ? d.notes : null,
  };
}

/** Translatable slots of a draft, keyed like "documents.0.name". */
function draftLeaves(d: Draft): Leaf[] {
  return [
    ...d.documents.flatMap((x, i): Leaf[] => [{ key: `documents.${i}.name`, bi: x.name, kind: "text" }, { key: `documents.${i}.note`, bi: x.note, kind: "text" }]),
    ...d.deadlines.map((x, i): Leaf => ({ key: `deadlines.${i}.term`, bi: x.term, kind: "text" })),
    { key: "notes", bi: d.notes, kind: "text" },
  ];
}
/** Fill one slot in the requested language, only if it is still empty. */
function fillLeaf(d: Draft, key: string, lang: Lang, text: string): Draft {
  const fill = (b: Bi): Bi => (b[lang].trim() ? b : { ...b, [lang]: text });
  if (key === "notes") return { ...d, notes: fill(d.notes) };
  const [list, i, part] = key.split(".");
  const idx = Number(i);
  if (list === "documents") return { ...d, documents: d.documents.map((x, k) => (k === idx ? { ...x, [part]: fill(x[part as "name" | "note"]) } : x)) };
  return { ...d, deadlines: d.deadlines.map((x, k) => (k === idx ? { ...x, term: fill(x.term) } : x)) };
}

/** Admission documents of one university: pick a level, edit its lists, save that level. */
export function RequirementsEditor({ universityId, initial, readOnly }: { universityId: string; initial: AdmissionRequirement[]; readOnly: boolean }) {
  const t = useTranslations("admin.requirements");
  const tc = useTranslations("common");
  const te = useTranslations("admin.editor.err");
  const [level, setLevel] = React.useState<ProgramLevel>(initial[0]?.level ?? "bachelor");
  const [drafts, setDrafts] = React.useState<Record<ProgramLevel, Draft>>(() => Object.fromEntries(LEVELS.map((l) => [l, toDraft(initial.find((r) => r.level === l))])) as Record<ProgramLevel, Draft>);
  const [saved, setSaved] = React.useState<Record<ProgramLevel, string>>(() => Object.fromEntries(LEVELS.map((l) => [l, JSON.stringify(toDraft(initial.find((r) => r.level === l)))])) as Record<ProgramLevel, string>);
  const [saving, setSaving] = React.useState(false);
  const d = drafts[level];
  const dirty = JSON.stringify(d) !== saved[level];
  const patch = (p: Partial<Draft>) => setDrafts((all) => ({ ...all, [level]: { ...all[level], ...p } }));
  const has = (l: ProgramLevel) => initial.some((r) => r.level === l) || saved[l] !== JSON.stringify(empty());

  const leaves = draftLeaves(d);
  useContentSource("req", countNeeds(leaves), (to) => {
    const at = level; // results belong to the level that was on screen when translating started
    return pendingFor(leaves, to, (done, mine) => {
      if (readOnly) return;
      setDrafts((all) => ({ ...all, [at]: mine.reduce((dr, l) => { const tx = done.get(l.key); return tx ? fillLeaf(dr, l.key, to, tx) : dr; }, all[at]) }));
    });
  });

  const save = async () => {
    setSaving(true);
    const res = await saveRequirement(toRow(universityId, level, d));
    setSaving(false);
    if (res.ok) { setSaved((s) => ({ ...s, [level]: JSON.stringify(d) })); toast.success(t("saved")); }
    else toast.error(te.has(res.error as never) ? te(res.error as never) : te("db_error"));
  };

  return (
    <div className="adm-group space-y-5 p-4">
      <div>
        <p className="adm-callout mb-3">{t("intro")}</p>
        <div className="overflow-x-auto">
          <Segmented className="w-full [&_button]:flex-1 [&_button]:!px-2" ariaLabel={t("level")} value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: <span className="whitespace-nowrap">{tc(l)}{has(l) && <span aria-hidden className="ms-1.5 inline-block size-1.5 rounded-full bg-[var(--adm-green)] align-middle" />}</span> }))} />
        </div>
      </div>

      <section className="space-y-2">
        <h3 className="adm-headline">{t("documents")}</h3>
        <ListEditor
          items={d.documents}
          onChange={(documents) => patch({ documents })}
          disabled={readOnly}
          emptyText={t("noDocuments")}
          addLabel={t("addDocument")}
          newItem={() => ({ name: { fa: "", en: "" }, required: true, note: { fa: "", en: "" } })}
          renderItem={(x, set) => (
            <div className="space-y-2">
              <BiInput value={x.name} onChange={(name) => set({ ...x, name })} disabled={readOnly} placeholder={t("documentName")} />
              <BiInput value={x.note} onChange={(note) => set({ ...x, note })} disabled={readOnly} placeholder={t("documentNote")} />
              <label className="flex items-center gap-2 ps-1 text-sm"><Switch checked={x.required} onCheckedChange={(required) => set({ ...x, required })} disabled={readOnly} />{t("required")}</label>
            </div>
          )}
        />
      </section>

      <section className="space-y-2">
        <h3 className="adm-headline">{t("exams")}</h3>
        <ListEditor
          items={d.exams}
          onChange={(exams) => patch({ exams })}
          disabled={readOnly}
          addLabel={t("addExam")}
          newItem={() => ({ name: "", min: "" })}
          renderItem={(x, set) => (
            <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
              <input className="adm-input" aria-label={t("examName")} placeholder={t("examName")} value={x.name} disabled={readOnly} onChange={(e) => set({ ...x, name: e.target.value })} />
              <input className="adm-input" aria-label={t("examMin")} placeholder={t("examMin")} value={x.min} disabled={readOnly} onChange={(e) => set({ ...x, min: e.target.value })} />
            </div>
          )}
        />
      </section>

      <section className="space-y-2">
        <h3 className="adm-headline">{t("deadlines")}</h3>
        <ListEditor
          items={d.deadlines}
          onChange={(deadlines) => patch({ deadlines })}
          disabled={readOnly}
          addLabel={t("addDeadline")}
          newItem={() => ({ term: { fa: "", en: "" }, date: "" })}
          renderItem={(x, set) => (
            <div className="space-y-2">
              <BiInput value={x.term} onChange={(term) => set({ ...x, term })} disabled={readOnly} placeholder={t("deadlineName")} />
              <DateControl value={x.date || null} onChange={(date) => set({ ...x, date: date ?? "" })} />
            </div>
          )}
        />
      </section>

      <section className="space-y-2">
        <h3 className="adm-headline">{t("notes")}</h3>
        <BiText value={d.notes} onChange={(notes) => patch({ notes })} disabled={readOnly} />
      </section>

      <div className="flex justify-end">
        <button type="button" className="adm-btn adm-btn-primary" disabled={readOnly || !dirty || saving} onClick={save}>
          {saving && <Loader2 className="size-4 animate-spin" />}{t("save", { level: tc(level) })}
        </button>
      </div>
    </div>
  );
}
