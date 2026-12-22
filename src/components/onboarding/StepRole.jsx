"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveStepRole } from "@/lib/supabase/onboarding";
import { toast } from "sonner";
import { GraduationCapIcon, BriefcaseIcon, FlaskIcon, PuzzlePieceIcon } from "@phosphor-icons/react";
import { ChoiceCard, StepLabel, StepMessage, StepNav } from "./OnboardingParts";

const roles = [
  {
    value: "student",
    label: "Student",
    icon: GraduationCapIcon,
    description: "Learning to code and exploring new technologies",
  },
  {
    value: "professional",
    label: "Professional",
    icon: BriefcaseIcon,
    description: "Working as a developer or engineer",
  },
  {
    value: "researcher",
    label: "Researcher",
    icon: FlaskIcon,
    description: "Academic research or studying technologies",
  },
  {
    value: "hobbyist",
    label: "Hobbyist",
    icon: PuzzlePieceIcon,
    description: "Coding for fun and personal projects",
  },
];

const experienceLevels = [
  { value: "beginner", label: "Beginner", description: "< 1 year" },
  { value: "intermediate", label: "Intermediate", description: "1-3 years" },
  { value: "expert", label: "Expert", description: "3+ years" },
];

export function StepRole({ userId, onNext }) {
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedExperience, setSelectedExperience] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleContinue = async () => {
    if (!selectedRole || !selectedExperience) {
      toast.error("Please select both role and experience level");
      return;
    }

    setLoading(true);
    try {
      await saveStepRole(userId, selectedRole, selectedExperience);
      onNext();
    } catch (error) {
      console.error("Error saving role:", error);
      toast.error("Failed to save your selection");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <StepMessage
        note={<>Let&apos;s personalize your experience! First, tell me about yourself...</>}
      >
        Hey there! 👋 I&apos;m <span className="font-semibold">SEFGH AI Assistant</span>
      </StepMessage>

      {/* Role selection */}
      <div className="space-y-3">
        <StepLabel>What best describes you?</StepLabel>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3" role="group" aria-label="What best describes you?">
          {roles.map((role) => (
            <ChoiceCard
              key={role.value}
              selected={selectedRole === role.value}
              onSelect={() => setSelectedRole(role.value)}
              icon={role.icon}
              label={role.label}
              description={role.description}
            />
          ))}
        </div>
      </div>

      {/* Experience level */}
      <div className="space-y-3">
        <StepLabel>Experience level?</StepLabel>
        <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3 sm:gap-3" role="group" aria-label="Experience level?">
          {experienceLevels.map((level) => (
            <ChoiceCard
              key={level.value}
              selected={selectedExperience === level.value}
              onSelect={() => setSelectedExperience(level.value)}
              label={level.label}
              description={level.description}
            />
          ))}
        </div>
      </div>

      <StepNav>
        <Button onClick={handleContinue} disabled={!selectedRole || !selectedExperience || loading} aria-busy={loading}>
          {loading ? "Saving..." : "Continue"}
        </Button>
      </StepNav>
    </div>
  );
}
