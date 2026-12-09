import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Careers | SEFGH",
  description: "Jobs at SEFGH.",
  alternates: { canonical: "https://sefgh.org/careers" },
};

// COMPANY-001 (owner's pick C1; "Remove what isn't real"). The old page
// listed five openings with salaries ($80K–$200K), benefits such as health
// insurance and a learning budget, "used by thousands of developers", and an
// application address on the discontinued domain (R-271). None of it was
// real, so the page says there are no open roles.
export default function CareersPage() {
  return (
    <CompanyPage title="Careers">
      <div className={styles.notice}>
        <p>
          <strong>There are no open roles right now.</strong> When SEFGH is hiring, the roles will be listed on this page.
        </p>
      </div>
      <p>
        Meanwhile, the best way to get involved is to use SEFGH and tell us what to improve on the <Link href="/forum">forum</Link>.
      </p>
    </CompanyPage>
  );
}
