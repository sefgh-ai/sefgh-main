import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "SEFGH for teams | SEFGH",
  description: "How teams can use SEFGH to find and evaluate open source projects.",
  alternates: { canonical: "https://sefgh.org/business" },
};

const useCases = [
  ["Developer teams", "Help your developers find the right libraries and tools faster."],
  ["Open source programs", "Discover open source projects relevant to your organization's tech stack."],
  ["Tech due diligence", "Look into the open source projects a technology stack depends on, and ask Scout to explain and compare them."],
];

// COMPANY-001 (owner's pick C1; "Remove what isn't real"). The old page sold
// Startup, Team and Enterprise plans, "SOC 2 compliant" security, dedicated
// account managers, "globally distributed infrastructure" and "reducing
// research time by up to 70%", none of which exists (R-272). What stays is
// how a team can use SEFGH today.
export default function BusinessPage() {
  return (
    <CompanyPage title="SEFGH for teams">
      <p>SEFGH helps teams discover, evaluate and adopt open source projects, so they can make better technology decisions.</p>
      <div className={styles.notice}>
        <p>
          <strong>There are no enterprise plans yet.</strong> Teams can use SEFGH as it is today; see <Link href="/pricing">Pricing</Link>.
        </p>
      </div>
      <section>
        <h2>How teams use SEFGH</h2>
        {useCases.map(([title, text]) => (
          <div key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </section>
      <section>
        <h2>Get started</h2>
        <p>
          <Link href="/search">Search for a project</Link> or read <Link href="/docs">how SEFGH works</Link>.
        </p>
      </section>
    </CompanyPage>
  );
}
