import { sitemapEntries } from "@/lib/site/public-pages";

// CONTENT-001: Next.js serves this as /sitemap.xml.
export default function sitemap() {
  return sitemapEntries();
}
