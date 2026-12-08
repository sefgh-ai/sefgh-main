import Link from "next/link";
import SupportPage from "@/components/site-page/SupportPage";
import { HELP_TILES } from "@/lib/support/support-view";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Help Center | SEFGH",
  description: "Support channels and resources for SEFGH users.",
  alternates: { canonical: "https://sefgh.org/help" },
};

// SUPPORT-001 (owner's pick P1): the hub of the support pages. The old
// placeholder line ("Replace with your real support flows later") is gone
// (R-268).
export default function HelpPage() {
  return (
    <SupportPage title="How can we help?">
      <p>Pick where to go. The docs and the FAQ answer most questions; Status shows whether something is down.</p>
      <div className={styles.tiles}>
        {HELP_TILES.map((t) => (
          <Link key={t.href} href={t.href} className={styles.tile}>
            <b>{t.title}</b>
            <span>{t.text}</span>
          </Link>
        ))}
      </div>
    </SupportPage>
  );
}
