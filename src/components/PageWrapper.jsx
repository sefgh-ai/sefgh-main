"use client";

import { usePathname } from "next/navigation";
import { memo } from "react";
import Footer from "./Footer";

const PageWrapper = memo(function PageWrapper({ children }) {
  const pathname = usePathname();

  // Don't show footer on landing page or 404 page
  const isLandingPage = pathname === "/";
  const is404Page = pathname && !pathname.match(/^\/[a-z-]+$/);

  // Pages with their own sidebar layout handle footer internally
  const hasOwnLayout =
    pathname === "/home" ||
    pathname === "/search" ||
    pathname === "/chat" ||
    pathname === "/trending" ||
    pathname === "/profile" ||
    pathname === "/playground" ||
    // STARRED-HISTORY-001: the redesigned Starred and History pages.
    pathname === "/starred" ||
    pathname === "/history" ||
    // SETTINGS-001: the redesigned Settings console.
    pathname === "/settings" ||
    // NOTIFICATIONS-001: the redesigned Notifications page.
    pathname === "/notifications" ||
    // AUTH-001: Login and Signup are one seamless full-screen page.
    pathname === "/login" ||
    pathname === "/signup" ||
    // SHARED-001: the redesigned shared-chat page has its own header.
    pathname?.startsWith("/s/") ||
    pathname === "/submissions" ||
    // REPO-001: the redesigned repository page has the app rail and its own
    // floating action bar, like Home and Search.
    pathname?.startsWith("/repo/");

  // Pages that use AppFooter (big main site footer) - don't add small Footer
  const hasAppFooter =
    pathname === "/about" ||
    pathname === "/brand" ||
    pathname === "/careers" ||
    pathname === "/contact" ||
    pathname === "/pricing" ||
    pathname === "/cookie-policy" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/accessibility" ||
    // LEGAL-001: the legal pages carry the landing footer.
    pathname === "/code-of-conduct" ||
    // SUPPORT-001: the support pages carry the landing footer (R-266).
    pathname === "/help" ||
    pathname === "/docs" ||
    pathname === "/api-reference" ||
    pathname === "/faq" ||
    pathname === "/status" ||
    pathname === "/forum" ||
    pathname === "/versions" ||
    pathname === "/feedback" ||
    // COMPANY-001: the company pages carry the landing footer.
    pathname === "/download" ||
    pathname === "/business" ||
    pathname === "/links" ||
    // CONTENT-001: Blog and Research joined the company pages.
    pathname === "/blog" ||
    pathname === "/research";

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <div className="flex-1 flex flex-col min-h-0 overflow-auto">
        {children}
      </div>
      {!isLandingPage && !hasOwnLayout && !hasAppFooter && <Footer />}
    </div>
  );
});

export default PageWrapper;
