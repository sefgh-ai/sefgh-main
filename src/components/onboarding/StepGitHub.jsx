"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveStepGitHub } from "@/lib/supabase/onboarding";
import { toast } from "sonner";
import { GithubLogoIcon } from "@phosphor-icons/react";
import { StepLabel, StepMessage, StepNav } from "./OnboardingParts";

export function StepGitHub({ userId, onNext, onBack }) {
  const [githubUsername, setGithubUsername] = useState("");
  const [loading, setLoading] = useState(false);

  const handleConnect = async () => {
    if (!githubUsername.trim()) {
      toast.error("Please enter your GitHub username");
      return;
    }

    setLoading(true);
    try {
      await saveStepGitHub(userId, true, githubUsername.trim());
      toast.success("GitHub account linked!");
      onNext();
    } catch (error) {
      console.error("Error saving GitHub:", error);
      toast.error("Failed to save GitHub username");
    } finally {
      setLoading(false);
    }
  };

  const handleSkipGitHub = async () => {
    setLoading(true);
    try {
      await saveStepGitHub(userId, false);
      onNext();
    } catch (error) {
      console.error("Error skipping GitHub:", error);
      toast.error("Failed to continue");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <StepMessage note="This helps us show you personalized recommendations based on your activity">
        Great choices! 🌟 Want to connect your GitHub account?
      </StepMessage>

      {/* GitHub connection card */}
      <div className="rounded-[var(--matte-r-action)] border border-matte-line bg-matte-surface p-4 sm:p-5">
        <div className="mb-5 flex items-start gap-3 sm:gap-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--matte-r-control)] bg-matte-hover text-matte-ink" aria-hidden="true">
            <GithubLogoIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-matte-ink sm:text-base">
              Connect GitHub Account
            </h3>
            <p className="mt-1 text-[13px] text-matte-text">
              We&apos;ll use this to:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-matte-text marker:text-matte-quiet">
              <li>Show your starred repositories</li>
              <li>Recommend similar projects</li>
              <li>Personalize your feed</li>
            </ul>
          </div>
        </div>

        {/* GitHub username input */}
        <div className="space-y-2">
          <StepLabel htmlFor="onboarding-github">GitHub Username</StepLabel>
          <div className="flex gap-2">
            <Input
              id="onboarding-github"
              placeholder="Enter your username"
              value={githubUsername}
              onChange={(e) => setGithubUsername(e.target.value)}
              className="min-w-0 flex-1"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleConnect();
                }
              }}
            />
            <Button
              onClick={handleConnect}
              disabled={!githubUsername.trim() || loading}
              aria-busy={loading}
            >
              Connect
            </Button>
          </div>
          <p className="text-xs text-matte-quiet">Example: octocat</p>
        </div>
      </div>

      {/* Skip option */}
      <div className="text-center">
        <button
          type="button"
          onClick={handleSkipGitHub}
          disabled={loading}
          className="ui-btn ui-btn-sm ui-btn-quiet"
        >
          Skip this step
        </button>
      </div>

      <StepNav onBack={onBack}>
        <span className="text-xs text-matte-quiet">Step 4 of 5</span>
      </StepNav>
    </div>
  );
}
