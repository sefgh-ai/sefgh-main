import HistoryView from "@/components/library-page/HistoryView";
import { commitFontClassName } from "@/lib/fonts/commit";

// History (STARRED-HISTORY-001): the redesigned page on the owner's pick H1
// (timeline). A server component so the shared Commit fonts load here;
// everything else is in HistoryView.
export default function HistoryPage() {
  return <HistoryView fontClassName={commitFontClassName} />;
}
