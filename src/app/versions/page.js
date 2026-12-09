import CompanyPage from "@/components/site-page/CompanyPage";
import { CHANGELOG } from "@/lib/company/company-view";

export const metadata = {
  title: "Changelog | SEFGH",
  description: "What has changed in SEFGH, month by month.",
  alternates: { canonical: "https://sefgh.org/versions" },
};

// COMPANY-001 (owner's pick C1; "Remove what isn't real"). The old page
// listed releases 1.0 "Genesis" (September 2024) to 3.0 "Nova" with "GPT-4
// integration", a 2026 roadmap, and an email sign-up that did nothing
// (R-273). This changelog is written from the project's Git history.
export default function VersionsPage() {
  return (
    <CompanyPage title="Changelog">
      <p>What has changed in SEFGH, newest first. The record starts in September 2026, the first month in the project&apos;s repository.</p>
      {CHANGELOG.map(({ month, items }) => (
        <section key={month}>
          <h2>{month}</h2>
          <ul>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </CompanyPage>
  );
}
