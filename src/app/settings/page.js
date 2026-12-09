import { Suspense } from "react";
import SettingsView from "@/components/settings-page/SettingsView";
import { commitFontClassName } from "@/lib/fonts/commit";

// Settings (SETTINGS-001): the redesigned page on the owner's picks G1
// (console) and F1 (rows). A server component so the shared Commit fonts
// load here. SettingsView reads ?tab=, so it renders inside Suspense, as the
// old page did.
export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsView fontClassName={commitFontClassName} />
    </Suspense>
  );
}
