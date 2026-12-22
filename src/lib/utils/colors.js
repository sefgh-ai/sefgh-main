import { LANG_COLORS } from "@/lib/lang-colors";

/**
 * Get color classes for notification types
 * @param {string} type - Notification type: "success", "warning", "error", "info"
 * @returns {string} Tailwind CSS classes for the notification type
 */
export function getNotificationTypeColor(type) {
  const colors = {
    success: "text-success bg-success/10 border-success/20",
    warning: "text-warning bg-warning/10 border-warning/20",
    error: "text-destructive bg-destructive/10 border-destructive/20",
    info: "text-info bg-info/10 border-info/20",
  };
  return colors[type] || colors.info;
}

/**
 * Get icon for notification type
 * @param {string} type - Notification type
 * @returns {string} Icon character
 */
export function getNotificationTypeIcon(type) {
  const icons = {
    success: "✓",
    warning: "⚠",
    error: "✕",
    info: "ℹ",
  };
  return icons[type] || icons.info;
}

const BY_LANGUAGE = new Map(Object.entries(LANG_COLORS).map(([name, color]) => [name.toLowerCase(), color]));

/**
 * Get color for programming language
 * @param {string} language - Programming language name, in any case
 * @returns {string} CSS color
 */
export function getLanguageColor(language) {
  return BY_LANGUAGE.get(language?.toLowerCase()) || "var(--matte-quiet)";
}

/**
 * The badge for a trending repository's heat level, which the trending API
 * derives from its real stars per day (3 from 100 a day, 2 from 25). The
 * card used to pass this level to a version that expected a star count, so
 * every repository showed the lowest badge (bug register R-020).
 * @param {number} heatLevel - 1, 2 or 3
 * @returns {Object} Heat indicator with color and label
 */
export function getHeatIndicator(heatLevel) {
  if (heatLevel >= 3) return { color: "text-destructive", label: "🔥 Hot" };
  if (heatLevel === 2) return { color: "text-warning", label: "📈 Trending" };
  return { color: "text-success", label: "⬆️ Rising" };
}
