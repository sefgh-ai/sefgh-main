"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CaretDownIcon } from "@phosphor-icons/react";
import { LandingNav } from "@/components/landing/LandingHero";
import LandingFooter from "@/components/landing/LandingFooter";
import { commitFontClassName } from "@/lib/fonts/commit";
import { LEGAL_PAGES, legalDetails, sectionIds } from "@/lib/legal/legal-view";
import landing from "@/components/landing/landing.module.css";
import styles from "./legal.module.css";

/**
 * The legal pages (LEGAL-001) on the owner's pick D1: the landing page's nav
 * and footer, a sticky "On this page" rail that marks the section being read
 * with the other policies below it, and the policy on the right. Each page
 * passes its own policy as children, word for word; this shell only lays it
 * out. The rail is built from the policy's own <h2> headings, which also get
 * anchors (#information-we-collect) so any section can be linked.
 */
export default function LegalDocument({ title, effective, updated, children }) {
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
    // The rail is read from the policy's own headings once they are in the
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

  const details = legalDetails({ effective, updated });
  // A one-section page (Code of Conduct) needs no contents list.
  const showContents = sections.length > 1;
  const others = LEGAL_PAGES.filter((p) => p.href !== pathname);
  const sectionLinks = sections.map((s) => (
    <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "location" : undefined} onClick={() => setActive(s.id)}>
      {s.title}
    </a>
  ));

  return (
    <main className={`dark relative min-h-screen shrink-0 overflow-x-clip ${landing.root} ${commitFontClassName}`}>
      <LandingNav />

      <div className="mx-auto flex w-full max-w-[1080px] gap-12 px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pt-12 xl:gap-16 xl:px-0">
        <aside className="hidden w-[250px] flex-none lg:block" aria-label="On this page">
          <div className={styles.rail}>
            {showContents && (
              <>
                <p className={`mb-3 text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${landing.mono}`}>On this page</p>
                <nav>{sectionLinks}</nav>
              </>
            )}
            <p className={`mb-3 mt-8 text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${landing.mono}`}>Other policies</p>
            <nav aria-label="Other policies">
              {others.map((p) => (
                <Link key={p.href} href={p.href}>{p.label}</Link>
              ))}
            </nav>
          </div>
        </aside>

        <article className="min-w-0 max-w-[720px] flex-1">
          <p className={`text-[11px] uppercase tracking-[0.06em] text-[var(--l-muted)] ${landing.mono}`}>{details}</p>
          <h1 className={`mt-3 text-[32px] font-bold leading-tight tracking-[-0.035em] sm:text-[40px] ${landing.display}`}>{title}</h1>

          {/* Phones and tablets: the rail folds into a menu above the policy. */}
          {showContents && (
            <details className={`${styles.toc} mt-6 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-surface)] lg:hidden`}>
              <summary className={`flex items-center justify-between px-4 py-3 text-sm font-semibold ${landing.focusRing}`}>
                On this page <CaretDownIcon className="h-4 w-4 text-[var(--l-muted)]" aria-hidden="true" />
              </summary>
              <nav className={`${styles.rail} static px-2 pb-3`}>{sectionLinks}</nav>
            </details>
          )}

          <div ref={doc} className={`${styles.doc} mt-10`}>
            {children}
          </div>

          <nav aria-label="Other policies" className="mt-14 flex flex-wrap gap-2 border-t border-[var(--l-line)] pt-6 lg:hidden">
            {others.map((p) => (
              <Link key={p.href} href={p.href} className={`rounded-full border border-[var(--l-line)] px-3 py-1.5 text-[13px] text-[var(--l-muted)] hover:text-[var(--l-ink)] ${landing.focusRing}`}>
                {p.label}
              </Link>
            ))}
          </nav>
        </article>
      </div>

      <LandingFooter />
    </main>
  );
}
