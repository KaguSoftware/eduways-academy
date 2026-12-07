import { Home, Inbox, GraduationCap, BookOpen, BadgePercent, Trophy, MapPin, Briefcase, Quote, Newspaper, HelpCircle, Settings, type LucideIcon } from "lucide-react";

export interface NavItem { key: string; href: string; icon: LucideIcon }
export interface NavGroup { label: string | null; items: NavItem[] }

/** Sidebar structure. `label` is a key under `admin.nav.*` (null = no heading). */
export const NAV_GROUPS: NavGroup[] = [
  { label: null, items: [
    { key: "home", href: "/admin", icon: Home },
    { key: "leads", href: "/admin/leads", icon: Inbox },
  ] },
  { label: "groupContent", items: [
    { key: "universities", href: "/admin/universities", icon: GraduationCap },
    { key: "programs", href: "/admin/programs", icon: BookOpen },
    { key: "scholarships", href: "/admin/scholarships", icon: BadgePercent },
    { key: "rankings", href: "/admin/rankings", icon: Trophy },
  ] },
  { label: "groupIstanbul", items: [{ key: "districts", href: "/admin/districts", icon: MapPin }] },
  { label: "groupSite", items: [
    { key: "services", href: "/admin/services", icon: Briefcase },
    { key: "stories", href: "/admin/stories", icon: Quote },
    { key: "posts", href: "/admin/posts", icon: Newspaper },
    { key: "faqs", href: "/admin/faqs", icon: HelpCircle },
    { key: "site_settings", href: "/admin/site_settings", icon: Settings },
  ] },
];

/** `admin.nav.*` key for a table (site_settings is called "settings"). */
export const navKey = (table: string) => (table === "site_settings" ? "settings" : table);

export const TABLE_ICON: Record<string, LucideIcon> = Object.fromEntries(NAV_GROUPS.flatMap((g) => g.items).map((i) => [i.key, i.icon]));

/** Muted per-table chip colours (Settings-app style). */
export const TABLE_TONE: Record<string, string> = {
  universities: "#1c5fd6", programs: "#5856d6", scholarships: "#12935f", rankings: "#c27c0a", districts: "#19aee5",
  services: "#d6404f", stories: "#af52de", posts: "#0f7b8a", faqs: "#6b7a99", site_settings: "#6b7a99",
};
