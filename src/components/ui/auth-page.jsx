"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { AtIcon, CaretLeftIcon, EyeIcon, EyeSlashIcon, LockIcon, UserIcon } from "@phosphor-icons/react";
import { SefghGlyph } from "@/components/brand/SefghMark";
import AsciiField from "@/components/auth-page/AsciiField";
import { commitFontClassName } from "@/lib/fonts/commit";
import home from "@/components/home/home.module.css";
import styles from "@/components/auth-page/auth.module.css";

/**
 * Login and Signup (AUTH-001, the owner's direction of 2026-12-07): one
 * seamless page, an animated ASCII field on the left (AUTH-002, the owner's
 * pick) that fades out before
 * the form, the owner's quote at the bottom left, and GitHub, then Google,
 * then email. The props, the field names (name, email, password,
 * confirmPassword) and the reset behaviour are unchanged, so the login and
 * signup pages keep their logic.
 *
 * R-252: the old invented default quote is gone; the default is the
 * owner's own. R-253: every field has a real label, and the show-password
 * buttons have names.
 */
export function AuthPage({
  mode = "signin", // 'signin' or 'signup'
  onSubmit,
  onGoogleAuth,
  onGithubAuth,
  onAppleAuth,
  onResetPassword,
  loading = false,
  error = null,
  homeLink = "/",
  testimonial = {
    text: "Finding the right repository used to take hours. Now it takes one search.",
    author: "Adeel, Developer",
  },
}) {
  const [showPassword, setShowPassword] = React.useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false);
  const formRef = React.useRef(null);
  const signin = mode === "signin";

  // "Forgot password?" sits inside the form, so read the email straight from it.
  const handleResetClick = () => {
    if (!onResetPassword) return;
    const email = formRef.current?.elements?.email?.value?.trim() || "";
    onResetPassword(email);
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (onSubmit) onSubmit(e);
  };

  return (
    <main className={`dark ${home.root} ${commitFontClassName} ${styles.page}`}>
      <AsciiField />

      <div className="relative z-10 grid min-h-[100dvh] lg:grid-cols-2">
        {/* Left: the brand at the top, the quote at the bottom, over the graph. */}
        <div className="hidden flex-col justify-between p-10 lg:flex xl:p-12">
          <Link href={homeLink} className={`flex w-fit items-center gap-2.5 rounded-md ${home.focusRing}`} aria-label="SEFGH home">
            <SefghGlyph size={26} />
            <span className={`text-xl font-bold tracking-[-0.03em] ${home.display}`}>sefgh</span>
          </Link>
          {testimonial?.text && (
            <blockquote className="max-w-[520px]">
              <p className="text-xl leading-relaxed text-[var(--l-ink)] xl:text-[22px]">&ldquo;{testimonial.text}&rdquo;</p>
              <footer className={`mt-3 text-sm font-bold ${home.mono}`}>~ {testimonial.author}</footer>
            </blockquote>
          )}
        </div>

        {/* Right: the form. */}
        <div className="flex flex-col justify-center px-5 py-12 sm:px-8 lg:px-10">
          <div className="mx-auto w-full max-w-[400px]">
            <Link
              href={homeLink}
              className={`mb-8 inline-flex items-center gap-1.5 rounded-md text-sm text-[var(--l-muted)] hover:text-[var(--l-ink)] ${home.focusRing}`}
            >
              <CaretLeftIcon className="h-4 w-4" aria-hidden="true" />
              Home
            </Link>
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <SefghGlyph size={24} />
              <span className={`text-lg font-bold tracking-[-0.03em] ${home.display}`}>sefgh</span>
            </div>

            <h1 className={`text-[28px] font-bold leading-tight tracking-[-0.035em] ${home.display}`}>
              {signin ? "Welcome back" : "Create your account"}
            </h1>
            <p className="mt-2 text-sm text-[var(--l-muted)]">
              {signin ? "Sign in to search, star and chat with Scout." : "Free. Sign up to save repositories and chat with Scout."}
            </p>

            {error && (
              <div role="alert" className="mt-5 rounded-[var(--l-radius-sm)] border border-[rgba(248,81,73,0.4)] bg-[rgba(248,81,73,0.08)] p-3 text-sm text-[#f85149]">
                {error}
              </div>
            )}

            <div className="mt-6 grid gap-2.5">
              <button type="button" onClick={onGithubAuth} disabled={loading} className={`${styles.provider} ${styles.providerPrimary} ${home.focusRing}`}>
                <Image src="/github-mark.svg" alt="" width={18} height={18} className="h-[18px] w-[18px]" />
                Continue with GitHub
              </button>
              <button type="button" onClick={onGoogleAuth} disabled={loading} className={`${styles.provider} ${home.focusRing}`}>
                <Image src="/google.svg" alt="" width={18} height={18} className="h-[18px] w-[18px]" />
                Continue with Google
              </button>
              {onAppleAuth && (
                <button type="button" onClick={onAppleAuth} disabled={loading} className={`${styles.provider} ${home.focusRing}`}>
                  <AppleIcon className="h-[18px] w-[18px]" aria-hidden="true" />
                  Continue with Apple
                </button>
              )}
            </div>

            <div className={`${styles.or} ${home.mono} my-6`}>or with email</div>

            <form ref={formRef} className="grid gap-4" onSubmit={handleFormSubmit}>
              {!signin && (
                <Field id="auth-name" label="Name" Icon={UserIcon}>
                  <input id="auth-name" name="name" type="text" autoComplete="name" placeholder="Your name" required disabled={loading} />
                </Field>
              )}
              <Field id="auth-email" label="Email" Icon={AtIcon}>
                <input id="auth-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required disabled={loading} />
              </Field>
              <Field
                id="auth-password"
                label="Password"
                Icon={LockIcon}
                aside={
                  signin && onResetPassword ? (
                    <button type="button" onClick={handleResetClick} disabled={loading} className={`text-[13px] text-[var(--l-blue)] hover:underline ${home.focusRing}`}>
                      Forgot password?
                    </button>
                  ) : null
                }
              >
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={signin ? "current-password" : "new-password"}
                  placeholder="••••••••"
                  required
                  disabled={loading}
                />
                <Reveal shown={showPassword} onToggle={() => setShowPassword((v) => !v)} disabled={loading} what="password" />
              </Field>
              {!signin && (
                <Field id="auth-confirm" label="Confirm password" Icon={LockIcon}>
                  <input
                    id="auth-confirm"
                    name="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    required
                    disabled={loading}
                  />
                  <Reveal shown={showConfirmPassword} onToggle={() => setShowConfirmPassword((v) => !v)} disabled={loading} what="confirmation password" />
                </Field>
              )}

              <button type="submit" disabled={loading} className={`${styles.submit} mt-1 ${home.focusRing}`}>
                {loading ? "Working…" : signin ? "Sign in" : "Create account"}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-[var(--l-muted)]">
              {signin ? "New to SEFGH? " : "Already have an account? "}
              <Link href={signin ? "/signup" : "/login"} className={`font-semibold text-[var(--l-blue)] hover:underline ${home.focusRing}`}>
                {signin ? "Create an account" : "Sign in"}
              </Link>
            </p>
            <p className="mt-4 text-center text-xs leading-relaxed text-[var(--l-muted)]">
              By continuing you agree to the{" "}
              <Link href="/terms" className="text-[var(--l-blue)] hover:underline">Terms of Service</Link> and{" "}
              <Link href="/privacy" className="text-[var(--l-blue)] hover:underline">Privacy Policy</Link>.
            </p>

            {/* Phones: the quote follows the form. */}
            {testimonial?.text && (
              <blockquote className="mt-10 border-t border-[var(--l-line)] pt-6 lg:hidden">
                <p className="text-[15px] leading-relaxed text-[var(--l-ink)]">&ldquo;{testimonial.text}&rdquo;</p>
                <footer className={`mt-2 text-xs font-bold ${home.mono}`}>~ {testimonial.author}</footer>
              </blockquote>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function Field({ id, label, Icon, aside = null, children }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor={id} className="text-[13px] font-medium text-[var(--l-ink)]">{label}</label>
        {aside}
      </div>
      <div className={styles.field}>
        <Icon className="h-4 w-4 shrink-0 text-[var(--l-muted)]" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

function Reveal({ shown, onToggle, disabled, what }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={shown ? `Hide ${what}` : `Show ${what}`}
      aria-pressed={shown}
      className={`shrink-0 text-[var(--l-muted)] hover:text-[var(--l-ink)] ${home.focusRing}`}
    >
      {shown ? <EyeSlashIcon className="h-4 w-4" aria-hidden="true" /> : <EyeIcon className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}

const AppleIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
  </svg>
);
