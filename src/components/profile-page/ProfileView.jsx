"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useAuthGuard } from "@/hooks/useAuthGuard";
import { useProfileData } from "@/hooks/profile/useProfileData";
import { ActivityLogger } from "@/lib/activity-logger";
import { profileChanged, profileInitials } from "@/lib/profile/profile-view";
import HomeShell from "@/components/home/HomeShell";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import ProfileCover from "./ProfileCover";
import ProfileAccount from "./ProfileAccount";
import ProfileActivity from "./ProfileActivity";
import ProfileDetails from "./ProfileDetails";
import styles from "@/components/home/home.module.css";

/**
 * Profile (/profile, PROFILE-001) on the owner's picks P1, E2, A1, U1, L2:
 * the cover header across the top, then two columns, account on the left
 * and activity over the details form on the right. Data and saving are the
 * old page's (useProfileData, /api/upload-avatar, /api/activity).
 */
export default function ProfileView({ fontClassName = "" }) {
  const { user, refreshUser } = useAuth();
  const { isReady } = useAuthGuard();
  const { profile, formData, loading, updateProfile, updateFormData, handleAvatarUpload } = useProfileData(user, refreshUser);
  const detailsRef = useRef(null);
  // What is saved: the profile as loaded, or the values of the last save.
  const [savedOverride, setSavedOverride] = useState(null);
  const saved = savedOverride ?? (profile ? { fullName: profile.full_name || "", bio: profile.bio || "", website: profile.website || "" } : null);
  const changed = profileChanged(formData, saved);

  useEffect(() => {
    if (user) ActivityLogger.profileView();
  }, [user]);

  const save = async () => {
    const ok = await updateProfile(formData);
    if (ok) setSavedOverride({ fullName: formData.fullName, bio: formData.bio, website: formData.website });
  };
  const discard = () => {
    if (!saved) return;
    for (const field of ["fullName", "bio", "website"]) updateFormData(field, saved[field]);
  };
  const editProfile = () => {
    detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    detailsRef.current?.querySelector("input")?.focus({ preventScroll: true });
  };

  const name = user?.user_metadata?.full_name || saved?.fullName || "";
  const avatarUrl = formData.avatarUrl || user?.user_metadata?.avatar_url || null;

  return (
    <div className={`dark min-h-screen shrink-0 ${styles.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Profile">
        {!isReady ? (
          <div className="mx-auto w-full max-w-[1240px] px-4 pt-7 sm:px-8" aria-busy="true">
            <div className={`${styles.card} h-56 animate-pulse`} />
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-5 px-4 pb-28 pt-6 sm:px-8 md:pb-12 lg:px-10">
            <ProfileCover
              user={user}
              name={name}
              bio={saved?.bio ?? ""}
              website={saved?.website ?? ""}
              avatarUrl={avatarUrl}
              initials={profileInitials(name, user?.email)}
              onAvatarUploaded={handleAvatarUpload}
              onEdit={editProfile}
            />
            <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
              <ProfileAccount user={user} />
              <div className="flex min-w-0 flex-col gap-5">
                <ProfileActivity />
                <ProfileDetails ref={detailsRef} form={formData} onChange={updateFormData} changed={changed} saving={loading} onSave={save} onDiscard={discard} />
              </div>
            </div>
          </div>
        )}
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}
