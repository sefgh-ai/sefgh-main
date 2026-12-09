import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";
import { INSTALL_STEPS } from "@/lib/company/company-view";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Download | SEFGH",
  description: "SEFGH runs in your browser, and you can install it like an app.",
  alternates: { canonical: "https://sefgh.org/download" },
};

// COMPANY-001 (owner, 2026-12-08: "Say it runs in the browser"). The old page
// offered apps for macOS, Windows, Linux, iOS and Android, and every button
// linked to "#" (R-277). There are no store apps; the site has a web app
// manifest and a service worker, so browsers can install it.
export default function DownloadPage() {
  return (
    <CompanyPage title="Use SEFGH anywhere">
      <div className={styles.notice}>
        <p>
          <strong>There is nothing to download.</strong> SEFGH runs in any modern browser on a computer, tablet or phone. There are no desktop or store apps.
        </p>
      </div>
      <p>
        To start, open <Link href="/search">search</Link>. Signing in saves your stars, history and chats to your account.
      </p>
      <section>
        <h2>Install it like an app</h2>
        <p>Most browsers can install SEFGH so it opens in its own window, from your dock, Start menu or home screen.</p>
        <dl>
          {INSTALL_STEPS.map(({ platform, steps }) => (
            <div key={platform}>
              <dt>{platform}</dt>
              <dd>{steps}</dd>
            </div>
          ))}
        </dl>
        <p>The menu names differ a little between browser versions. Firefox on a computer does not install sites as apps.</p>
      </section>
    </CompanyPage>
  );
}
