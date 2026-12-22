import home from "@/components/home/home.module.css";
import styles from "./settings.module.css";

/**
 * F1 (SETTINGS-001): a group of settings under a heading, one row each. The
 * sections build their content from these, so every section reads the same.
 */
export function SettingGroup({ title, note, danger = false, children }) {
  return (
    <section className={styles.group} aria-label={title}>
      <div className={`w-fit ${home.over}`}>
        <h2 className={styles.groupTitle}>{title}</h2>
        {note && <p className={styles.groupNote}>{note}</p>}
      </div>
      <div className={`${styles.list} ${danger ? styles.danger : ""}`}>{children}</div>
    </section>
  );
}

export function SettingRow({ title, text, children }) {
  return (
    <div className={styles.row}>
      <div className="min-w-0 flex-1">
        <h3 className={styles.rowTitle}>{title}</h3>
        {text && <div className={styles.rowText}>{text}</div>}
      </div>
      {children && <div className={styles.control}>{children}</div>}
    </div>
  );
}

export { styles as settingStyles };
