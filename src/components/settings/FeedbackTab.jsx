"use client";

import React from "react";
import Link from "next/link";
import { SettingGroup, SettingRow, settingStyles as s } from "@/components/settings-page/SettingRows";

/**
 * Feedback (SETTINGS-002). R-248: the old form waited 1.5 seconds, thanked
 * the person and threw away what they wrote and attached; nothing receives
 * feedback anywhere (the /feedback and /contact pages fake their sends too,
 * and the old support address was on the discontinued domain, R-291). The owner chose
 * "coming soon" for now (2026-12-05). The old form's fields and the plan to
 * give it somewhere to go are in docs/plans/settings-backend-gaps.md.
 */
export default function FeedbackTab() {
  return (
    <div>
      <SettingGroup title="Send feedback">
        <SettingRow
          title="Coming soon"
          text="You will be able to report a bug, ask for a feature, ask a question or tell us what you think, with screenshots. Nothing is sent from here yet, so nothing you write can get lost."
        >
          <span className={`${s.badge} ${s.badgeMuted}`}>Coming soon</span>
        </SettingRow>
        <SettingRow title="Something broken right now?" text="Check whether SEFGH is up on the Status page.">
          <Link href="/status" className={s.action}>
            Status
          </Link>
        </SettingRow>
      </SettingGroup>
    </div>
  );
}
