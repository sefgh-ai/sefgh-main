"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveStepGoals } from "@/lib/supabase/onboarding";
import { toast } from "sonner";
import {
  BookOpenIcon,
  MagnifyingGlassIcon,
  GitPullRequestIcon,
  FlaskIcon,
} from "@phosphor-icons/react";
import { ChoiceCard, StepCount, StepMessage, StepNav } from "./OnboardingParts";

const goalOptions = [
  {
    value: "learning",
    label: "Learning & Education",
    icon: BookOpenIcon,
    description: "Discover repositories to learn new skills and technologies",
  },
  {
    value: "finding-tools",
    label: "Finding Tools & Libraries",
    icon: MagnifyingGlassIcon,
    description: "Find the right packages and tools for my projects",
  },
  {
    value: "contributing",
    label: "Contributing to Open Source",
    icon: GitPullRequestIcon,
    description: "Find projects to contribute to and collaborate on",
  },
  {
    value: "research",
    label: "Research & Exploration",
    icon: FlaskIcon,
    description: "Explore cutting-edge projects and research repositories",
  },
];

export function StepGoals({ userId, onNext, onBack }) {
  const [selectedGoals, setSelectedGoals] = useState([]);
  const [loading, setLoading] = useState(false);

  const toggleGoal = (goal) => {
    setSelectedGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleContinue = async () => {
    if (selectedGoals.length === 0) {
      toast.error("Please select at least one goal");
      return;
    }

    setLoading(true);
    try {
      await saveStepGoals(userId, selectedGoals);
      onNext();
    } catch (error) {
      console.error("Error saving goals:", error);
      toast.error("Failed to save your selection");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <StepMessage note="This helps us curate the best content for you">
        Perfect! 🎯 What are your main goals with SEFGH?
      </StepMessage>

      {/* Goals selection */}
      <div className="space-y-2 sm:space-y-3" role="group" aria-label="Goals">
        {goalOptions.map((goal) => (
          <ChoiceCard
            key={goal.value}
            selected={selectedGoals.includes(goal.value)}
            onSelect={() => toggleGoal(goal.value)}
            icon={goal.icon}
            label={goal.label}
            description={goal.description}
          />
        ))}
      </div>

      {selectedGoals.length > 0 && (
        <StepCount>
          ✓ {selectedGoals.length}{" "}
          {selectedGoals.length === 1 ? "goal" : "goals"} selected
        </StepCount>
      )}

      <StepNav onBack={onBack}>
        <Button onClick={handleContinue} disabled={selectedGoals.length === 0 || loading} aria-busy={loading}>
          {loading ? "Saving..." : "Continue"}
        </Button>
      </StepNav>
    </div>
  );
}
