import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import RepoView from "@/components/repo-page/RepoView";
import RepoBusy from "@/components/repo-page/RepoBusy";
import { commitFontClassName } from "@/lib/fonts/commit";
import RecordRepoVisit from "@/components/repo-details/RecordRepoVisit";
import { fetchRepoForPage } from "@/lib/repo/repoData";
import { fetchSefghData } from "@/lib/repo/sefghData";

export default async function RepoDetailsPage({ params }) {
  const resolvedParams = await params;
  const { owner } = resolvedParams;
  const repoName = resolvedParams["repo-name"];

  console.log("Loading repo page:", { owner, repoName });

  // Fetch GitHub repository data through Go (contract version 2, BUG-075).
  const read = await fetchRepoForPage(owner, repoName);

  // GitHub could not answer (rate limit, outage): offer a retry, not a 404 (R-229).
  if (read.status === "busy") {
    return <RepoBusy fullName={`${owner}/${repoName}`} retryAfter={read.retryAfter} fontClassName={commitFontClassName} />;
  }
  // Renamed or moved on GitHub (R-334): votes and comments are kept by name, so
  // they belong on the page of the current one. Not a permanent redirect: GitHub
  // lets a new project take an old name.
  if (read.status === "moved") redirect(`/repo/${read.fullName}`);
  if (read.status !== "ok") {
    console.log("Repository not found:", `${owner}/${repoName}`);
    notFound();
  }
  const repoData = read.repo;

  // Fetch SEFGH-specific data, through Go (repo-page, profile; DATA-010)
  const supabase = await createClient();
  const sefghData = await fetchSefghData(supabase, `${owner}/${repoName}`);

  return (
    <>
      {/* HOME-001: remember the visit in this browser for Home's "Continue where you left off". */}
      <RecordRepoVisit
        name={`${owner}/${repoName}`}
        description={repoData.description || null}
        language={repoData.language || null}
      />
      {/* REPO-001: the redesigned page (the old RepoDetailsLayout stays in the repo until the clean-up). */}
      <RepoView
        repoData={repoData}
        sefghData={sefghData}
        owner={owner}
        repoName={repoName}
        fontClassName={commitFontClassName}
      />
    </>
  );
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const { owner } = resolvedParams;
  const repoName = resolvedParams["repo-name"];
  const read = await fetchRepoForPage(owner, repoName);

  if (read.status === "busy") {
    return { title: `${owner}/${repoName} - SEFGH`, robots: { index: false } };
  }
  if (read.status === "moved") {
    return { title: `${read.fullName} - SEFGH` };
  }
  if (read.status !== "ok") {
    return {
      title: "Repository Not Found",
    };
  }
  const repoData = read.repo;

  return {
    title: `${owner}/${repoName} - SEFGH`,
    description:
      repoData.description || `Explore ${owner}/${repoName} on SEFGH`,
    openGraph: {
      title: `${owner}/${repoName}`,
      description: repoData.description,
      images: [repoData.owner.avatar_url],
    },
  };
}
