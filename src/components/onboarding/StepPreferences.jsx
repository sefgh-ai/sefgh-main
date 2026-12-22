"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveStepPreferences } from "@/lib/supabase/onboarding";
import { toast } from "sonner";
import { ConfettiIcon, BellIcon, BellRingingIcon, CalendarCheckIcon, BellSlashIcon } from "@phosphor-icons/react";
import { ChoiceCard, StepLabel, StepMessage, StepNav } from "./OnboardingParts";
import { useLanguage } from "@/contexts/LanguageContext";

const notificationOptions = [
  {
    value: "all",
    label: "All Notifications",
    icon: BellRingingIcon,
    description: "Get notified about everything",
  },
  {
    value: "important",
    label: "Important Only",
    icon: BellIcon,
    description: "Only critical updates and mentions",
  },
  {
    value: "digest",
    label: "Daily Digest",
    icon: CalendarCheckIcon,
    description: "One summary email per day",
  },
  {
    value: "none",
    label: "No Notifications",
    icon: BellSlashIcon,
    description: "Turn off all notifications",
  },
];

export function StepPreferences({ userId, onComplete, onBack }) {
  const { languages, locale } = useLanguage();
  const [notificationPref, setNotificationPref] = useState("important");
  const [selectedLanguage, setSelectedLanguage] = useState(locale || "en");
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    setLoading(true);
    try {
      await saveStepPreferences(userId, notificationPref, selectedLanguage);

      // Trigger confetti or celebration animation here if you want
      onComplete();
    } catch (error) {
      console.error("Error saving preferences:", error);
      toast.error("Failed to save preferences");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <StepMessage note="You can change these anytime in settings">
        Almost done! 🎉 Let&apos;s set up your preferences
      </StepMessage>

      {/* Notification preferences */}
      <div className="space-y-3">
        <StepLabel>Notification Preferences</StepLabel>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3" role="group" aria-label="Notification Preferences">
          {notificationOptions.map((option) => (
            <ChoiceCard
              key={option.value}
              selected={notificationPref === option.value}
              onSelect={() => setNotificationPref(option.value)}
              icon={option.icon}
              label={option.label}
              description={option.description}
            />
          ))}
        </div>
      </div>

      {/* Language preference */}
      <div className="space-y-3">
        <StepLabel>Preferred Language</StepLabel>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Preferred Language">
          {languages.map((lang) => (
            <ChoiceCard
              key={lang.code}
              compact
              selected={selectedLanguage === lang.code}
              onSelect={() => setSelectedLanguage(lang.code)}
              label={lang.name}
            />
          ))}
        </div>
      </div>

      {/* Summary card */}
      <div className="flex items-start gap-3 rounded-[var(--matte-r-control)] bg-matte-surface p-3 sm:p-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-matte-sage-tint text-matte-sage" aria-hidden="true">
          <ConfettiIcon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-matte-ink">
            You&apos;re all set! 🚀
          </h4>
          <p className="mt-0.5 text-xs text-matte-text">
            Your personalized SEFGH experience is ready. Let&apos;s find some
            amazing repositories!
          </p>
        </div>
      </div>

      <StepNav onBack={onBack}>
        <Button onClick={handleComplete} disabled={loading} aria-busy={loading}>
          {loading ? "Setting up..." : "Complete Setup"}
        </Button>
      </StepNav>
    </div>
  );
}
