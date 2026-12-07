"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { BiInput, NumberControl, TextControl, asBi } from "./controls";

export const KNOWN_SETTINGS = ["whatsapp_number", "instagram_url", "address", "stats", "email", "phone"] as const;
export const STAT_KEYS = ["students_placed", "partner_universities", "years_active", "satisfaction_pct"] as const;

/** Layout hint: short single-value settings sit inline in a row, the rest take the full width. */
export const isInlineSetting = (key: string) => ["whatsapp_number", "instagram_url", "email", "phone"].includes(key);

/** The control for `site_settings.value`, chosen by the row's key. Unknown keys fall back to validated JSON. */
export function SettingControl({ id, settingKey, value, onChange, disabled }: { id: string; settingKey: string; value: unknown; onChange: (v: unknown) => void; disabled?: boolean }) {
  const t = useTranslations("admin.settingsForm");
  switch (settingKey) {
    case "whatsapp_number":
    case "instagram_url":
    case "email":
    case "phone":
      return <TextControl id={id} value={value} disabled={disabled} onChange={(v) => onChange(v ?? "")} placeholder={t(`placeholder.${settingKey}`)} />;
    case "address":
      return <BiInput id={id} value={value} onChange={onChange} disabled={disabled} />;
    case "stats": {
      const o = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
      return (
        <div id={id} className="grid gap-3 sm:grid-cols-2">
          {STAT_KEYS.map((k) => (
            <div key={k}>
              <label htmlFor={`${id}-${k}`} className="adm-footnote mb-1 block ps-1">{t(`stats.${k}`)}</label>
              <NumberControl id={`${id}-${k}`} value={o[k]} disabled={disabled} unit={k === "satisfaction_pct" ? "pct" : undefined} onChange={(n) => onChange({ ...o, [k]: n ?? 0 })} />
            </div>
          ))}
        </div>
      );
    }
    default:
      return <JsonControl id={id} value={value} onChange={onChange} disabled={disabled} />;
  }
}

function JsonControl({ id, value, onChange, disabled }: { id: string; value: unknown; onChange: (v: unknown) => void; disabled?: boolean }) {
  const t = useTranslations("admin.settingsForm");
  const [text, setText] = React.useState(() => JSON.stringify(value ?? null, null, 2));
  const [bad, setBad] = React.useState(false);
  return (
    <div>
      <textarea
        id={id}
        dir="ltr"
        spellCheck={false}
        className="adm-input adm-textarea min-h-40 font-mono text-xs"
        value={text}
        disabled={disabled}
        aria-invalid={bad || undefined}
        onChange={(e) => {
          setText(e.target.value);
          try { onChange(JSON.parse(e.target.value)); setBad(false); } catch { setBad(true); }
        }}
      />
      {bad && <p role="alert" className="adm-field-error mt-1.5">{t("badJson")}</p>}
    </div>
  );
}

export { asBi };
