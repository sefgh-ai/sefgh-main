import SitePage from "@/components/site-page/SitePage";
import { COMPANY_PAGES } from "@/lib/company/company-view";
import { SUPPORT_LEGAL } from "@/lib/support/support-view";

/**
 * The company pages (COMPANY-001) on the owner's pick C1 Company rail: the
 * static pages' shell with every company page in the rail, the current one
 * marked, then the page's own sections and the main legal pages.
 */
export default function CompanyPage({ title, details = "Company", lead, children }) {
  return (
    <SitePage title={title} details={details} before={[{ label: "Company", links: COMPANY_PAGES }]} after={[{ label: "Legal", links: SUPPORT_LEGAL }]} lead={lead}>
      {children}
    </SitePage>
  );
}
