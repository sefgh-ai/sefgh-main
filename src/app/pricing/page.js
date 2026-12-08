import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";
import { PricingPlans } from "@/components/company/PricingPlans";
import { faqs } from "@/lib/company/pricing-faqs";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Pricing | SEFGH",
  description: "SEFGH plans and prices.",
  alternates: { canonical: "https://sefgh.org/pricing" },
};

// COMPANY-001 (owner's pick C1; owner kept the plans, 2026-12-08). The same
// words as before in the company shell. The plans, trial, refund and payment
// promises do not match the app, which has no payment flow (R-274, open).
export default function PricingPage() {
  return (
    <CompanyPage
      title="Simple, Transparent Pricing"
      lead={
        <>
          <p className="mb-6 text-[17px] text-[var(--l-muted)]">Start free, upgrade when you need more. Cancel anytime.</p>
          <PricingPlans />
        </>
      }
    >
      <section>
        <h2>Need a custom Enterprise solution?</h2>
        <p>Get unlimited everything, dedicated support, custom integrations, SLA guarantees, and on-premise deployment options.</p>
        <p>
          <Link href="/contact?subject=enterprise">Contact Sales</Link>
        </p>
      </section>
      <section>
        <h2>Frequently Asked Questions</h2>
        {faqs.map((faq) => (
          <div key={faq.q}>
            <h3>{faq.q}</h3>
            <p>{faq.a}</p>
          </div>
        ))}
      </section>
      <div className={styles.notice}>
        <p>
          <strong>30-Day Money-Back Guarantee</strong>
        </p>
        <p>Not satisfied? Get a full refund within 30 days, no questions asked.</p>
      </div>
    </CompanyPage>
  );
}
