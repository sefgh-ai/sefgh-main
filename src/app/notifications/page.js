import ErrorBoundary from "@/components/shared/ErrorBoundary";
import NotificationsView from "@/components/notifications-page/NotificationsView";
import { commitFontClassName } from "@/lib/fonts/commit";

// Notifications (NOTIFICATIONS-001): the redesigned page on the owner's picks
// N2 (single list) and B2 (no selection). A server component so the shared
// Commit fonts load here; the old page's ErrorBoundary is kept. The old
// sidebar, top bar, mobile header and list components stay in the repo until
// the redesign clean-up.
export default function NotificationsPage() {
  return (
    <ErrorBoundary>
      <NotificationsView fontClassName={commitFontClassName} />
    </ErrorBoundary>
  );
}
