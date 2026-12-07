"use client";

import React from "react";
import { CheckIcon } from "@phosphor-icons/react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { useTheme } from "next-themes";
import { useDevicePrefs } from "@/lib/settings/device-prefs";
import { SettingGroup, SettingRow, settingStyles as s } from "@/components/settings-page/SettingRows";

/**
 * Personalize (SETTINGS-002, F1 rows). R-251: the old "Save preferences"
 * only showed a toast and stored nothing. The owner chose (2026-12-05) to
 * keep these in this browser for now; they save as they change, and the
 * page says that nothing uses them yet. Theme is real (next-themes).
 */

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "es", label: "Spanish" },
  { value: "fr", label: "French" },
  { value: "de", label: "German" },
  { value: "zh", label: "Chinese" },
  { value: "ja", label: "Japanese" },
  { value: "hi", label: "Hindi" },
  { value: "te", label: "Telugu" },
];

const PROGRAMMING_LANGUAGES = ["JavaScript", "TypeScript", "Python", "Java", "Go", "Rust", "C++", "Ruby", "PHP", "Swift", "Kotlin", "C#"];

const THEMES = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "system", label: "System" },
];

export const PERSONALIZE_KEY = "sefgh.settings.personalize";
const DEFAULTS = {
  language: "en",
  preferredLanguages: ["JavaScript", "TypeScript", "Python"],
  aiEnhancedSearch: true,
  smartSuggestions: true,
  resultsPerPage: "20",
};

const selectClass =
  "h-[34px] rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-bg-deep)] px-3 text-[13px] text-[var(--l-ink)] outline-none focus:border-[var(--l-blue)]";

export default function PersonalizeTab() {
  const { theme, setTheme } = useTheme();
  const [prefs, update] = useDevicePrefs(PERSONALIZE_KEY, DEFAULTS);

  const save = (patch) => {
    if (update(patch)) toast.success("Saved on this device");
    else toast.error("This browser blocks saving settings");
  };

  const toggleLanguage = (lang) => {
    const list = prefs.preferredLanguages;
    save({ preferredLanguages: list.includes(lang) ? list.filter((l) => l !== lang) : [...list, lang] });
  };

  return (
    <div>
      <SettingGroup title="Appearance" note="The redesigned pages are always dark; Light and System change the pages that are not redesigned yet.">
        <SettingRow title="Theme">
          <div className="flex gap-1.5" role="group" aria-label="Theme">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                aria-pressed={theme === t.id}
                className={`${s.action} ${theme === t.id ? "border-[rgba(63,185,80,0.55)] bg-[rgba(63,185,80,0.1)]" : ""}`}
              >
                {theme === t.id && <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                {t.label}
              </button>
            ))}
          </div>
        </SettingRow>
      </SettingGroup>

      <SettingGroup title="Language and search" note="Saved in this browser only. SEFGH does not use these yet.">
        <SettingRow title="Display language" text="The language for SEFGH's own words. The app is in English for now.">
          <select
            aria-label="Display language"
            value={prefs.language}
            onChange={(e) => save({ language: e.target.value })}
            className={selectClass}
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
        </SettingRow>
        <SettingRow
          title="Preferred programming languages"
          text={
            <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Preferred programming languages">
              {PROGRAMMING_LANGUAGES.map((lang) => {
                const on = prefs.preferredLanguages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleLanguage(lang)}
                    aria-pressed={on}
                    className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs ${on ? "border-[rgba(63,185,80,0.55)] bg-[rgba(63,185,80,0.1)] text-[var(--l-ink)]" : "border-[var(--l-line)] text-[var(--l-muted)]"}`}
                  >
                    {on && <CheckIcon className="h-3 w-3" aria-hidden="true" />}
                    {lang}
                  </button>
                );
              })}
            </div>
          }
        />
        <SettingRow title="Results per page">
          <select
            aria-label="Results per page"
            value={prefs.resultsPerPage}
            onChange={(e) => save({ resultsPerPage: e.target.value })}
            className={selectClass}
          >
            {["10", "20", "50", "100"].map((n) => (
              <option key={n} value={n}>{n} results</option>
            ))}
          </select>
        </SettingRow>
        <SettingRow title="AI-enhanced search" text="Use natural language to find repositories.">
          <Switch checked={prefs.aiEnhancedSearch} onCheckedChange={(v) => save({ aiEnhancedSearch: v })} aria-label="AI-enhanced search" />
        </SettingRow>
        <SettingRow title="Smart suggestions" text="Personalised repository recommendations.">
          <Switch checked={prefs.smartSuggestions} onCheckedChange={(v) => save({ smartSuggestions: v })} aria-label="Smart suggestions" />
        </SettingRow>
      </SettingGroup>
    </div>
  );
}
