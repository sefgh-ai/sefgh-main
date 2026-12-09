"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CaretDownIcon } from "@phosphor-icons/react";
import { LandingNav } from "@/components/landing/LandingHero";
import LandingFooter from "@/components/landing/LandingFooter";
import { commitFontClassName } from "@/lib/fonts/commit";
import { sectionIds } from "@/lib/legal/legal-view";
import landing from "@/components/landing/landing.module.css";
import styles from "./site-page.module.css";

/**
 * The static pages' shell: the legal pages (LEGAL-001, pick D1) and the
 * support pages (SUPPORT-001, pick P1). The landing page's nav and footer, a
 * sticky rail on the left and the page on the right. The rail holds link
 * groups (`before` and `after` the "On this page" list) and, when the page
 * has two or more <h2> sections, that list, which marks the section being
 * read. Every <h2> gets an anchor (#information-we-collect). On phones the
 * contents fold into a menu above the page and the links become chips below.
 *
 * A group is { label, links: [{ href, label }] }; the link to the page being
 * shown is marked aria-current="page". `lead` is drawn under the title and
 * outside the document styles, for components that style themselves (the
 * pricing plans).
 */
export default function SitePage({ title, details, before = [], after = [], lead, children }) {
  const pathname = usePathname();
  const doc = useRef(null);
  const [sections, setSections] = useState([]);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const headings = [...(doc.current?.querySelectorAll("h2") ?? [])];
    const ids = sectionIds(headings.map((h) => h.textContent.trim()));
    headings.forEach((h, i) => {
      if (!h.id) h.id = ids[i];
    });
    // The rail is read from the page's own headings once they are in the
    // page; the next frame keeps that out of the effect's synchronous pass.
    const frame = requestAnimationFrame(() => {
      setSections(headings.map((h) => ({ id: h.id, title: h.textContent.trim() })));
      if (window.location.hash) document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
    });

    // The section whose heading most recently crossed the top third is "current".
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "0px 0px -66% 0px" },
    );
    headings.forEach((h) => observer.observe(h));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  // A one-section page (Code of Conduct) needs no contents list.
  const showContents = sections.length > 1;
  const sectionLinks = sections.map((s) => (
    <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "location" : undefined} onClick={() => setActive(s.id)}>
      {s.title}
    </a>
  ));
  const label = `mb-3 text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${landing.mono}`;
  const group = (g, i) => (
    <div key={g.label} className={i > 0 ? "mt-8" : undefined}>
      <p className={label}>{g.label}</p>
      <nav aria-label={g.label}>
        {g.links.map((l) => (
          <Link key={l.href} href={l.href} aria-current={l.href === pathname ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
  const rail = [
    ...before.map((g) => ({ kind: "group", g })),
    ...(showContents ? [{ kind: "contents" }] : []),
    ...after.map((g) => ({ kind: "group", g })),
  ];
  const chips = [...before, ...after].flatMap((g) => g.links).filter((l) => l.href !== pathname);

  return (
    <main className={`dark relative min-h-screen shrink-0 overflow-x-clip ${landing.root} ${commitFontClassName}`}>
      <LandingNav />

      <div className="mx-auto flex w-full max-w-[1080px] gap-12 px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pt-12 xl:gap-16 xl:px-0">
        <aside className="hidden w-[250px] flex-none lg:block" aria-label="Pages and sections">
          <div className={styles.rail}>
            {rail.map((item, i) =>
              item.kind === "contents" ? (
                <div key="contents" className={i > 0 ? "mt-8" : undefined}>
                  <p className={label}>On this page</p>
                  <nav aria-label="On this page">{sectionLinks}</nav>
                </div>
              ) : (
                group(item.g, i)
              ),
            )}
          </div>
        </aside>

        <article className="min-w-0 max-w-[760px] flex-1">
          {details && <p className={`text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${landing.mono}`}>{details}</p>}
          <h1 className={`mt-3 text-[32px] font-bold leading-tight tracking-[-0.035em] sm:text-[40px] ${landing.display}`}>{title}</h1>

          {/* Phones and tablets: the contents fold into a menu above the page. */}
          {showContents && (
            <details className={`${styles.toc} mt-6 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-surface)] lg:hidden`}>
              <summary className={`flex items-center justify-between px-4 py-3 text-sm font-semibold ${landing.focusRing}`}>
                On this page <CaretDownIcon className="h-4 w-4 text-[var(--l-muted)]" aria-hidden="true" />
              </summary>
              <nav className={`${styles.rail} static px-2 pb-3`}>{sectionLinks}</nav>
            </details>
          )}

          {lead && <div className="mt-8">{lead}</div>}

          <div ref={doc} className={`${styles.doc} mt-10`}>
            {children}
          </div>

          {chips.length > 0 && (
            <nav aria-label="More pages" className="mt-14 flex flex-wrap gap-2 border-t border-[var(--l-line)] pt-6 lg:hidden">
              {chips.map((p) => (
                <Link key={p.href} href={p.href} className={`rounded-full border border-[var(--l-line)] px-3 py-1.5 text-[13px] text-[var(--l-muted)] hover:text-[var(--l-ink)] ${landing.focusRing}`}>
                  {p.label}
                </Link>
              ))}
            </nav>
          )}
        </article>
      </div>

      <LandingFooter />
    </main>
  );
}
