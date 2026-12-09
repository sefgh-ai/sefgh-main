import Link from "next/link";
import SupportPage from "@/components/site-page/SupportPage";

export const metadata = {
  title: "Documentation | SEFGH",
  description: "Getting started guides, concepts, and integration steps for SEFGH.",
  alternates: { canonical: "https://sefgh.org/docs" },
};

// SUPPORT-001 (owner's pick P1). The old page was a list of links to anchors
// that did not exist (/docs#quickstart, /api-reference#auth, …) and a note
// to "replace this stub content" (R-269). This version describes what each
// part of the app does today, and every link goes to a real page or section.
export default function DocsPage() {
  return (
    <SupportPage title="SEFGH docs">
      <p>SEFGH helps you find open-source code on GitHub. These pages explain each part of the app; the <Link href="/faq">FAQ</Link> has short answers.</p>
      <section>
        <h2>Search</h2>
        <p>Describe what you need in plain words on the <Link href="/search">search page</Link>. SEFGH searches public GitHub repositories and shows each result with its description, language and stars. Open a result to see the repository&apos;s details.</p>
      </section>
      <section>
        <h2>Chat with Scout</h2>
        <p><Link href="/chat">Scout</Link> is SEFGH&apos;s chat assistant. Ask it to find repositories for a task, compare them or explain what a project does. Scout&apos;s answers come from an AI model and can be wrong, so check the repositories it suggests.</p>
      </section>
      <section>
        <h2>Share a conversation</h2>
        <p>Use Share in a chat to make a link to a copy of the conversation as it is now. Anyone with the link can read the copy and continue it in their own chat. You can stop sharing at any time, and the link stops working.</p>
      </section>
      <section>
        <h2>Trending</h2>
        <p><Link href="/trending">Trending</Link> shows repositories and developers that are popular on GitHub right now, and can be filtered by language.</p>
      </section>
      <section>
        <h2>Starred and history</h2>
        <p>When you are signed in, <Link href="/starred">Starred</Link> keeps the repositories you save, and <Link href="/history">History</Link> keeps your past searches and chats.</p>
      </section>
      <section>
        <h2>API and the playground</h2>
        <p>The <Link href="/api-reference">API reference</Link> describes personal API keys and the repository search endpoint, and says whether they are available yet. The <Link href="/playground">playground</Link> is where signed-in users manage keys and try requests.</p>
      </section>
    </SupportPage>
  );
}
