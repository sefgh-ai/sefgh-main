"use client";

import { usePathname } from "next/navigation";
import SitePage from "@/components/site-page/SitePage";
import { LEGAL_PAGES, legalDetails } from "@/lib/legal/legal-view";

/**
 * The legal pages (LEGAL-001) on the owner's pick D1: the static pages' shell
 * with the policy's own sections in the rail and the other policies below
 * them. Each page passes its own policy as children, word for word.
 */
export default function LegalDocument({ title, effective, updated, children }) {
  const pathname = usePathname();
  const others = LEGAL_PAGES.filter((p) => p.href !== pathname);
  return (
    <SitePage title={title} details={legalDetails({ effective, updated })} after={[{ label: "Other policies", links: others }]}>
      {children}
    </SitePage>
  );
}
