import Link from "next/link";
import CompanyPage from "@/components/site-page/CompanyPage";
import { RSS_LINK, SOCIAL_LINKS } from "@/lib/company/company-view";
import styles from "@/components/site-page/site-page.module.css";

export const metadata = {
  title: "Links | SEFGH",
  description: "Where to find SEFGH: accounts, resources and policies.",
  alternates: { canonical: "https://sefgh.org/links" },
};

const resources = [
  { href: "/docs", name: "Documentation", text: "Learn how to use SEFGH effectively" },
  { href: "/api-reference", name: "API Reference", text: "Integrate SEFGH into your applications" },
  { href: "/blog", name: "Blog", text: "Read our latest articles and updates" },
  { href: "/versions", name: "Changelog", text: "See what's new in SEFGH" },
];

const groups = [
  ["Company", [["/about", "About Us"], ["/careers", "Careers"], ["/contact", "Contact"], ["/pricing", "Pricing"], ["/business", "For teams"], ["/brand", "Brand Assets"]]],
  ["Legal", [["/privacy", "Privacy Policy"], ["/terms", "Terms & Conditions"], ["/cookie-policy", "Cookie Policy"], ["/accessibility", "Accessibility"], ["/code-of-conduct", "Code of Conduct"]]],
];

// COMPANY-001 (owner's pick C1). Same links as before, minus the second
// Terms entry ("Terms of Service" and "Terms of Use" both went to /terms).
// The social accounts are unchanged and not yet confirmed (R-276); Blog RSS
// stays although the feed does not exist yet (R-051, owner deferred).
export default function LinksPage() {
  return (
    <CompanyPage title="Links & Resources">
      <p>Find all the important links to connect with us, explore our resources, and stay updated.</p>
      <section>
        <h2>Connect with us</h2>
        <div className={styles.tiles}>
          {SOCIAL_LINKS.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className={styles.tile}>
              <b>{l.name}</b>
              <span>{l.description}</span>
            </a>
          ))}
          <a href={RSS_LINK.url} className={styles.tile}>
            <b>{RSS_LINK.name}</b>
            <span>{RSS_LINK.description}</span>
          </a>
        </div>
      </section>
      <section>
        <h2>Resources</h2>
        <div className={styles.tiles}>
          {resources.map((l) => (
            <Link key={l.href} href={l.href} className={styles.tile}>
              <b>{l.name}</b>
              <span>{l.text}</span>
            </Link>
          ))}
        </div>
      </section>
      {groups.map(([label, links]) => (
        <section key={label}>
          <h2>{label}</h2>
          <ul>
            {links.map(([href, name]) => (
              <li key={href}>
                <Link href={href}>{name}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </CompanyPage>
  );
}
