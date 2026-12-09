import ProfileView from "@/components/profile-page/ProfileView";
import { commitFontClassName } from "@/lib/fonts/commit";

// Profile (PROFILE-001): the redesigned page on the owner's picks P1, E2, A1,
// U1, L2. A server component so the shared Commit fonts load here; everything
// else is in ProfileView. The old ProfileHeader / PersonalInfoForm /
// AccountInfoCard / AvatarUpload / UsageContributionsCard components stay in
// the repo until the redesign clean-up.
export default function ProfilePage() {
  return <ProfileView fontClassName={commitFontClassName} />;
}
