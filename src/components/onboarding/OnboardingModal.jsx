"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { StepRole } from "./StepRole";
import { StepTechStack } from "./StepTechStack";
import { StepGoals } from "./StepGoals";
import { StepGitHub } from "./StepGitHub";
import { StepPreferences } from "./StepPreferences";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SefghGlyph } from "@/components/brand/SefghMark";
import {
  useSendNotification,
  NotificationTemplates,
} from "@/hooks/useSendNotification";

export function OnboardingModal({
  userId,
  initialStep = 1,
  onComplete,
  onSkip,
}) {
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [open, setOpen] = useState(true);
  const { sendFromTemplate, sendToSelf } = useSendNotification();

  const totalSteps = 5;

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    toast.info("Onboarding skipped", {
      description: "You can complete your profile anytime from settings",
    });
    setOpen(false);
    onSkip?.();
  };

  const handleComplete = async () => {
    toast.success("Welcome to SEFGH! 🎉", {
      description: "Your profile is all set up",
    });

    // Send welcome notification
    await sendFromTemplate(null, NotificationTemplates.onboardingComplete());

    setOpen(false);
    onComplete?.();
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <StepRole userId={userId} onNext={handleNext} />;
      case 2:
        return (
          <StepTechStack
            userId={userId}
            onNext={handleNext}
            onBack={handleBack}
          />
        );
      case 3:
        return (
          <StepGoals userId={userId} onNext={handleNext} onBack={handleBack} />
        );
      case 4:
        return (
          <StepGitHub userId={userId} onNext={handleNext} onBack={handleBack} />
        );
      case 5:
        return (
          <StepPreferences
            userId={userId}
            onComplete={handleComplete}
            onBack={handleBack}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleSkip()}>
      <DialogContent
        className="dark flex max-h-[90vh] w-[95vw] max-w-2xl flex-col gap-0 overflow-hidden rounded-[var(--matte-r-card)] p-0 sm:max-h-[85vh]"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        {/* Hidden title for accessibility */}
        <VisuallyHidden>
          <DialogTitle>
            Complete Your Profile - Step {currentStep} of {totalSteps}
          </DialogTitle>
        </VisuallyHidden>

        {/* Header with progress and skip */}
        <div className="shrink-0 border-b border-matte-line px-4 py-3 sm:px-6 sm:py-4">
          {/* Room on the right for the dialog's own close button. */}
          <div className="mb-3 flex items-center justify-between pr-8">
            <span className="flex items-center gap-2 text-sm text-matte-text">
              <SefghGlyph size={18} />
              SEFGH AI
            </span>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleSkip}
              className="text-matte-text"
            >
              Skip for now
            </Button>
          </div>

          {/* Progress bar */}
          <div className="flex gap-1.5" aria-hidden="true">
            {Array.from({ length: totalSteps }).map((_, index) => (
              <div
                key={index}
                className={`h-1 flex-1 rounded-full transition-colors duration-150 ${
                  index < currentStep ? "bg-matte-sage" : "bg-matte-selected"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step content - scrollable */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0">
          {renderStep()}
        </div>
      </DialogContent>
    </Dialog>
  );
}
