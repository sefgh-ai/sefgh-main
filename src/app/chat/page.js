import ChatView from "@/components/chat-page/ChatView";
import ErrorBoundary from "@/components/shared/ErrorBoundary";
import { commitFontClassName } from "@/lib/fonts/commit";

// AI Chat (CHAT-001): the redesigned page on the owner's picks C1, W1, M2,
// R2, I2, S1. A server component so the shared Commit fonts load here;
// everything else is in ChatView. The old ChatSidebar / ChatHeader /
// MessageList / ChatInput components stay until the redesign clean-up.
export default function ChatPage() {
  return (
    <ErrorBoundary>
      <ChatView fontClassName={commitFontClassName} />
    </ErrorBoundary>
  );
}
