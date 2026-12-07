export interface Opt { value: string; label: string }
export interface Stat { label: string; value: string }

export interface ListItem {
  id: string;
  title: string;
  subtitle: string;
  image?: string;
  /** Logos are drawn whole (contain); photos fill the tile (cover). */
  logo?: boolean;
  /** Chosen icon name (tables with an icon picker); falls back to the table icon. */
  icon?: string;
  university?: string;
  level?: string;
  /** Static "needs attention" flags decided on the server: noLogo, noEnglish, noTuition. */
  flags: string[];
  /** Current value of every switchable field present on the row (`status` → published). */
  on: Record<string, boolean>;
  /** Short excerpt for the hover card. */
  desc?: string;
  stats: Stat[];
  /** Public page of this row (absent for drafts and rows with no page of their own). */
  siteHref?: string;
  /** Numbers the sort menu can order by. */
  sort: Record<string, number>;
  /** Position in an ordered list (services, faqs). */
  order?: number;
  /** Programs in medical categories: is the university on the Ministry of Health list? */
  moh?: "yes" | "no";
}

export interface Switch { key: string; label: string }

export interface ListConfig {
  /** Switchable fields besides `status`, e.g. featured / MoH approved. */
  switches: Switch[];
  hasStatus: boolean;
  canDuplicate: boolean;
  ordered: boolean;
  sorts: string[];
  /** Filter chips beyond all / live / draft (flag keys). */
  chips: string[];
  initial: { view?: string; sort?: string; q?: string };
}
