"use client";

import * as React from "react";
import { ChevronLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";

/**
 * Sticky translucent toolbar + large title + one-line purpose.
 * The small title fades into the toolbar once the large one has scrolled away.
 */
export function PageHeader({ title, subtitle, actions, back, sub }: { title: string; subtitle?: string; actions?: React.ReactNode; sub?: React.ReactNode; back?: { href: string; label: string } }) {
  const bare = !back && !actions;
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const on = () => setScrolled(window.scrollY > 48);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <>
      {/* With no back link/actions the bar has no height of its own: it floats over the content once the large title scrolls away. */}
      <div data-scrolled={scrolled} className={`adm-toolbar sticky z-30 ${bare ? "h-0" : "adm-material adm-edge"}`}>
        <div
          className={bare ? "adm-material adm-edge absolute inset-x-0 top-0 transition-opacity duration-200" : undefined}
          data-scrolled={bare ? scrolled : undefined}
          style={bare ? { opacity: scrolled ? 1 : 0, pointerEvents: scrolled ? "auto" : "none" } : undefined}
        >
          <div className="mx-auto flex h-14 max-w-[960px] items-center gap-3 px-4 md:px-8">
            {back && (
              <Link href={back.href as never} className="adm-btn adm-btn-plain -ms-2 px-2"><ChevronLeft className="size-[18px] rtl:-scale-x-100" />{back.label}</Link>
            )}
            <p aria-hidden={!scrolled} className="adm-headline min-w-0 flex-1 truncate transition-opacity duration-200" style={{ opacity: bare || scrolled ? 1 : 0 }}>{title}</p>
            <div className="ms-auto flex shrink-0 items-center gap-2">{actions}</div>
          </div>
          {sub && !bare && <div className="mx-auto max-w-[960px] px-4 md:px-8">{sub}</div>}
        </div>
      </div>
      <header className={`mx-auto max-w-[960px] px-4 pb-5 md:px-8 ${bare ? "pt-8" : "pt-3"}`}>
        <h1 className="adm-large-title">{title}</h1>
        {subtitle && <p className="adm-callout mt-1.5 max-w-xl">{subtitle}</p>}
      </header>
    </>
  );
}

/** Centered content column that sits under a PageHeader. */
export function PageBody({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[960px] space-y-8 px-4 pb-24 md:px-8">{children}</div>;
}
