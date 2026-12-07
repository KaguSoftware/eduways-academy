"use client";

import * as React from "react";
import Image from "next/image";
import { Dialog } from "radix-ui";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Menu, X, ExternalLink, Globe, KeyRound } from "lucide-react";
import { NAV_GROUPS, navKey } from "./shell/nav-config";
import { SignOutButton } from "./sign-out";
import { formatNumber } from "@/lib/utils";
import { Tooltip } from "@/components/ui/primitives";

interface Props { email: string; role: "admin" | "editor"; newLeads: number }

function useActive() {
  const pathname = usePathname();
  return (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/"));
}

function Brand() {
  const t = useTranslations("admin.shell");
  return (
    <div className="flex items-center gap-3 px-3">
      <Image src="/brand/logo.jpg" alt="" width={36} height={36} className="size-9 rounded-[10px]" priority />
      <div className="min-w-0 leading-tight">
        <p className="font-en text-[17px] font-bold text-white">{t("brand")}</p>
        <p className="text-[11.5px] text-[var(--adm-side-label-dim)]">{t("panel")}</p>
      </div>
    </div>
  );
}

function NavList({ newLeads, onNavigate }: { newLeads: number; onNavigate?: () => void }) {
  const t = useTranslations("admin.nav");
  const ts = useTranslations("admin.shell");
  const locale = useLocale();
  const isActive = useActive();
  const pathname = usePathname();
  // Optimistic highlight: the clicked item lights up on pointer-down, before the route has even loaded.
  const [pending, setPending] = React.useState<string | null>(null);
  React.useEffect(() => setPending(null), [pathname]);
  React.useEffect(() => {
    if (!pending) return;
    const id = window.setTimeout(() => setPending(null), 6000);
    return () => window.clearTimeout(id);
  }, [pending]);
  const press = (href: string) => (e: React.PointerEvent) => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) setPending(href); };
  return (
    <nav aria-label={t("main")} className="space-y-5">
      {NAV_GROUPS.map((g, gi) => (
        <div key={gi}>
          {g.label && <p className="mb-1 px-3 text-xs font-semibold text-[var(--adm-side-label-dim)]">{t(g.label as never)}</p>}
          <ul className="space-y-px">
            {g.items.map(({ key, href, icon: Icon }) => {
              const active = pending ? href === pending : isActive(href);
              return (
                <li key={key}>
                  <Link href={href as never} onPointerDown={press(href)} onClick={onNavigate} aria-current={active ? "page" : undefined} className="adm-nav-item" data-active={active}>
                    <Icon className="adm-nav-icon" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{t(navKey(key) as never)}</span>
                    {key === "leads" && newLeads > 0 && (
                      <span className="adm-nav-count tabular-nums" aria-label={ts("newLeadsCount", { count: formatNumber(newLeads, locale) })}>{formatNumber(newLeads, locale)}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Footer({ email, role }: { email: string; role: "admin" | "editor" }) {
  const t = useTranslations("admin.shell");
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === "fa" ? "en" : "fa";
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2.5 px-3 pb-2">
        <span className="font-en flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold uppercase text-white">{email.charAt(0) || "?"}</span>
        <div className="min-w-0 leading-tight">
          <p className="font-en truncate text-[13px] text-white" dir="ltr" title={email}>{email}</p>
          <p className="text-xs text-[var(--adm-side-label-dim)]">{role === "admin" ? t("roleAdmin") : t("roleEditor")}</p>
        </div>
      </div>
      {/* Secondary actions: one compact icon row; names appear on hover/focus (and are the accessible labels). */}
      <div className="flex items-center justify-between gap-1 px-1.5">
        <Tooltip content={t("viewSite")} side="top" tone="light">
          <a href={locale === "fa" ? "/" : `/${locale}`} target="_blank" rel="noopener" aria-label={t("viewSite")} className="adm-side-icon"><ExternalLink className="size-[18px]" /></a>
        </Tooltip>
        <Tooltip content={<span className={other === "fa" ? "" : "font-en"}>{other === "fa" ? "فارسی" : "English"}</span>} side="top" tone="light">
          <Link href={pathname as never} locale={other} aria-label={other === "fa" ? "فارسی" : "English"} className="adm-side-icon"><Globe className="size-[18px]" /></Link>
        </Tooltip>
        <Tooltip content={t("changePassword")} side="top" tone="light">
          <Link href={"/admin/reset" as never} aria-label={t("changePassword")} className="adm-side-icon" data-active={pathname === "/admin/reset"}><KeyRound className="size-[18px]" /></Link>
        </Tooltip>
        <Tooltip content={t("signOut")} side="top" tone="light">
          <SignOutButton iconOnly label={t("signOut")} className="adm-side-icon" />
        </Tooltip>
      </div>
    </div>
  );
}

export function AdminSidebar({ email, role, newLeads }: Props) {
  const t = useTranslations("admin");
  const isActive = useActive();
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  React.useEffect(() => setOpen(false), [pathname]);
  const current = NAV_GROUPS.flatMap((g) => g.items).find((i) => isActive(i.href));

  return (
    <>
      {/* Desktop */}
      <aside className="adm-side hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 flex h-dvh flex-col">
          <div className="px-3 pb-3 pt-5"><Brand /></div>
          <div className="adm-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-2"><NavList newLeads={newLeads} /></div>
          <div className="border-t border-white/10 p-3"><Footer email={email} role={role} /></div>
        </div>
      </aside>

      {/* Mobile */}
      <header className="adm-material adm-edge sticky top-0 z-40 flex h-[52px] items-center gap-3 px-4 lg:hidden" data-scrolled="true">
        <Image src="/brand/logo.jpg" alt="" width={28} height={28} className="size-7 rounded-lg" />
        <p className="adm-headline min-w-0 flex-1 truncate">{current ? t(`nav.${navKey(current.key)}` as never) : t("shell.panel")}</p>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="adm-btn adm-btn-gray size-9 !min-h-9 !p-0" aria-label={t("shell.openMenu")}><Menu className="size-[18px]" /></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="adm-sheet-overlay fixed inset-0 z-[90]" />
            <Dialog.Content className="adm adm-side adm-sheet fixed inset-y-0 start-0 z-[95] flex w-[300px] max-w-[85vw] flex-col focus:outline-none" aria-describedby={undefined}>
              <Dialog.Title className="sr-only">{t("nav.main")}</Dialog.Title>
              <div className="flex items-center justify-between px-3 pb-3 pt-5">
                <Brand />
                <Dialog.Close className="rounded-full p-2 text-white/70 hover:bg-white/10" aria-label={t("shell.closeMenu")}><X className="size-5" /></Dialog.Close>
              </div>
              <div className="adm-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3 pt-2"><NavList newLeads={newLeads} onNavigate={() => setOpen(false)} /></div>
              <div className="border-t border-white/10 p-3"><Footer email={email} role={role} /></div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>
    </>
  );
}
