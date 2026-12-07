"use server";

/**
 * AI auto-translate (fa <-> en) for the admin editor.
 * Setup: 1) put ANTHROPIC_API_KEY=sk-ant-... in the server env (.env.local / Vercel); the key never reaches the client.
 *        2) optional: ANTHROPIC_TRANSLATE_MODEL (default claude-opus-5-5).  3) Restart; the "Translate" buttons light up.
 * Without a key every call returns { ok:false, error:"no_key" } and makes no network request.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { getStaff } from "./auth";

type Lang = "fa" | "en";
export type TranslateItem = { key: string; text: string; kind: "text" | "markdown" };
export type TranslateResult =
  | { ok: true; items: { key: string; text: string }[] }
  | { ok: false; error: "unauthorized" | "no_key" | "bad_key" | "rate_limited" | "api_error" | "refused" | "bad_response" | "bad_input" };

const MAX_ITEMS = 300;
const MAX_CHARS = 60_000;

const Schema = z.object({ items: z.array(z.object({ key: z.string(), text: z.string() })) });

const SYSTEM = `You are a professional translator for Eduways Academy, a study-abroad agency in Istanbul that places Iranian students in Turkish universities. You translate website and admin content between Persian (Farsi) and English.

Rules:
- You receive a JSON list of items {key, text, kind} plus the source and target language. Return every key exactly once with its translation in "text". Never add, drop, merge or reorder items, and never add commentary.
- Never add or drop information. Keep the meaning, level of detail and tone of the source.
- Preserve markdown syntax exactly (headings, **bold**, lists, links, line breaks) when kind is "markdown"; translate only the human-readable text, not URLs.
- Keep numbers, amounts, dates, e-mail addresses, URLs and proper nouns correct. Use the common English or Turkish name for universities, cities and programs in English (for example "دانشگاه کوچ" is "Koç University"), and the established Persian transliteration in Persian (for example "Koç University" is "دانشگاه کوچ").
- Persian output must be natural, fluent, conversational-but-professional Persian, the way a helpful advisor would write to a student, not a stiff word-for-word translation. Use correct zero-width non-joiners (نیم‌فاصله) in words such as «می‌شود», «دانشگاه‌ها», «ترجمه‌ی». Write Persian digits only if the source used them; otherwise keep the digits as given.
- English output must be plain, clear and friendly. No marketing fluff the source did not have.
- If an item is empty or untranslatable (a name, a code), return it unchanged.`;

/** Cheap check the page uses to decide whether translate buttons are live. */
export async function isTranslateEnabled(): Promise<boolean> {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export async function translateFields(input: { from: Lang; to: Lang; items: TranslateItem[] }): Promise<TranslateResult> {
  if (!(await getStaff())) return { ok: false, error: "unauthorized" };
  if (!process.env.ANTHROPIC_API_KEY?.trim()) return { ok: false, error: "no_key" };

  const { from, to } = input;
  const items = (Array.isArray(input.items) ? input.items : [])
    .filter((i) => i && typeof i.key === "string" && typeof i.text === "string" && i.text.trim())
    .map((i) => ({ key: i.key, text: i.text, kind: i.kind === "markdown" ? "markdown" : "text" }));
  if ((from !== "fa" && from !== "en") || (to !== "fa" && to !== "en") || from === to) return { ok: false, error: "bad_input" };
  if (items.length === 0) return { ok: true, items: [] };
  if (items.length > MAX_ITEMS || items.reduce((n, i) => n + i.text.length, 0) > MAX_CHARS) return { ok: false, error: "bad_input" };

  const names = { fa: "Persian (Farsi)", en: "English" };
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY
  try {
    const response = await client.beta.messages.parse({
      model: process.env.ANTHROPIC_TRANSLATE_MODEL?.trim() || "claude-opus-5-5",
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: "user", content: `Translate from ${names[from]} to ${names[to]}.\n\n${JSON.stringify({ items })}` }],
      output_config: { effort: "low", format: zodOutputFormat(Schema) },
      // Opt in to server-side retry on a substitute model if the primary model declines.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (response.stop_reason === "refusal") return { ok: false, error: "refused" };
    const out = response.parsed_output;
    if (!out) return { ok: false, error: "bad_response" };
    const sent = new Set(items.map((i) => i.key));
    return { ok: true, items: out.items.filter((i) => sent.has(i.key)) };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, error: "bad_key" };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, error: "rate_limited" };
    if (e instanceof Anthropic.APIError) return { ok: false, error: "api_error" };
    return { ok: false, error: "api_error" };
  }
}
