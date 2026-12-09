import SupportPage from "@/components/site-page/SupportPage";
import { faqItems } from "@/lib/support/support-view";

export const metadata = {
  title: "FAQ | SEFGH",
  description: "Frequently asked questions about SEFGH.",
  alternates: { canonical: "https://sefgh.org/faq" },
};

const keysAvailable = process.env.NEXT_PUBLIC_SEFGH_KEYS_V1 === "1";

// SUPPORT-001 (owner's pick P1; answers rewritten from the code, R-267). Each
// question is a section, so the rail lists the questions and each one can be
// linked (#is-sefgh-free).
export default function FAQPage() {
  return (
    <SupportPage title="Frequently asked questions">
      {faqItems({ keysAvailable }).map(({ q, a }) => (
        <section key={q}>
          <h2>{q}</h2>
          <p>{a}</p>
        </section>
      ))}
    </SupportPage>
  );
}
