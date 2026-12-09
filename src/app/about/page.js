import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";

export const metadata = {
  title: "About | SEFGH",
  description: "Why SEFGH exists and what it stands for.",
  alternates: { canonical: "https://sefgh.org/about" },
};

const values = [
  ["Developer-First", "Every feature is designed with developers in mind. We build tools we want to use ourselves."],
  ["Speed & Efficiency", "Find the right repository in seconds, not hours. Your time is valuable."],
  ["Open Source Love", "We champion open source and help surface hidden gems that deserve recognition."],
  ["Community Driven", "Our roadmap is shaped by user feedback. We build what you need."],
];

// COMPANY-001 (owner's pick C1; "Remove what isn't real"). Gone: the figures
// (50K+ users, 10M+ repositories, 100K+ searches, 99.9% uptime), the
// milestone timeline and "thousands of developers" (R-217), and the claim of
// semantic search (R-218). The story's first paragraph and the values stay.
export default function AboutPage() {
  return (
    <CompanyPage title="About SEFGH">
      <p>SEFGH helps developers find open source projects. We believe the best code shouldn&apos;t stay hidden—it should be discovered.</p>
      <section>
        <h2>Our story</h2>
        <p>
          SEFGH (Search Engine For GitHub) was born from frustration. As developers ourselves, we spent countless hours sifting through GitHub&apos;s millions of repositories, often missing brilliant projects simply because they didn&apos;t have the right keywords or enough stars.
        </p>
        <p>
          So we are building a search that starts from what you mean, not only the words you type. SEFGH can use AI to turn your description into a better GitHub search, and Scout, the chat assistant, helps you compare and understand what it finds.
        </p>
      </section>
      <section>
        <h2>What we stand for</h2>
        {values.map(([title, text]) => (
          <div key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </section>
      <section>
        <h2>Try it</h2>
        <p>
          <Link href="/search">Search for a project</Link>, <Link href="/chat">ask Scout</Link> or read <Link href="/docs">how SEFGH works</Link>.
        </p>
      </section>
    </CompanyPage>
  );
}
