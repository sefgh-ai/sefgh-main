import { repoTone } from "@/lib/repo-tone";

// Preserve the current feed or conversation while the repository opens.
export default function RepoLink({ href, children, ...props }) {
  const fullName = href.startsWith("/repo/") ? href.slice("/repo/".length) : null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Open repository in a new tab"
      data-tone={fullName ? repoTone(fullName) : undefined}
      {...props}
    >
      {children}
    </a>
  );
}
