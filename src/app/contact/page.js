import Link from "next/link";
import SupportPage from "@/components/site-page/SupportPage";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Contact | SEFGH",
  description: "How to reach the SEFGH team.",
  alternates: { canonical: "https://sefgh.org/contact" },
};

/**
 * SUPPORT-001 (owner, 2026-12-08: "No form for now", R-248). The old page
 * had a form that waited a second, said "Message sent!" and threw the
 * message away, an address on the discontinued domain, and support hours
 * and response times nobody had promised. Until POST /api/feedback exists
 * the page says plainly that messages cannot be sent from the site.
 */
export default function ContactPage() {
  return (
    <SupportPage title="Contact us">
      <div className={styles.notice}>
        <p>
          <strong>Messages cannot be sent from the site yet.</strong> We are setting up a way to reach the team that delivers every message. This page will show it when it is ready.
        </p>
      </div>
      <section>
        <h2>Until then</h2>
        <ul>
          <li>The <Link href="/faq">FAQ</Link> and the <Link href="/docs">docs</Link> answer the most common questions.</li>
          <li><Link href="/status">Status</Link> shows whether SEFGH is answering, if something seems broken.</li>
          <li>The <Link href="/forum">forum</Link> is the place to ask other people who use SEFGH.</li>
        </ul>
      </section>
    </SupportPage>
  );
}
