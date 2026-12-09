import SitePage from "@/components/site-page/SitePage";
import { SUPPORT_LEGAL, SUPPORT_PAGES } from "@/lib/support/support-view";

/**
 * The support pages (SUPPORT-001) on the owner's pick P1 Support rail: the
 * static pages' shell with every support page in the rail, the current one
 * marked, then the page's own sections and the main legal pages.
 */
export default function SupportPage({ title, details = "Support", children }) {
  return (
    <SitePage title={title} details={details} before={[{ label: "Support", links: SUPPORT_PAGES }]} after={[{ label: "Legal", links: SUPPORT_LEGAL }]}>
      {children}
    </SitePage>
  );
}
