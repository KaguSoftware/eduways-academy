/**
 * Admin table specs: which tables are editable and how each field renders.
 *
 * Structure only — no copy. Labels, hints, option labels and section headings all resolve from
 * `src/messages/{fa,en}.json` through `adminText()` in ./labels.ts, keyed by table + column name.
 * Field types map to branded controls under components/admin/editor/.
 *
 * Editors never see ids or slugs: those fields are `hidden` (kept here so the save allowlist
 * accepts them) and `auto` (the server action derives them on create and never changes them).
 */

export type FieldType =
  | "text" | "i18n" | "i18n-long" | "i18n-md" | "i18n-list" | "number" | "boolean" | "select" | "ref" | "date" | "tags" | "steps" | "json"
  // editor-friendly types
  | "image"     // *_url column edited with upload / paste
  | "location"  // lat column; renders a map picker that also drives `lng`
  | "multi"     // text[] edited as toggle chips from `options`
  | "setting";  // site_settings.value: control chosen by the row's key

/** Tables a `ref` field can point at — the picker lists their rows so foreign keys stay valid. */
export type RefSource = "districts" | "universities" | "categories";

export interface RefOption { value: string; label: string }

export const SECTIONS = ["basic", "intro", "content", "tuition", "photos", "numbers", "location", "docs", "meta", "more"] as const;
export type SectionKey = (typeof SECTIONS)[number];

export type Unit = "usd" | "pct" | "years" | "usdMonth" | "minutes";

export interface FieldSpec {
  key: string;
  type: FieldType;
  /** Message-key suffix, when the column name is not the label identity. Defaults to `key`. */
  labelKey?: string;
  /** Option *values*; their labels come from `admin.options.<field>.<value>` or `common.<value>`. */
  options?: string[];
  /** A hint for this field exists in the catalogue (`admin.fieldHelp.*` / `admin.tableFieldHelp.*`). */
  help?: boolean;
  ref?: RefSource; // for type "ref": which table to pick an existing row from
  wordsOnly?: boolean; // for type "tags": only letters, digits, spaces and the "," separator can be typed
  required?: boolean;
  readOnly?: boolean;
  /** Not rendered in the editor, but still accepted by `saveRecord`. */
  hidden?: boolean;
  /** Derived by the server on create (id, slug); never edited, never changed afterwards. */
  auto?: boolean;
  section?: SectionKey;
  placeholder?: string;
  /** Suffix shown after a number (`admin.units.<unit>`); "pct" also clamps to 0–100. */
  unit?: Unit;
  /** type "select" holding published/draft: edited as a "show on the site" switch. */
  switch?: boolean;
  /** type "number" holding a list position: edited as a stepper, not a typed number. */
  position?: boolean;
  /** type "text" holding a lucide icon name: edited as an icon grid. */
  iconPicker?: boolean;
}

export interface TableSpec {
  table: string;
  idField: string;
  titleField: string;
  listFields: string[]; // keys from fields
  fields: FieldSpec[];
  orderBy?: string;
  orderAsc?: boolean;
  canCreate?: boolean;
  idPrefix?: string; // e.g. "uni-" — prefix of the generated id
}

const f = (key: string, type: FieldType, extra: Partial<FieldSpec> = {}): FieldSpec => ({ key, type, ...extra });
const ID = f("id", "text", { required: true, hidden: true, auto: true });
const SLUG = f("slug", "text", { required: true, hidden: true, auto: true });
const STATUS = f("status", "select", { options: ["published", "draft"], switch: true, section: "basic", help: true });
const LEVELS = ["associate", "bachelor", "master", "phd"];
const LANGS = ["tr", "en", "tr-en"];

export const TABLES: Record<string, TableSpec> = {
  universities: {
    table: "universities", idField: "id", titleField: "name", idPrefix: "uni-",
    listFields: ["type", "avg_tuition_min", "avg_tuition_max", "is_featured", "status"], orderBy: "editorial_score", canCreate: true,
    fields: [
      ID, SLUG,
      f("name", "i18n", { required: true, section: "basic" }),
      f("type", "select", { options: ["public", "foundation"], required: true, section: "basic" }),
      f("district_id", "ref", { ref: "districts", help: true, section: "basic" }),
      f("languages", "multi", { options: ["tr", "en"], help: true, section: "basic" }),
      f("has_dorm", "boolean", { section: "basic" }),
      f("moh_approved", "boolean", { help: true, section: "basic" }),
      STATUS,
      f("is_featured", "boolean", { help: true, section: "basic" }),
      f("description", "i18n-long", { section: "intro" }),
      f("highlights", "i18n-list", { help: true, section: "intro" }),
      f("avg_tuition_min", "number", { unit: "usd", section: "tuition" }),
      f("avg_tuition_max", "number", { unit: "usd", section: "tuition" }),
      f("eduways_discount_pct", "number", { unit: "pct", help: true, section: "tuition" }),
      f("logo_url", "image", { help: true, section: "photos" }),
      f("cover_url", "image", { help: true, section: "photos" }),
      f("lat", "location", { labelKey: "location", help: true, section: "location" }),
      f("lng", "number", { hidden: true, section: "location" }),
      f("short_name", "text", { help: true, section: "more" }),
      f("website", "text", { section: "more" }),
      f("founded", "number", { section: "more" }),
      f("student_count", "number", { section: "more" }),
      f("intl_student_pct", "number", { unit: "pct", section: "more" }),
    ],
  },
  programs: {
    table: "programs", idField: "id", titleField: "name", idPrefix: "prog-",
    listFields: ["university_id", "level", "language", "tuition_usd"], orderBy: "university_id", orderAsc: true, canCreate: true,
    fields: [
      ID, SLUG,
      f("university_id", "ref", { ref: "universities", required: true, section: "basic" }),
      f("name", "i18n", { required: true, section: "basic" }),
      f("level", "select", { options: LEVELS, required: true, section: "basic" }),
      f("language", "select", { options: LANGS, required: true, section: "basic" }),
      f("category_id", "ref", { ref: "categories", section: "basic" }),
      f("tuition_usd", "number", { unit: "usd", section: "tuition" }),
      f("duration_years", "number", { unit: "years", section: "tuition" }),
      f("tuition_note", "i18n", { help: true, section: "tuition" }),
      f("faculty", "i18n", { section: "more" }),
    ],
  },
  scholarships: {
    table: "scholarships", idField: "id", titleField: "title", idPrefix: "sch-",
    listFields: ["university_id", "discount_pct", "type", "valid_until"], canCreate: true,
    fields: [
      ID,
      f("title", "i18n", { required: true, section: "basic" }),
      f("university_id", "ref", { ref: "universities", help: true, section: "basic" }),
      f("type", "select", { options: ["university", "eduways", "government"], section: "basic" }),
      f("discount_pct", "number", { unit: "pct", section: "basic" }),
      f("valid_until", "date", { section: "basic" }),
      f("conditions", "i18n-long", { section: "content" }),
    ],
  },
  rankings: {
    table: "rankings", idField: "id", titleField: "university_id", idPrefix: "rk-",
    listFields: ["source", "year", "rank_national", "rank_world"], canCreate: true,
    fields: [
      ID,
      f("university_id", "ref", { ref: "universities", required: true, section: "basic" }),
      f("source", "select", { options: ["urap", "the", "qs", "eduways"], required: true, section: "basic" }),
      f("year", "number", { required: true, section: "basic" }),
      f("rank_national", "number", { section: "numbers" }),
      f("rank_world", "number", { section: "numbers" }),
      f("source_url", "text", { section: "more" }),
    ],
  },
  districts: {
    table: "districts", idField: "id", titleField: "name", idPrefix: "dist-",
    listFields: ["side", "avg_rent_usd"], canCreate: true,
    fields: [
      ID, SLUG,
      f("name", "i18n", { required: true, section: "basic" }),
      f("side", "select", { options: ["european", "asian"], required: true, section: "basic" }),
      f("avg_rent_usd", "number", { unit: "usdMonth", section: "basic" }),
      f("description", "i18n-long", { section: "intro" }),
      f("highlights", "i18n-list", { help: true, section: "intro" }),
      f("cover_url", "image", { help: true, section: "photos" }),
      f("lat", "location", { labelKey: "location", help: true, section: "location" }),
      f("lng", "number", { hidden: true, section: "location" }),
    ],
  },
  services: {
    table: "services", idField: "id", titleField: "title", idPrefix: "svc-",
    listFields: ["icon", "order"], orderBy: "order", orderAsc: true, canCreate: true,
    fields: [
      ID, SLUG,
      f("title", "i18n", { required: true, section: "basic" }),
      f("icon", "text", { iconPicker: true, help: true, section: "basic" }),
      f("order", "number", { position: true, help: true, section: "basic" }),
      f("summary", "i18n-long", { section: "content" }),
      f("body", "i18n-long", { section: "content" }),
      f("price_note", "i18n", { section: "content" }),
      f("steps", "steps", { help: true, section: "content" }),
    ],
  },
  stories: {
    table: "stories", idField: "id", titleField: "student_name", idPrefix: "story-",
    listFields: ["university_id", "published_at", "status"], orderBy: "published_at", canCreate: true,
    fields: [
      ID, SLUG,
      f("student_name", "text", { required: true, section: "basic" }),
      f("university_id", "ref", { ref: "universities", section: "basic" }),
      f("program", "i18n", { section: "basic" }),
      f("country", "select", { options: ["IR", "AF", "TJ", "IQ", "OTHER"], help: true, section: "basic" }),
      STATUS,
      f("quote", "i18n-long", { section: "content" }),
      f("body", "i18n-md", { section: "content" }),
      f("photo_url", "image", { help: true, section: "photos" }),
      f("year_enrolled", "number", { section: "more" }),
      f("published_at", "date", { section: "more" }),
    ],
  },
  posts: {
    table: "posts", idField: "id", titleField: "title", idPrefix: "post-",
    listFields: ["tags", "published_at", "status"], orderBy: "published_at", canCreate: true,
    fields: [
      ID, SLUG,
      f("title", "i18n", { required: true, section: "basic" }),
      STATUS,
      f("tags", "tags", { help: true, section: "basic" }),
      f("excerpt", "i18n-long", { section: "content" }),
      f("body", "i18n-md", { section: "content" }),
      f("cover_url", "image", { help: true, section: "photos" }),
      f("author", "text", { section: "more" }),
      f("reading_minutes", "number", { unit: "minutes", section: "more" }),
      f("published_at", "date", { section: "more" }),
    ],
  },
  faqs: {
    table: "faqs", idField: "id", titleField: "question", idPrefix: "faq-",
    listFields: ["category", "order"], orderBy: "order", orderAsc: true, canCreate: true,
    fields: [
      ID,
      f("category", "select", { options: ["general", "admission", "costs", "visa", "life"], section: "basic" }),
      f("question", "i18n", { required: true, section: "basic" }),
      f("answer", "i18n-long", { required: true, section: "basic" }),
      f("order", "number", { position: true, help: true, section: "basic" }),
    ],
  },
  site_settings: {
    table: "site_settings", idField: "key", titleField: "key",
    listFields: ["value"], canCreate: false,
    fields: [
      f("key", "text", { readOnly: true, hidden: true, auto: true, section: "basic" }),
      f("value", "setting", { section: "basic" }),
    ],
  },
};

export const ADMIN_NAV = ["leads", "universities", "programs", "scholarships", "rankings", "districts", "services", "stories", "posts", "faqs", "site_settings"] as const;
