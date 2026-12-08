import { ArrowSquareOutIcon } from "@phosphor-icons/react/ssr";
import SupportPage from "@/components/site-page/SupportPage";

export const metadata = {
  title: "Forum | SEFGH",
  description: "The SEFGH community on Reddit.",
  alternates: { canonical: "https://sefgh.org/forum" },
};

// SUPPORT-001 (owner's pick P1). The "Placeholder for embed" box and the
// note "Embed or link out when live" are gone (R-268); the page links to the
// community it already named.
export default function ForumPage() {
  return (
    <SupportPage title="Join the discussion">
      <p>We host conversations on Reddit. Ask questions, share what you found and tell us what to improve.</p>
      <p>
        <a href="https://www.reddit.com/r/sefgh" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2">
          Go to r/sefgh <ArrowSquareOutIcon aria-hidden="true" className="h-4 w-4" />
        </a>
      </p>
    </SupportPage>
  );
}
