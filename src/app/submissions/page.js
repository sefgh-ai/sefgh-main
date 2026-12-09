import SubmissionsView from "@/components/submissions-page/SubmissionsView";
import { commitFontClassName } from "@/lib/fonts/commit";

export const metadata = {
  title: "Submissions | SEFGH",
  robots: { index: false },
};

// Submissions (SUBMISSIONS-001): the redesigned page on the owner's pick U1
// (inline form). A server component so the shared Commit fonts load here;
// everything else is in SubmissionsView.
export default function SubmissionsPage() {
  return <SubmissionsView fontClassName={commitFontClassName} />;
}
