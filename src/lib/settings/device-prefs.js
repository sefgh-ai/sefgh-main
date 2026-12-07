"use client";

import { useSyncExternalStore } from "react";

/**
 * Settings kept in this browser (SETTINGS-002; the owner's choice of
 * 2026-12-05 for R-242 and R-251). Nothing stored them before, so a reload
 * put the defaults back. They are saved here, per device, until server-side
 * storage is built (docs/plans/settings-backend-gaps.md). Nothing reads them
 * yet, and the page says so.
 *
 * Same shape as src/lib/consent.js: the server and the first render use the
 * defaults, the browser's own values follow.
 */
const EVENT = "sefgh-settings-change";
const cache = new Map(); // key -> { raw, value }, so the snapshot stays stable

export function readPrefs(key, defaults) {
  let raw = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    raw = null;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value;
  let value = defaults;
  if (raw) {
    try {
      value = { ...defaults, ...JSON.parse(raw) };
    } catch {
      value = defaults;
    }
  }
  cache.set(key, { raw, value });
  return value;
}

/** Saves the whole object; false when the browser blocks storage. */
export function writePrefs(key, value) {
  let saved = true;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    saved = false;
  }
  window.dispatchEvent(new Event(EVENT));
  return saved;
}

function subscribe(onChange) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * [values, update]: `update(patch)` merges and saves, returning false when
 * the browser blocks storage. `defaults` must be a module-level constant.
 */
export function useDevicePrefs(key, defaults) {
  const value = useSyncExternalStore(subscribe, () => readPrefs(key, defaults), () => defaults);
  const update = (patch) => writePrefs(key, { ...readPrefs(key, defaults), ...patch });
  return [value, update];
}
