"use client";

import React from "react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useDevicePrefs } from "@/lib/settings/device-prefs";
import { SettingGroup, SettingRow } from "@/components/settings-page/SettingRows";

// SETTINGS-001 (F1 rows). R-242: nothing stored these choices, so a reload
// put the defaults back. The owner chose (2026-12-05, SETTINGS-002) to keep
// them in this browser for now; the page says so, and that nothing sends
// notifications by them yet. The old tip pointed to per-search alerts in
// History, which do not exist, so it is gone.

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

export const NOTIFICATIONS_KEY = "sefgh.settings.notifications";
const DEFAULTS = Object.fromEntries([...notificationSettings, ...deliveryMethods].map((s) => [s.id, s.defaultValue]));

export default function NotificationsTab() {
  const [settings, update] = useDevicePrefs(NOTIFICATIONS_KEY, DEFAULTS);

  const handleChange = (id, value) => {
    if (update({ [id]: value })) toast.success("Saved on this device");
    else toast.error("This browser blocks saving settings");
  };

  const rows = (items) =>
    items.map((s) => (
      <SettingRow key={s.id} title={s.title} text={s.description}>
        <Switch checked={settings[s.id]} onCheckedChange={(v) => handleChange(s.id, v)} aria-label={s.title} />
      </SettingRow>
    ));

  return (
    <div>
      <SettingGroup title="What to tell you" note="Saved in this browser only. SEFGH does not send notifications by these yet.">{rows(notificationSettings)}</SettingGroup>
      <SettingGroup title="How to reach you">{rows(deliveryMethods)}</SettingGroup>
    </div>
  );
}
