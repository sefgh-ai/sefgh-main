"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveStepTechStack } from "@/lib/supabase/onboarding";
import { toast } from "sonner";
import { ChoiceChip, StepCount, StepLabel, StepMessage, StepNav } from "./OnboardingParts";

const techCategories = {
  frontend: {
    label: "Frontend",
    items: ["React", "Vue", "Angular", "Svelte", "Next.js", "Nuxt", "Remix"],
  },
  backend: {
    label: "Backend",
    items: [
      "Node.js",
      "Python",
      "Go",
      "Rust",
      "Java",
      "PHP",
      "Ruby",
      "C#",
      ".NET",
    ],
  },
  mobile: {
    label: "Mobile",
    items: ["React Native", "Flutter", "Swift", "Kotlin", "Ionic"],
  },
  devops: {
    label: "DevOps",
    items: [
      "Docker",
      "Kubernetes",
      "CI/CD",
      "AWS",
      "Azure",
      "GCP",
      "Terraform",
    ],
  },
  aiml: {
    label: "AI/ML",
    items: ["TensorFlow", "PyTorch", "LangChain", "Hugging Face", "OpenAI"],
  },
  databases: {
    label: "Databases",
    items: ["PostgreSQL", "MySQL", "MongoDB", "Redis", "Supabase", "Firebase"],
  },
};

const languages = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "Go",
  "Rust",
  "C++",
  "C#",
  "PHP",
  "Ruby",
  "Swift",
  "Kotlin",
  "Other",
];

export function StepTechStack({ userId, onNext, onBack }) {
  const [selectedTech, setSelectedTech] = useState([]);
  const [primaryLanguage, setPrimaryLanguage] = useState(null);
  const [loading, setLoading] = useState(false);

  const toggleTech = (tech) => {
    setSelectedTech((prev) =>
      prev.includes(tech) ? prev.filter((t) => t !== tech) : [...prev, tech]
    );
  };

  const handleContinue = async () => {
    if (selectedTech.length === 0) {
      toast.error("Please select at least one technology");
      return;
    }
    if (!primaryLanguage) {
      toast.error("Please select your primary language");
      return;
    }

    setLoading(true);
    try {
      await saveStepTechStack(userId, selectedTech, primaryLanguage);
      onNext();
    } catch (error) {
      console.error("Error saving tech stack:", error);
      toast.error("Failed to save your selection");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <StepMessage note="Select all that apply - this helps us show you relevant repositories">
        Awesome! 🚀 Now, what technologies are you interested in?
      </StepMessage>

      {/* Tech stack selection */}
      <div className="space-y-4">
        {Object.entries(techCategories).map(([key, category]) => (
          <div key={key} className="space-y-2" role="group" aria-label={category.label}>
            <p className="text-xs font-medium text-matte-quiet">{category.label}</p>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {category.items.map((tech) => (
                <ChoiceChip key={tech} selected={selectedTech.includes(tech)} onSelect={() => toggleTech(tech)}>
                  {tech}
                </ChoiceChip>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Primary language */}
      <div className="space-y-3 border-t border-matte-line pt-4">
        <StepLabel>Primary programming language?</StepLabel>
        <div className="flex flex-wrap gap-1.5 sm:gap-2" role="group" aria-label="Primary programming language?">
          {languages.map((lang) => (
            <ChoiceChip key={lang} selected={primaryLanguage === lang} onSelect={() => setPrimaryLanguage(lang)}>
              {lang}
            </ChoiceChip>
          ))}
        </div>
      </div>

      {selectedTech.length > 0 && (
        <StepCount>
          Selected: {selectedTech.length}{" "}
          {selectedTech.length === 1 ? "technology" : "technologies"}
        </StepCount>
      )}

      <StepNav onBack={onBack}>
        <Button onClick={handleContinue} disabled={selectedTech.length === 0 || !primaryLanguage || loading} aria-busy={loading}>
          {loading ? "Saving..." : "Continue"}
        </Button>
      </StepNav>
    </div>
  );
}
