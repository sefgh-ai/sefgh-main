import { repoTone, TONES } from "@/lib/repo-tone";
import styles from "@/components/home/home.module.css";

/**
 * A repository's two-letter monogram. `name` picks the tone, so a repository
 * keeps its colour on every page; `label` is what the letters come from.
 */
export default function RepoTile({ name, label = name, size = 30 }) {
  const tone = TONES[repoTone(name || "")];
  const letters = (label || "").replace(/^.*\//, "").slice(0, 2).toUpperCase() || "?";
  return (
    <span
      className={`grid shrink-0 place-items-center font-bold ${styles.display}`}
      style={{ width: size, height: size, borderRadius: size > 34 ? 11 : 8, background: tone.fill, color: tone.ink, fontSize: size > 34 ? 13 : 12 }}
      aria-hidden="true"
    >
      {letters}
    </span>
  );
}
