"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckIcon, PlantIcon, LightningIcon, BuildingsIcon } from "@phosphor-icons/react";
import landing from "@/components/landing/landing.module.css";

// COMPANY-001: the pricing plans, word for word from the old page
// (owner, 2026-12-08: "Keep the plans"). They describe plans the app cannot
// sell yet; bug register R-274 tracks that.
const plans = [
  {
    name: "Free",
    description: "Perfect for trying out SEFGH-AI",
    price: { monthly: 0, annual: 0 },
    icon: PlantIcon,
    color: "slate",
    features: [
      "100 searches per month",
      "Basic semantic search",
      "Search history (7 days)",
      "Community support",
      "Standard response time",
    ],
    limitations: [
      "No AI chat assistant",
      "No API access",
      "No priority support",
    ],
    cta: "Get Started",
    ctaLink: "/signup",
    popular: false,
  },
  {
    name: "Pro",
    description: "For individual developers & power users",
    price: { monthly: 19, annual: 15 },
    icon: LightningIcon,
    color: "blue",
    features: [
      "Unlimited searches",
      "Advanced AI semantic search",
      "AI code assistant (500 messages/mo)",
      "Search history (unlimited)",
      "API access (10K requests/mo)",
      "Priority email support",
      "Export search results",
      "Custom search filters",
    ],
    limitations: [],
    cta: "Start Free Trial",
    ctaLink: "/signup?plan=pro",
    popular: true,
  },
  {
    name: "Team",
    description: "For teams collaborating on projects",
    price: { monthly: 49, annual: 39 },
    icon: BuildingsIcon,
    color: "teal",
    features: [
      "Everything in Pro",
      "Up to 10 team members",
      "AI code assistant (unlimited)",
      "API access (100K requests/mo)",
      "Team shared collections",
      "Analytics dashboard",
      "Priority chat support",
      "SSO integration",
      "Admin controls",
    ],
    limitations: [],
    cta: "Start Free Trial",
    ctaLink: "/signup?plan=team",
    popular: false,
  },
];



const ICON_TONE = { slate: "text-[var(--l-muted)]", blue: "text-[var(--l-blue)]", teal: "text-[var(--l-green)]" };

/** The Monthly / Annual switch and the three plan cards. */
export function PricingPlans() {
  const [billingCycle, setBillingCycle] = useState("monthly");
  const cycle = (id, label, extra) => (
    <button
      type="button"
      aria-pressed={billingCycle === id}
      onClick={() => setBillingCycle(id)}
      className={`rounded-[var(--l-radius-sm)] px-4 py-2 text-sm font-semibold ${landing.focusRing} ${
        billingCycle === id ? "bg-[var(--l-surface)] text-[var(--l-ink)] ring-1 ring-[var(--l-line)]" : "text-[var(--l-muted)] hover:text-[var(--l-ink)]"
      }`}
    >
      {label}
      {extra}
    </button>
  );

  return (
    <div>
      <div className="mb-6 inline-flex gap-1 rounded-[var(--l-radius-sm)] border border-[var(--l-line)] bg-[var(--l-bg-deep)] p-1" role="group" aria-label="Billing">
        {cycle("monthly", "Monthly")}
        {cycle("annual", "Annual", <span className="ml-1 text-[var(--l-green)]">Save 20%</span>)}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.name}
            className={`relative flex flex-col rounded-[var(--l-radius)] border bg-[var(--l-surface)] p-5 ${plan.popular ? "border-[var(--l-green)]" : "border-[var(--l-line)]"}`}
          >
            {plan.popular && (
              <span className={`absolute -top-2.5 left-5 rounded-full bg-[var(--l-accent,#238636)] px-2.5 py-0.5 text-[11px] font-semibold text-white ${landing.mono}`}>Most Popular</span>
            )}
            <plan.icon aria-hidden="true" className={`h-6 w-6 ${ICON_TONE[plan.color]}`} />
            <p className={`mt-3 text-[20px] font-bold text-[var(--l-ink)] ${landing.display}`}>{plan.name}</p>
            <p className="mt-1 text-sm text-[var(--l-muted)]">{plan.description}</p>
            <p className="mt-4">
              <span className={`text-[32px] font-bold text-[var(--l-ink)] ${landing.display}`}>${plan.price[billingCycle]}</span>
              {plan.price[billingCycle] > 0 && <span className="text-[var(--l-muted)]">/month</span>}
            </p>
            {billingCycle === "annual" && plan.price.monthly > 0 && <p className="text-sm text-[var(--l-green)]">Billed ${plan.price.annual * 12}/year</p>}
            <Link
              href={plan.ctaLink}
              className={`mt-5 rounded-[var(--l-radius-sm)] px-4 py-2.5 text-center text-sm font-semibold ${landing.focusRing} ${
                plan.popular ? "bg-[var(--l-accent,#238636)] text-white" : "border border-[var(--l-line)] text-[var(--l-ink)] hover:bg-[var(--l-bg-deep)]"
              }`}
            >
              {plan.cta}
            </Link>
            <ul className="mt-5 space-y-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2 text-[#c9d1d9]">
                  <CheckIcon aria-hidden="true" className="mt-0.5 h-4 w-4 flex-none text-[var(--l-green)]" />
                  {feature}
                </li>
              ))}
              {plan.limitations.map((limitation) => (
                <li key={limitation} className="flex gap-2 text-[var(--l-muted)] line-through decoration-[var(--l-line)]">
                  <span aria-hidden="true" className="w-4 flex-none text-center">–</span>
                  {limitation}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

