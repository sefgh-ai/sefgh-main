import SharedChatView from "@/components/shared-chat/SharedChatView";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
import { commitFontClassName } from "@/lib/fonts/commit";

// The shared-chat page (SHARED-001, the owner's picks V1 Reader and S2 one
// Share button). A server component so the shared Commit fonts load here;
// the data is read in the browser, as before, so the owner's bearer still
// reaches Go for a private link.
export const metadata = {
  title: "Shared conversation · SEFGH",
};

export default async function SharedChatPage({ params }) {
  const { token } = await params;
  return (
    <ErrorBoundary>
      <SharedChatView token={token} fontClassName={commitFontClassName} />
    </ErrorBoundary>
  );
}
