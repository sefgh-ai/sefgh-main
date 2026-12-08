import SupportPage from "@/components/site-page/SupportPage";
import { CHECK_LABELS, checkState, checkedAt } from "@/lib/support/support-view";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Status | SEFGH",
  description: "Live checks of SEFGH and the services it runs on.",
  alternates: { canonical: "https://sefgh.org/status" },
};

// Checked on every visit, never cached: a status page must not show an old answer.
export const dynamic = "force-dynamic";

/**
 * SUPPORT-001 (owner, 2026-12-08: "Live checks only", R-216). The old page
 * showed uptime, latency, request counts and incidents written into the
 * page; nothing was measured. This one shows only what it checks when it
 * loads (the Go API's /healthz) and links to the status pages of the
 * services SEFGH depends on.
 */
async function checkApi() {
  const origin = (process.env.SEFGH_GO_API_URL || "").replace(/\/+$/, "");
  if (!origin) return { state: checkState({ configured: false }) };
  const started = Date.now();
  try {
    const res = await fetch(`${origin}/healthz`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    return { state: checkState({ ok: res.ok }), ms: Date.now() - started };
  } catch (error) {
    return { state: checkState({ error }) };
  }
}

function Check({ state, name, children }) {
  return (
    <div className={styles.check}>
      <span className={`${styles.dot} ${styles[state]}`} aria-hidden="true" />
      <div>
        <p style={{ marginBottom: 2 }}>
          <strong>{name}</strong> · {CHECK_LABELS[state]}
        </p>
        <p style={{ marginBottom: 0 }}>{children}</p>
      </div>
    </div>
  );
}

export default async function StatusPage() {
  const api = await checkApi();
  return (
    <SupportPage title="SEFGH status" details={`Support · Checked ${checkedAt(new Date())}`}>
      <p>These checks run each time this page loads. Reload it to check again.</p>
      <section>
        <h2>SEFGH</h2>
        <div className={styles.checks}>
          <Check state="up" name="Website">
            This page loaded, so the website is answering.
          </Check>
          <Check state={api.state} name="SEFGH API">
            {api.state === "up" && `Answered its health check in ${api.ms} ms.`}
            {api.state === "down" && "Did not answer its health check within 3 seconds, so parts of SEFGH may not work."}
            {api.state === "unknown" && "This copy of the website is not connected to the API, so it was not checked."}
          </Check>
        </div>
      </section>
      <section>
        <h2>Services SEFGH runs on</h2>
        <p>These services report their own status. If one of them has a problem, parts of SEFGH may not work.</p>
        <div className={styles.checks}>
          <Check state="unknown" name="Supabase">
            Accounts, sign-in and saved data. <a href="https://status.supabase.com" target="_blank" rel="noreferrer">Supabase status</a>
          </Check>
          <Check state="unknown" name="GitHub">
            Repository data for search and trending. <a href="https://www.githubstatus.com" target="_blank" rel="noreferrer">GitHub status</a>
          </Check>
        </div>
      </section>
    </SupportPage>
  );
}
