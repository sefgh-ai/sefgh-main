import Link from "next/link";
import SupportPage from "@/components/site-page/SupportPage";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Feedback | SEFGH",
  description: "Tell the SEFGH team what to improve.",
  alternates: { canonical: "https://sefgh.org/feedback" },
};

/**
 * SUPPORT-001 (owner, 2026-12-08: "No form for now", R-248). The old form
 * waited 1.5 seconds, thanked the person and discarded the type, rating and
 * text. Settings › Feedback already says "Coming soon"; this page matches
 * it until POST /api/feedback exists.
 */
export default function FeedbackPage() {
  return (
    <SupportPage title="Send feedback">
      <div className={styles.notice}>
        <p>
          <strong>Feedback cannot be sent from the site yet.</strong> We are building a form that delivers what you write to the team. This page will have it when it is ready.
        </p>
      </div>
      <section>
        <h2>Until then</h2>
        <ul>
          <li>Share ideas and bug reports on the <Link href="/forum">forum</Link>.</li>
          <li>Check <Link href="/status">Status</Link> if something seems broken.</li>
        </ul>
      </section>
    </SupportPage>
  );
}
