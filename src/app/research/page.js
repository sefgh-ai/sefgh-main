import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Research | SEFGH",
  description: "Research from the SEFGH team.",
  alternates: { canonical: "https://sefgh.org/research" },
};

// CONTENT-001 (owner's picks K2 Fold in and "Nothing yet"). The old page was
// three links to OpenAI's research, evaluation and safety pages, presented as
// "the work that shapes SEFGH" (R-279).
export default function ResearchPage() {
  return (
    <CompanyPage title="Research">
      <div className={styles.notice}>
        <p>
          <strong>SEFGH has no research to publish yet.</strong> Papers, evaluations or write-ups will be listed here when there are some.
        </p>
      </div>
      <p>
        To see how SEFGH works today, read the <Link href="/docs">docs</Link>.
      </p>
    </CompanyPage>
  );
}
