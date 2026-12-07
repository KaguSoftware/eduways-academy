"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Link2, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { hasSupabase } from "@/lib/supabase/env";
import { cn, slugify } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Image field: preview, drop zone / click to pick, paste-a-link as the secondary option.
 * Uploads straight from the browser (signed-in staff session) into the public `media` bucket.
 */
export function ImageField({ id, value, onChange, folder, disabled, invalid, wide }: { id: string; value: unknown; onChange: (v: string | null) => void; folder: string; disabled?: boolean; invalid?: boolean; wide?: boolean }) {
  const t = useTranslations("admin.upload");
  const url = typeof value === "string" && value ? value : null;
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const [link, setLink] = React.useState(false);
  const [brokenUrl, setBrokenUrl] = React.useState<string | null>(null);
  const broken = url !== null && brokenUrl === url;
  const canUpload = hasSupabase && !disabled;

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    if (!file.type.startsWith("image/")) return setErr(t("notImage"));
    if (file.size > MAX_BYTES) return setErr(t("tooBig"));
    setBusy(true);
    try {
      const dot = file.name.lastIndexOf(".");
      const base = slugify(dot > 0 ? file.name.slice(0, dot) : file.name) || "image";
      const ext = (dot > 0 ? file.name.slice(dot + 1) : file.type.split("/")[1] || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const path = `${folder}/${Date.now()}-${base}.${ext}`;
      const sb = createClient();
      const { error } = await sb.storage.from("media").upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
      if (error) throw error;
      onChange(sb.storage.from("media").getPublicUrl(path).data.publicUrl);
    } catch {
      setErr(t("failed"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <input ref={input} id={id} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => upload(e.target.files?.[0])} disabled={!canUpload} />
      {url && !broken ? (
        <div className={cn("rounded-xl bg-[#f7f9fc] p-2 shadow-[inset_0_0_0_0.5px_var(--adm-sep)]", wide ? "space-y-2" : "flex items-center gap-3")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className={cn("rounded-lg bg-white", wide ? "aspect-[16/7] w-full object-cover" : "size-20 shrink-0 object-contain p-1.5")} onError={() => setBrokenUrl(url)} />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            <button type="button" className="adm-btn adm-btn-gray" disabled={!canUpload || busy} onClick={() => input.current?.click()}>{busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}{busy ? t("uploading") : t("replace")}</button>
            <button type="button" className="adm-btn adm-btn-danger-plain" disabled={disabled || busy} onClick={() => onChange(null)}><Trash2 className="size-4" />{t("remove")}</button>
          </div>
        </div>
      ) : (
        <div
          className={cn("adm-drop flex flex-col items-center gap-2 px-4 py-6 text-center", wide ? "min-h-36 justify-center" : "min-h-28 justify-center")}
          data-over={over}
          onDragOver={(e) => { if (canUpload) { e.preventDefault(); setOver(true); } }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (canUpload) upload(e.dataTransfer.files?.[0]); }}
        >
          {busy ? <Loader2 className="size-6 animate-spin text-[var(--adm-tint)]" /> : <ImagePlus className="size-6 text-[var(--adm-label-3)]" />}
          <p className="adm-callout">{busy ? t("uploading") : canUpload ? t("drop") : t("noDb")}</p>
          <button type="button" className={cn("adm-btn adm-btn-gray")} disabled={!canUpload || busy} onClick={() => input.current?.click()} aria-invalid={invalid || undefined}>{t("pick")}</button>
          {broken && url && <p className="adm-caption">{t("broken")}</p>}
        </div>
      )}
      {err && <p role="alert" className="adm-field-error">{err}</p>}
      {link ? (
        <input dir="ltr" className="adm-input font-en" placeholder="https://…" value={url ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value.trim() || null)} aria-label={t("linkLabel")} />
      ) : (
        <button type="button" className="adm-btn adm-btn-plain -ms-2" disabled={disabled} onClick={() => setLink(true)}><Link2 className="size-4" />{t("useLink")}</button>
      )}
    </div>
  );
}
