"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ArrowSquareOutIcon, PlusIcon, TrashIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";
import { useSubmissions } from "@/hooks/submissions/useSubmissions";
import { LIMITS, submissionRows } from "@/lib/submissions/submissions-view";
import HomeShell from "@/components/home/HomeShell";
import { MobileBottomNav } from "@/components/search/MobileBottomNav";
import home from "@/components/home/home.module.css";
import styles from "@/components/library-page/library.module.css";
import own from "./submissions.module.css";

const ago = (v) => {
  const t = v ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? formatDistanceToNow(t, { addSuffix: true }) : null;
};

const primary = `inline-flex h-9 items-center gap-2 rounded-[var(--l-radius-sm)] bg-[var(--l-accent)] px-3.5 text-sm font-semibold text-white hover:bg-[var(--l-accent-hover)] disabled:opacity-60 ${home.focusRing}`;

/**
 * Submissions (/submissions, SUBMISSIONS-001) on the owner's pick U1: the
 * Starred rows, with Open on GitHub and Delete always visible, and "Submit a
 * project" opening a form on the page above the list.
 */
export default function SubmissionsView({ fontClassName = "" }) {
  const { user, loading: authLoading } = useAuth();
  const { submissions, loading, submit, handleDelete } = useSubmissions(user);
  const [formOpen, setFormOpen] = useState(false);
  const [confirming, setConfirming] = useState(null);

  const rows = useMemo(() => submissionRows(submissions), [submissions]);
  const busy = authLoading || (user && loading);

  return (
    <div className={`dark min-h-screen shrink-0 ${home.root} ${fontClassName}`}>
      <HomeShell user={user} showSearch={false} title="Submissions">
        <main className="mx-auto w-full max-w-[1120px] px-4 pb-28 pt-6 sm:px-8 md:pb-12 lg:px-10 lg:pt-8">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.035em] ${home.display}`}>Submissions</h1>
              <p className="mt-2 text-sm text-[var(--l-muted)]" aria-live="polite">
                {busy
                  ? "Loading your submissions…"
                  : !user || rows.length === 0
                    ? "GitHub projects you submit are saved here."
                    : `${rows.length} ${rows.length === 1 ? "project" : "projects"} you submitted.`}
              </p>
            </div>
            {user && !formOpen && (
              <button type="button" onClick={() => setFormOpen(true)} className={`${primary} sm:ml-auto`} aria-expanded={false}>
                <PlusIcon className="h-4 w-4" aria-hidden="true" />
                Submit a project
              </button>
            )}
          </header>

          {user && formOpen && (
            <SubmitForm
              onCancel={() => setFormOpen(false)}
              onSubmit={async (values) => {
                const saved = await submit(values);
                if (saved) setFormOpen(false);
                return saved;
              }}
            />
          )}

          <div className="mt-6">
            {busy ? (
              <div className={styles.list} aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={styles.row}>
                    <div className="h-[72px] w-full animate-pulse rounded-md bg-[var(--l-bg)]" />
                  </div>
                ))}
              </div>
            ) : !user ? (
              <Empty title="Sign in to see your submissions" text="Sign in to submit GitHub projects and see the ones you submitted.">
                <Link href="/login?returnTo=%2Fsubmissions" className={primary}>Sign in</Link>
              </Empty>
            ) : rows.length === 0 ? (
              !formOpen && (
                <Empty title="No submissions yet" text="Submit a GitHub project you think is worth a look. It is saved here.">
                  <button type="button" onClick={() => setFormOpen(true)} className={primary}>
                    <PlusIcon className="h-4 w-4" aria-hidden="true" />
                    Submit a project
                  </button>
                </Empty>
              )
            ) : (
              <ul className={styles.list}>
                {rows.map((r) => {
                  const when = ago(r.submittedAt);
                  const asking = confirming === r.id;
                  return (
                    <li key={r.id} className={styles.row}>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-[15px] font-semibold text-[var(--l-ink)]">{r.title}</h2>
                        <p className={`mt-1 text-[13px] text-[var(--l-blue)] ${home.mono}`}>{r.name}</p>
                        {r.description && <p className="mt-1.5 text-sm text-[var(--l-muted)]">{r.description}</p>}
                        <div className={`${styles.meta} ${home.mono} mt-2.5`}>
                          {when && <span>Submitted {when}</span>}
                          {r.tags.slice(0, 4).map((t) => (
                            <span key={t} className={styles.tag}>{t}</span>
                          ))}
                          {r.tags.length > 4 && <span>+{r.tags.length - 4}</span>}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {asking ? (
                          <>
                            <span className="self-center text-[13px] text-[var(--l-muted)]">Delete this submission?</span>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirming(null);
                                handleDelete(r.id);
                              }}
                              className={`${styles.action} ${styles.danger} ${home.focusRing}`}
                            >
                              Delete
                            </button>
                            <button type="button" onClick={() => setConfirming(null)} className={`${styles.action} ${home.focusRing}`}>
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <a href={r.url} target="_blank" rel="noopener noreferrer" className={`${styles.action} ${home.focusRing}`}>
                              <ArrowSquareOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              Open on GitHub
                            </a>
                            <button
                              type="button"
                              onClick={() => setConfirming(r.id)}
                              aria-label={`Delete ${r.title}`}
                              className={`${styles.action} ${styles.danger} ${home.focusRing}`}
                            >
                              <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </main>
      </HomeShell>
      <MobileBottomNav user={user} />
    </div>
  );
}

function SubmitForm({ onSubmit, onCancel }) {
  const id = useId();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [sending, setSending] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await onSubmit({ url, title, description });
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className={`${home.card} ${own.form} mt-6`} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className={`text-[15px] font-bold ${home.display}`}>Submit a project</h2>
      <label htmlFor={`${id}-url`} className={own.label}>GitHub repository URL</label>
      <input
        id={`${id}-url`}
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://github.com/owner/repo"
        className={`${own.input} ${home.mono}`}
        autoFocus
        required
      />
      <label htmlFor={`${id}-title`} className={own.label}>Title</label>
      <input
        id={`${id}-title`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        minLength={LIMITS.title[0]}
        maxLength={LIMITS.title[1]}
        className={own.input}
        aria-describedby={`${id}-title-n`}
        required
      />
      <p id={`${id}-title-n`} className={own.count}>{title.trim().length} / {LIMITS.title[1]} characters, at least {LIMITS.title[0]}</p>
      <label htmlFor={`${id}-desc`} className={own.label}>Description</label>
      <textarea
        id={`${id}-desc`}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        minLength={LIMITS.description[0]}
        maxLength={LIMITS.description[1]}
        rows={3}
        className={`${own.input} ${own.area}`}
        aria-describedby={`${id}-desc-n`}
        required
      />
      <p id={`${id}-desc-n`} className={own.count}>{description.trim().length} / {LIMITS.description[1]} characters, at least {LIMITS.description[0]}</p>
      <p className="mt-3 text-[13px] text-[var(--l-muted)]">The project is saved to your submissions.</p>
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={sending} className={primary}>
          <UploadSimpleIcon className="h-4 w-4" aria-hidden="true" />
          {sending ? "Submitting…" : "Submit"}
        </button>
        <button type="button" onClick={onCancel} disabled={sending} className={`${styles.action} h-9 ${home.focusRing}`}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Empty({ title, text, children }) {
  return (
    <div className={`${home.card} px-6 py-14 text-center`}>
      <UploadSimpleIcon className="mx-auto h-10 w-10 text-[var(--l-muted)]" aria-hidden="true" />
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--l-muted)]">{text}</p>
      <div className="mt-6 flex justify-center">{children}</div>
    </div>
  );
}
