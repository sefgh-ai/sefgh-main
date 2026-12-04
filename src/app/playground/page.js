import PlaygroundView from "@/components/playground-page/PlaygroundView";
import { commitFontClassName } from "@/lib/fonts/commit";

// API Playground (PLAYGROUND-001): the redesigned page on the owner's picks
// L1 (console) and T1 (split request tester). A server component so the
// shared Commit fonts load here; everything else is in PlaygroundView. The
// section components in src/components/playground/ keep their data code.
export default function PlaygroundPage() {
  return <PlaygroundView fontClassName={commitFontClassName} />;
}
