import Link from "next/link";
import LegalDocument from "@/components/legal-page/LegalDocument";
import { CONTACT_EMAIL } from "@/lib/site/public-pages";

export const metadata = {
  title: "Code of Conduct | SEFGH",
  description: "Community expectations and enforcement guidelines.",
  alternates: { canonical: "/code-of-conduct" },
};

const rules = [
  "Be respectful and inclusive; no harassment or hateful conduct.",
  "Assume positive intent; disagree constructively.",
  "No spam, self-promotion, or unauthorized ads.",
  "Keep credentials and sensitive data out of posts and code samples.",
  "Follow applicable laws and GitHub terms when sharing code.",
];

// LEGAL-001 (owner's pick D1): the same words as before in the legal-page
// shell. The two notes addressed to the site's builders stay until the owner
// decides (bug register R-264); the Terms link now goes to /terms.
export default function CodeOfConductPage() {
  return (
    <LegalDocument title="Our community pledge">
      <p>Guidelines for respectful collaboration. Replace or extend these as needed.</p>
      <ul>
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <section>
        <h2>Reporting</h2>
        <p>
          Report violations to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We may warn, suspend, or remove users based on severity.
        </p>
        <p>This is a placeholder policy; align with your legal counsel before launch.</p>
      </section>
      <p>
        See also <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy</Link>.
      </p>
    </LegalDocument>
  );
}
