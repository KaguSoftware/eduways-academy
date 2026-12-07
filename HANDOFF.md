# Eduways Academy — Handoff

> Read this first when starting a fresh chat. Companions: `CLAUDE.md` (Next.js 16 agent rules), `supabase/migrations/20260819000001_init.sql`, `src/lib/admin/specs.ts`.

## Working style
- **Collaborate**: propose with a recommendation before locking user-facing decisions; owner (Parsa) approves direction in plan mode.
- **Git**: commits authored only by Parsa — **no AI `Co-Authored-By` trailer**. Remote: `https://github.com/KaguSoftware/eduways-academy.git` (branch `main`). Push when a verified chunk is done.
- **HARD RULE — zero native/OS-default UI**: every select, combobox, date/time picker, calendar, scrollbar, checkbox, radio, switch, slider, number input, file input, tooltip, dialog, toast, pagination must be a branded component from `src/components/ui/` (Radix via `radix-ui` + `react-day-picker`). Never `<select>`, never `<input type="date|time|number|range|file">` rendered natively, no default browser scrollbars (global CSS overrides them).
- **Frontend bar**: must visibly beat competitors rasastudy.com and edu.epid.co (Persian-only, program search, chatbot, no rankings/calculator/maps). Design: clean, premium, white + brand blue/cyan, Vazirmatn (fa) / Inter (en), motion reveals.
- Keep this file honest; absolute dates; mark untested things as untested.

## What this is
Bilingual (Persian RTL default, English under `/en`) marketing + catalogue site for **Eduways Academy**, an Istanbul study-abroad agency for Persian speakers. Every Istanbul university has a page (overview, programs, admission documents, discounts/scholarships, rankings, map), plus program search, rankings (official + value score), district guides with map, services, cost calculator, success stories, guides/blog, FAQ, and a consultation/lead funnel to WhatsApp. Staff edit content in `/admin`.

## Stack & environment (as of 2026-12-07)
- Next.js **16.5.1** (App Router, Turbopack, `proxy.ts` instead of middleware, `cacheComponents` OFF — classic ISR `revalidate = 3600`), React 19.3, TypeScript 6, Tailwind v4 (`@theme` tokens in `src/app/globals.css`), `next-intl` 4.16, `motion` 15 (`localePrefix: "as-needed"`, `fa` default unprefixed), `radix-ui` meta-package, `motion`, `cmdk`, `react-day-picker` 10 + `date-fns-jalali` (Jalali calendar), `react-leaflet` 5 (**OpenStreetMap tiles** — CARTO basemaps now require an API key), `react-markdown`, `zod` + `react-hook-form`.
- Supabase project ref `sofdxhwidezsugjnuhfj` (linked via `npx supabase link`; CLI 2.115 via npx; **Docker not installed** → no local DB; migrations pushed with `npx supabase db push --linked`). Env in `.env.local` (gitignored; template `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only), `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_INSTAGRAM_URL`. `scripts/write-env.mjs` regenerates `.env.local` from the linked project without printing secrets.
- **AI translation** (admin record editor): content-language switch (فارسی | English, remembered in cookie `adm-lang` so the server renders the right language) + auto-translate of empty fields. Server action `src/lib/admin/translate.ts` uses `@anthropic-ai/sdk` (default model `claude-opus-5-5`, effort low, Zod structured output, server-side refusal fallback). Enable by setting `ANTHROPIC_API_KEY` (optional `ANTHROPIC_TRANSLATE_MODEL`) in the server env; without it the buttons show disabled. UI: `src/components/admin/editor/content-lang.tsx`.
- Deploy target: Vercel (not yet connected). Dev OS: Windows 11, npm (no pnpm), Node 24.

## Conventions
- Data access only through `getRepo()` (`src/lib/repo/index.ts`): `supabaseRepo` when env vars exist, else `seedRepo` (reads `src/data/seed/*.ts`). Both share hydration/filter code (`compute.ts`, `seed.ts`), so behaviour is identical. Public reads use the cookie-less anon client (`lib/supabase/public.ts`) so `generateStaticParams` works; `loadCore()` is memoised 60s.
- All translatable DB **content** is JSONB `{fa, en}` (`I18nText`); render with `tx(value, locale)`. `tx()` is for content only — never for UI chrome. Numbers via `formatNumber` (Persian digits in fa); money via `createMoney(t, locale)` / `useMoney()` (`src/lib/money.ts`, affixes in `common.money`/`common.moneyRange`). Dates via `formatDate` (Jalali in fa).
- **Every** user-facing string lives in `src/messages/{fa,en}.json` (namespaces: meta, nav, common, home, universities, programs, rankings, districts, services, calculator, stories, blog, about, contact, consultation, faq, footer, legal, errors, form, admin) — including `aria-label`s, placeholders, WhatsApp prefills, error toasts and legal copy. No bilingual literals or `locale === "fa" ? … : …` copy in `.ts`/`.tsx`. `npm run i18n:check` enforces fa/en key parity and that every admin label resolves.
- Routes live under `src/app/[locale]/(site)/…` (public, with Header/Footer) and `src/app/[locale]/admin/…` (own shell). Root html/body in `src/app/[locale]/layout.tsx` (sets `dir`, fonts, Radix `DirectionProvider`). Unknown paths → `[locale]/[...rest]` → localized 404.
- Use logical CSS (`ms/me/ps/pe/start/end`), `rtl:`/`ltr:` variants for icon mirroring. Client components that animate use `motion/react` `whileInView` (`<Reveal>`).
- Admin tables are spec-driven: `src/lib/admin/specs.ts` holds **structure only** (column keys, types, sections) — all copy resolves through `adminText(t, table)` (`src/lib/admin/labels.ts`) against `admin.tables/fields/tableFields/fieldHelp/tableFieldHelp/options/sections`, each with a per-table → shared → `common.*` fallback so a repeated column is translated once. Writes go through server actions in `src/lib/admin/actions.ts` (service role, staff check, `revalidatePath("/", "layout")`); they return an **error code**, which `record-form.tsx` translates.
- Seed data is the source of truth for first content: edit `src/data/seed/*.ts`, then `npx tsx scripts/seed.ts` (writes `supabase/seed.sql` **and** upserts into the linked project). Re-running is idempotent (upsert on id).

## Current status (2026-12-07)
**Shipped this round (prod build passes: every public route SSG/ISR 1h, only `/api/search` + `/api/leads` dynamic; tsc + i18n:check clean; visual QA via Playwright fa/en, 1440/390):**
- **Iran Ministry of Health approval** (client PDF, medical fields, 2027–2028 entrants; 12 Turkish unis, 5 in Istanbul are ours): `universities.moh_approved` (migration `20261207000001_moh_approval.sql`, **applied**), badge on cards/detail/compare, `?moh=1` filter, programs MoH toggle + warning on medical programs at non-approved unis, blog post + FAQs 13/14. Logic in `src/lib/moh.ts` (medical categories: medicine, dentistry, pharmacy, health). The PDF itself stays out of git.
- **Admin rebuilt** in an Apple-HIG language wearing the Eduways brand (navy sidebar, tint blue, Vazirmatn/Inter opsz), spoken-Farsi copy. Design tokens/classes in `src/app/[locale]/admin/admin.css` (`--adm-*`, `.adm-*`, all inside `@layer components` so Tailwind utilities win — an unlayered rule once broke every search box).
  - Shell: `components/admin/shell/*` (PageHeader with sticky material toolbar + `sub` row, skeletons, error view, connection banner, `useRunAction` = network/unauthorized-safe server-action wrapper), `loading.tsx`/`error.tsx`/`not-found.tsx` per admin segment, `template.tsx` fade, toasts (`components/admin/toast.tsx`).
  - Lists (`[table]/page.tsx`, `record-list.tsx`, `components/admin/list/*`): status switch + featured/MoH chips (optimistic, roll back on failure), summary filter chips, badges (no English / no logo / no tuition / draft), hover preview card, row actions (view, duplicate → draft copy, delete), bulk select bar, sort, URL-synced `?sort&view&q`, up/down ordering for services/faqs, per-row chosen icon. Actions: `setField`, `bulkSetField`, `bulkDelete`, `duplicateRecord`.
  - Editor (`record-form.tsx`, `components/admin/editor/*`): sections, no slugs/ids ever shown — **id + slug are generated from the English name on create (uniqueness suffix) and never changed**; one input per field for the active content language with missing-translation hints/counts; image upload to the `media` bucket; location picker map; requirements editor; save bar + Ctrl/Cmd+S + unsaved-changes guard. Patch-only updates; a missing column returns `needs_migration`.
  - Data helpers (`src/lib/admin/data.ts`): `listRowsLite`, `countRows`, `getDashboardStats`; read failures throw `AdminDataError` → error boundary.
  - Password reset + change password (see below). Roles: effectively one — any `profiles` row is staff; `admin` only differs at RLS level for reading other profiles.
- **Public caching/lightness**: consultation + compare made static (query params read client-side), revalidate on every page, `/api/search` Cache-Control s-maxage 600/SWR, `/brand/*` + `/assets/*` 30-day cache (prod), cmdk palette and Leaflet loaded on demand, programs payload slimmed (`university_id` instead of embedded objects), blog tags translated via `blog.tag.<slug>`. Admin saves `revalidatePath("/", "layout")` + `/sitemap.xml`.
- All dependencies upgraded to latest (typescript 6.0.3, @types/node 24 pinned).

**Must do in the Supabase dashboard:** (1) **Authentication → Sign In / Providers → disable "Allow new users to sign up"** — the `handle_new_user` trigger gives every signup a `profiles` row, i.e. staff access. Create staff via Users → Add user (auto-confirm). (2) URL Configuration for password reset (below). (3) Custom SMTP before real use.

**Not yet exercised against the real DB:** saves/uploads/deletes/toggles/bulk actions/duplicate (QA ran in seed mode, which is read-only), the reset-email round trip, AI translation with a real key.

## Status as of 2026-08-19 (historical)
**Done & verified (prod build passes, 283 static pages; smoke-tested with curl + Playwright screenshots in fa/en, desktop/mobile):**
- Public site: home (+ the site-wide graduation trail: cap rides an SVG path down every page and lands on the student in the footer; "Graduate" throws it and scrolls back to top — verified with Playwright on desktop/mobile, fa/en, incl. dialog scroll-lock, accordion height change, client navigation, reduced motion), universities list (client filters, URL-synced, compare), university detail (tabs: overview/programs/documents/scholarships/rankings/location with Leaflet map), compare (≤3), programs search (680 programs), rankings (overview, best-value, cheapest, english-taught, public, private, per-field), districts (map) + detail, services + detail, cost calculator, stories + detail, blog + markdown posts, about, contact, consultation form (zod → `/api/leads` → Supabase `leads` + WhatsApp deep link; honeypot + IP rate limit), FAQ (JSON-LD), privacy/terms, sitemap, robots, ⌘K command search (`/api/search`), sticky WhatsApp FAB, locale switcher, JSON-LD (Organization, CollegeOrUniversity, FAQ, Article, Breadcrumb), hreflang alternates.
- DB: migration applied to the linked project; **seed pushed: 14 categories, 27 districts, 52 universities, 680 programs, 156 requirement sets, 52 scholarships, 84 rankings, 8 services, 6 stories, 6 posts, 12 FAQs, settings.** RLS: public read of published content, leads insert-only for anon, staff (profiles row) read/write; `media` storage bucket public-read/staff-write. Trigger auto-creates `profiles` (role `editor`) on signup.
- Admin (`/admin`): Supabase email+password login, sidebar with active state, dashboard, leads (status select, CSV export, WhatsApp link), spec-driven CRUD for universities/programs/scholarships/rankings/districts/services/stories/posts/faqs/settings with bilingual fa/en tab inputs, Jalali date picker, delete confirm (admin role only), "view on site" link. Playwright run-through: all admin routes 200, no console errors, save + create + delete flows worked.
- Owner already created their own admin account (2 profiles existed on 2026-08-19). Promote/demote with `node scripts/make-admin.mjs <email> [admin|editor]`.

**Untested / not done:** Vercel deploy; real WhatsApp number/Instagram embed; Lighthouse pass; image uploads in admin (URLs only for now); Turkish locale.

## File map (key files)
- `src/proxy.ts` — next-intl routing + admin cookie gate (matcher excludes `api|_next|_vercel|files with a dot`).
- `src/i18n/{routing,request,navigation}.ts` — locales `fa`(default, no prefix) / `en`.
- `src/app/[locale]/layout.tsx` — html/body, fonts, providers. `(site)/layout.tsx` — Header/Footer/CompareBar/WhatsApp.
- `src/lib/types.ts` — domain types. `src/lib/utils.ts` — `tx`, number/date formatters, `whatsappLink`, `siteUrl`.
- `src/lib/repo/*` — data layer (see Conventions). `src/lib/supabase/{env,client,server,public,admin}.ts`.
- `src/data/seed/*.ts` — all seed content (universities, programs, requirements, scholarships+rankings, districts, categories, content=services/stories/posts/faqs/settings).
- `src/components/ui/primitives.tsx` — the branded control kit (Select, Checkbox, Radio, Segmented, Switch, Slider, NumberStepper, Tabs, Accordion, Dialog, Popover, Tooltip, ScrollArea, Badge, Input…); `ui/date-picker.tsx` (Jalali/Gregorian DatePicker + TimePicker); `ui/button.tsx`.
- `src/components/layout/*` — header (+ command-search), footer, page helpers (`PageHeader`, `SectionHeader`, `CtaBanner`), WhatsApp FAB, locale switcher.
- `src/components/grad-trail/*` — site-wide "graduation trail": `grad-trail.tsx` (overlay: SVG trail + cap riding it with scroll, the Graduate throw tween, all re-measure logic), `trail-geometry.ts` (pure path builder/sampler — unit-testable with tsx), `graduation-stage.tsx` (student figure + Graduate button in the footer), `grad-trail-context.tsx` (pose + throw handoff). Mounted in `(site)/layout.tsx` inside the `.site-shell` wrapper; assets in `public/assets/{grad-hat,student-before-throw,student-after-throw}.svg`.
- `src/components/university/*` — card, explorer (filters), detail tabs, compare context/bar/view/toggle. `components/programs/program-explorer.tsx`, `components/rankings/ranking-table.tsx`, `components/tools/cost-calculator.tsx`, `components/map/*` (Leaflet, dynamic import), `components/forms/consultation-form.tsx`, `components/home/*`, `components/seo/json-ld.tsx`.
- `src/lib/admin/{auth,specs,actions,data}.ts` + `src/components/admin/*` + `src/app/[locale]/admin/*` — admin panel.
- `supabase/migrations/20260819000001_init.sql` — schema/RLS; `supabase/seed.sql` — generated.
- `scripts/seed.ts` (sql|push), `scripts/write-env.mjs`, `scripts/make-admin.mjs`, `scripts/db.mjs` (ad-hoc count/delete), `scripts/shots.mjs` + `scripts/qa-admin.mjs` (Playwright screenshot/QA runs against `npm run start -- -p 3101`), `scripts/qa-trail.mjs <outDir> [baseUrl]` (graduation-trail QA sweep: layering contract, ride/landing desktop+mobile fa/en, dialog/menu scroll-lock, accordion, navigation, Graduate throw, reduced motion).

## Roadmap / next steps
1. Owner: disable public sign-ups + set auth URLs in Supabase; log in and exercise real save/upload/delete; add `ANTHROPIC_API_KEY` to enable translation.
2. **Deploy to Vercel** (Pro plan for a commercial site; admin stays at `/admin`, no subdomain) (env vars from `.env.local` minus nothing; set `NEXT_PUBLIC_SITE_URL` to the real domain) and set the real `NEXT_PUBLIC_WHATSAPP_NUMBER` + office address in `site_settings`. ← **active**
3. Content verification by Eduways staff: tuition figures, discounts, rankings, document lists were seeded from public knowledge and marked indicative — verify before marketing. Add logos/cover images (upload to `media` bucket, paste URLs) and real student photos/names for stories.
4. Polish pass with `/impeccable` (Lighthouse ≥95, a11y audit, Persian typography review), OG image generation per university.
5. Admin: Telegram/email lead notifications; drag-to-reorder.
6. Deepen programs per university (currently ~13 each), add remaining Istanbul universities' detail (highlights), Turkish locale.

## Deliberately partial — grows later (scope ledger)
| Area | What shipped now | Intended full shape | Grows in |
|---|---|---|---|
| Locales | fa, en | + tr | later |
| Universities | 52 Istanbul unis, 6 featured deep | all Istanbul deep + other cities (schema is Turkey-wide via `city`) | phase 7 |
| Admission requirements | per-uni, generated template per level | uni-specific lists edited in admin | needs admin editor |
| Lead notifications | DB + WhatsApp deep link | Telegram bot, email (Resend) | later |
| Admin media | Storage upload (single image fields) | gallery management | later |
| Student portal | none | application tracker | later |
| Rankings | stored URAP/THE/QS (approx) + editorial + value score | yearly verified import | yearly |
| Privacy/terms | placeholder paragraphs | lawyer-reviewed text | before launch |

## Gotchas / open issues
- **Graduation trail layering contract** (`globals.css` → "Graduation trail"): `.site-shell` is an isolated stacking context; the trail/cap layer is `z-index: 1`; every `.container-x` inside `<main>`/`<footer>` is lifted to `position: relative; z-index: 2` (cards/text above the cap), while section backgrounds (non-positioned blocks or `relative` wrappers with z-index auto) stay below it. Consequences: put page content inside a `.container-x` (or lift it with `relative z-[2]`, as TrustMarquee does); keep backgrounds on the section itself or on z-auto wrappers; never give a background a positive z-index (the old marquee edge fades were replaced by a CSS mask for this reason); never set `overflow: hidden` on `.site-shell` (sticky bars). The student figure deliberately sits *outside* the footer's `.container-x` so the cap lands on top of the head.
- `<html data-scroll-behavior="smooth">` (root layout) is required with `html { scroll-behavior: smooth }` on Next 16 — without it every client navigation *animates* the scroll to top under the new page (Next warns `missing-data-scroll-behavior`); the trail relies on navigations landing at the top instantly.
- Known pre-existing: under `prefers-reduced-motion: reduce` the hero `Counter` hydrates with a text mismatch (server renders `0`, client renders the final number) — surfaces as a React hydration error in dev; unrelated to the trail.
- **Bash heredocs in this Windows/Git-Bash setup eat single backslashes and break on unbalanced `'`** — use the Write tool for files with regexes/apostrophes (caused the proxy matcher bug once).
- Persian digits: pass through `formatNumber`; Vazirmatn renders `۰` like a dot at small sizes — hide zero counts in UI chips, and don't use `tabular-nums` on fa text (disabled for fa in admin.css).
- **Second dev server for QA**: `next.config.ts` reads `distDir` from `NEXT_DIST_DIR` (gitignored `.next-qa/`, `.next-build/`). Seed-mode admin QA: `NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= SUPABASE_SERVICE_ROLE_KEY= NEXT_DIST_DIR=.next-qa npx next dev -p 3101` and a dummy cookie `sb-qa-auth-token=1` to pass the proxy gate.
- `npx eslint src` reports 17 `react-hooks/*` React-Compiler rule errors (set-state-in-effect, static-components, immutability) since the eslint-plugin-react-hooks upgrade — mostly pre-existing patterns (header, cost calculator, compare context, mount-time localStorage reads). Not build-blocking; clean up when convenient.
- Browser autofill is neutralised inside `.adm` (admin.css) — it painted white boxes in grouped rows.
- `loadCore()` fetches 6 tables per request in Supabase mode (memoised 60s per instance) — fine at this size; switch to per-slug queries if data grows 10×.
- `revalidatePath("/", "layout")` after admin saves; public pages otherwise ISR 1h.
- Motion `whileInView` sections render transparent until scrolled into view — OK for users/crawlers, but full-page screenshots need scrolling (`scripts/shots.mjs` does it).
- Playwright + chromium installed as devDependency for QA only (not used in build).
- Verified 2026-08-19: Supabase API keys present (legacy anon/service_role and new publishable/secret); `.env.local` uses the legacy anon + service_role. Storage bucket `media` created by migration. Not verified: Auth email settings (confirmations), SMTP.

## Password reset

Flow: login → «رمزت یادت رفته؟» → `/admin/forgot` (server action `requestPasswordReset`, always the same "if that email exists…" message) → email link → `/admin/auth/callback?code=…&next=/admin/reset` (route handler, PKCE `exchangeCodeForSession`, `next` limited to `/admin…`) → `/admin/reset` (`updatePassword`, min 8 chars). Signed-in staff use the same page via «تغییر رمز» in the sidebar footer. Failures land on `/admin/forgot?error=expired`. Code: `src/lib/admin/auth-actions.ts`, `origin.ts`, `components/admin/{forgot,reset}-form.tsx`; proxy leaves `login`, `forgot`, `auth/callback` public.

Supabase Dashboard → Authentication → URL Configuration must have: Site URL = the production domain, and Redirect URLs containing `http://localhost:3000/**` and `https://<production-domain>/**` (the `/en/...` callback is covered by `/**`). The default "Reset password" email template works as-is (optionally translate it). Supabase's built-in SMTP is heavily rate limited; configure custom SMTP before real use.

## Running it
```bash
npm install
npm run dev                # http://localhost:3000 (fa) / /en
npm run build && npm run start -- -p 3101
npx tsc --noEmit           # type-check
npx tsx scripts/seed.ts    # regenerate supabase/seed.sql + upsert to linked project
npx supabase db push --linked   # apply new migrations
node scripts/make-admin.mjs you@example.com admin
node scripts/shots.mjs <outDir>  # screenshot sweep (server on :3101)
```
