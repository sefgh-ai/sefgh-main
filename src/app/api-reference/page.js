import Link from "next/link";
import SupportPage from "@/components/site-page/SupportPage";
import { SITE_URL } from "@/lib/site/public-pages";

export const metadata = {
  title: "API Reference | SEFGH",
  description: "Personal API keys and public repository search.",
  alternates: { canonical: "/api-reference" },
};
const available = process.env.NEXT_PUBLIC_SEFGH_KEYS_V1 === '1';

// SUPPORT-001 (owner's pick P1): the same words as before in the support
// shell; each part is a section, so the rail lists them.
export default function ApiReferencePage() {
  return (
    <SupportPage title="SEFGH API reference">
      <p>Personal keys provide read access to public GitHub repository search.</p>
      {!available ? (
        <section>
          <h2>The new API is not available yet</h2>
          <p>API key access will be announced when it is ready. Existing playground keys cannot be used with the new API.</p>
        </section>
      ) : (
        <>
          <section>
            <h2>Create and protect a key</h2>
            <p><Link href="/playground">Open the playground</Link> while signed in to create, list or revoke your keys. Save a new key when it appears: it is shown once and cannot be retrieved later.</p>
            <p>Each key allows public repository search only. It cannot access private repositories, chat or your account data. Keep it on your server, outside source control. Use HTTPS.</p>
            <p>Keys expire and can be revoked. A revoked or expired key no longer works. If you lose a key, revoke it and create a replacement.</p>
          </section>
          <section>
            <h2>GET /api/v1/search</h2>
            <p>Send a repository query in the <code>q</code> parameter and your key in the <code>Authorization: Bearer</code> header. Responses use <code>total_count</code> and <code>items</code>.</p>
            <pre><code>{`curl --get ${SITE_URL}/api/v1/search --data-urlencode "q=Go HTTP server" --header "Authorization: Bearer $SEFGH_API_KEY"`}</code></pre>
            <p>The playground can test this endpoint with a pasted key. Tests count toward your quota. Quotas and key availability depend on your account; this page does not promise an unlimited allowance.</p>
            <dl><div><dt>401</dt><dd>Check that your API key is complete, active and unexpired.</dd></div><div><dt>429</dt><dd>Your quota has been reached. Wait before trying again.</dd></div><div><dt>503 or 404</dt><dd>The key service is unavailable. Creation may be unconfirmed: refresh the metadata list and revoke unexpected keys before trying again.</dd></div></dl>
          </section>
        </>
      )}
      <p><Link href="/playground">Back to playground</Link></p>
    </SupportPage>
  );
}
