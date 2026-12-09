import StarredView from "@/components/library-page/StarredView";
import { commitFontClassName } from "@/lib/fonts/commit";

// Starred (STARRED-HISTORY-001): the redesigned page on the owner's pick S1
// (rows). A server component so the shared Commit fonts load here;
// everything else is in StarredView.
export default function StarredPage() {
  return <StarredView fontClassName={commitFontClassName} />;
}
