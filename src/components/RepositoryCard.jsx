"use client";

import { formatCompactNumber } from "@/lib/utils/formatters";
import { useState } from "react";
import {
  StarIcon,
  GitForkIcon,
  ClockIcon,
  ScalesIcon,
  CopyIcon,
  DownloadSimpleIcon,
  ArrowSquareOutIcon,
  BookmarkSimpleIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import RepoLink from "@/components/RepoLink";
import { useAuth } from "@/contexts/AuthContext";
import { fetchWithSession } from "@/lib/supabase/session-fetch";
import { languageColor } from "@/lib/lang-colors";

export function RepositoryCard({ repo }) {
  const { user } = useAuth();
  const [isStarred, setIsStarred] = useState(false);
  const [isStarring, setIsStarring] = useState(false);

  const formatDate = (dateString) => {
    // A missing or unreadable date shows nothing, never "NaN years ago" (R-225).
    if (!dateString) return null;
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return null;
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  };

  const handleCopyUrl = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(repo.html_url);
    toast.success("Repository URL copied!");
  };

  const handleClone = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(repo.clone_url);
    toast.success("Clone URL copied!");
  };

  const handleOpenGitHub = (e) => {
    e.stopPropagation();
    window.open(repo.html_url, "_blank");
  };

  const handleStar = async (e) => {
    e.stopPropagation();

    if (!user) {
      toast.error("Please login to save repositories");
      return;
    }

    if (isStarring) return;
    setIsStarring(true);

    try {
      if (isStarred) {
        // Remove from collection
        const response = await fetchWithSession(
          `/api/repo/collect?repo=${encodeURIComponent(repo.full_name)}`,
          {
            method: "DELETE",
          }
        );

        if (!response.ok) {
          throw new Error("Failed to remove from starred");
        }

        setIsStarred(false);
        toast.success("Removed from starred");
      } else {
        // Add to collection
        const response = await fetchWithSession("/api/repo/collect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            repoFullName: repo.full_name,
            collectionName: "default",
          }),
        });

        if (!response.ok) {
          if (response.status === 409) {
            toast.info("Already in your starred list");
            setIsStarred(true);
            return;
          }
          throw new Error("Failed to star repository");
        }

        setIsStarred(true);
        toast.success("Added to starred!");
      }
    } catch (error) {
      console.error("Star error:", error);
      toast.error(error.message || "Failed to update starred");
    } finally {
      setIsStarring(false);
    }
  };

  return (
    <div
      className="group relative cursor-pointer rounded-xl border border-border bg-card p-5 text-card-foreground transition-colors duration-150 hover:bg-secondary"
    >
      {/* Repository Name */}
      <div className="mb-2">
        <h3 className="break-words text-[15px] font-semibold text-foreground underline-offset-4 group-hover:underline">
          <RepoLink href={`/repo/${repo.full_name}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-ring">
            {repo.full_name}
          </RepoLink>
        </h3>
      </div>

      {/* Description */}
      <p className="mb-4 line-clamp-3 min-h-[60px] text-sm text-muted-foreground">
        {repo.description || "No description provided"}
      </p>

      {/* Statistics Row */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <StarIcon className="h-3.5 w-3.5 text-quiet" aria-hidden="true" />
          <span className="tabular-nums">
            {formatCompactNumber(repo.stargazers_count)}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <GitForkIcon className="h-3.5 w-3.5 text-quiet" aria-hidden="true" />
          <span className="tabular-nums">{formatCompactNumber(repo.forks_count)}</span>
        </div>
        {repo.language && (
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: languageColor(repo.language) }} aria-hidden="true" />
            <span>{repo.language}</span>
          </div>
        )}
      </div>

      {/* Metadata Row */}
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-quiet">
        {formatDate(repo.updated_at) && (
          <div className="flex items-center gap-1.5">
            <ClockIcon className="h-3 w-3" />
            <span>Updated {formatDate(repo.updated_at)}</span>
          </div>
        )}
        {repo.license && (
          <div className="flex items-center gap-1.5">
            <ScalesIcon className="h-3 w-3" />
            <span>{repo.license.name}</span>
          </div>
        )}
      </div>

      {/* Action Buttons: on hover, on keyboard focus, and always on touch */}
      <div className="relative flex flex-wrap gap-2 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        <Button
          variant={isStarred ? "secondary" : "outline"}
          size="sm"
          className={`flex-1 ${isStarred ? "[&_svg]:text-success" : ""}`}
          aria-pressed={isStarred}
          onClick={handleStar}
          disabled={isStarring}
          title={isStarred ? "Remove from starred" : "Add to starred"}
        >
          {isStarred ? (
            <>
              <BookmarkSimpleIcon weight="fill" className="h-3.5 w-3.5" aria-hidden="true" />
              Starred
            </>
          ) : (
            <>
              <BookmarkSimpleIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Star
            </>
          )}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={handleCopyUrl}
          title="Copy repository URL"
        >
          <CopyIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Copy
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={handleClone}
          title="Copy clone URL"
        >
          <DownloadSimpleIcon className="h-3.5 w-3.5" aria-hidden="true" />
          Clone
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={handleOpenGitHub}
          title="Open on GitHub"
        >
          <ArrowSquareOutIcon className="h-3.5 w-3.5" aria-hidden="true" />
          GitHub
        </Button>
      </div>
    </div>
  );
}
