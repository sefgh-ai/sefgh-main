"use client";

import React, { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { SettingGroup, SettingRow } from "@/components/settings-page/SettingRows";

// SETTINGS-001 (F1 rows). The choices are still kept only in this page, as
// before: bug register R-242 records that nothing stores them, and how they
// should be stored is the owner's decision. The old tip pointed to per-search
// alerts in History, which do not exist, so it is gone.

const notificationSettings = [
  { id: "searchAlerts", title: "Search alerts", description: "Get notified when new repositories match your saved searches.", defaultValue: true },
  { id: "trendingRepos", title: "Trending repositories", description: "Weekly digest of trending GitHub repos in your preferred languages.", defaultValue: true },
  { id: "starredUpdates", title: "Starred repository updates", description: "Notifications when your starred repos have major releases or updates.", defaultValue: false },
  { id: "aiInsights", title: "AI insights", description: "Personalized recommendations based on your search patterns and interests.", defaultValue: true },
  { id: "communityUpdates", title: "Community updates", description: "News about SEFGH features, tips, and community highlights.", defaultValue: false },
  { id: "forkAlerts", title: "Fork and clone activity", description: "Track when repositories you follow are forked or gain traction.", defaultValue: false },
];

const deliveryMethods = [
  { id: "pushNotifications", title: "Push notifications", description: "Receive real-time notifications in your browser.", defaultValue: true },
  { id: "emailDigest", title: "Email digest", description: "Get a weekly summary of your notifications by email.", defaultValue: true },
];

export default function NotificationsTab() {
  const [settings, setSettings] = useState(() => {
    const initial = {};
    [...notificationSettings, ...deliveryMethods].forEach((s) => {
      initial[s.id] = s.defaultValue;
    });
    return initial;
  });

  const handleChange = (id, value) => {
    setSettings((prev) => ({ ...prev, [id]: value }));
    toast.success("Notification preference updated");
  };

  const rows = (items) =>
    items.map((s) => (
      <SettingRow key={s.id} title={s.title} text={s.description}>
        <Switch checked={settings[s.id]} onCheckedChange={(v) => handleChange(s.id, v)} aria-label={s.title} />
      </SettingRow>
    ));

  return (
    <div>
      <SettingGroup title="What to tell you">{rows(notificationSettings)}</SettingGroup>
      <SettingGroup title="How to reach you">{rows(deliveryMethods)}</SettingGroup>
    </div>
  );
}
