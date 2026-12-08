import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Blog | SEFGH",
  description: "Articles from the SEFGH team.",
  alternates: { canonical: "https://sefgh.org/blog" },
};

// CONTENT-001 (owner's picks K2 Fold in and "No posts yet"). The old page
// listed three "posts" whose "Read more" links went to /news, /trending and
// /api-reference; none was an article (R-278).
export default function BlogPage() {
  return (
    <CompanyPage title="Blog">
      <div className={styles.notice}>
        <p>
          <strong>No posts yet.</strong> When SEFGH publishes an article, it will be listed here, newest first.
        </p>
      </div>
      <p>
        Meanwhile, the <Link href="/versions">Changelog</Link> lists what has changed in SEFGH each month.
      </p>
    </CompanyPage>
  );
}
