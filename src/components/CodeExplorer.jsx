'use client'

import { formatCompactNumber } from "@/lib/utils/formatters";
import { useState, useEffect, useCallback } from "react"
import { ArrowLeftIcon, StarIcon, GitForkIcon, EyeIcon, ArrowSquareOutIcon, BugIcon, CopyIcon, FileTextIcon, ChartBarIcon, GitPullRequestIcon, GlobeIcon, InfoIcon, LockIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { MarkdownRenderer } from "@/components/MarkdownRenderer"
import { readmeUrlTransform } from "@/lib/github/readme-links"
import { languageColor } from "@/lib/lang-colors"

export function CodeExplorer({ repository, onClose }) {
  const [activeTab, setActiveTab] = useState('readme')
  const [repoDetails, setRepoDetails] = useState(null)
  const [loading, setLoading] = useState(true)

  const loadRepositoryDetails = useCallback(async () => {
    setLoading(true)
    try {
      const [owner, repo] = repository.full_name.split('/')
      const response = await fetch(`/api/github/repo/${owner}/${repo}`)
      const data = await response.json()
      setRepoDetails(data)
    } catch (error) {
      console.error('Error loading repository details:', error)
      toast.error('Failed to load repository details')
    } finally {
      setLoading(false)
    }
  }, [repository])

  useEffect(() => {
    if (repository) {
      loadRepositoryDetails()
    }
  }, [repository, loadRepositoryDetails])

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(repository.html_url)
    toast.success('Repository URL copied!')
  }


  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  if (!repository) return null

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="border-b border-border p-4">
        <div className="mb-3 flex items-center gap-2.5">
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close code explorer"
            className="h-9 w-9 flex-shrink-0 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div className="flex-1 min-w-0">
            <h2 className="truncate text-lg font-semibold">{repository.full_name}</h2>
            <p className="text-sm text-muted-foreground truncate">
              {repository.description || 'No description'}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 flex-wrap">
          <Button variant="secondary" size="sm" className="h-9 text-[13px]">
            <StarIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Star
          </Button>
          <Button variant="secondary" size="sm" className="h-9 text-[13px]">
            <GitForkIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Fork
          </Button>
          <Button variant="secondary" size="sm" className="h-9 text-[13px]">
            <EyeIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Watch
          </Button>
          <Button variant="secondary" size="sm" className="h-9 text-[13px]" onClick={handleCopyUrl}>
            <CopyIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Copy URL
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="h-9 text-[13px]"
            onClick={() => window.open(repository.html_url, '_blank')}
          >
            <ArrowSquareOutIcon className="mr-1.5 h-4 w-4" aria-hidden="true" />
            GitHub
          </Button>
        </div>

        {/* Topics */}
        {repository.topics && repository.topics.length > 0 && (
          <div className="flex gap-2 flex-wrap mt-3">
            {repository.topics.slice(0, 5).map((topic) => (
              <Badge key={topic} variant="secondary" className="rounded-[7px] text-[11px] font-normal text-muted-foreground">
                {topic}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
        <div className="flex-shrink-0 border-b border-border px-4">
          <TabsList className="h-12 w-full justify-start gap-1 rounded-none border-0 bg-transparent p-0 dark:bg-transparent">
            <TabsTrigger value="readme" className="h-9 gap-2 rounded-[10px] px-3 text-muted-foreground shadow-none hover:text-foreground data-[state=active]:bg-accent data-[state=active]:text-foreground data-[state=active]:shadow-none">
              <FileTextIcon className="h-4 w-4" />
              README
            </TabsTrigger>
            <TabsTrigger value="insights" className="h-9 gap-2 rounded-[10px] px-3 text-muted-foreground shadow-none hover:text-foreground data-[state=active]:bg-accent data-[state=active]:text-foreground data-[state=active]:shadow-none">
              <ChartBarIcon className="h-4 w-4" />
              Insights
            </TabsTrigger>
            <TabsTrigger value="details" className="h-9 gap-2 rounded-[10px] px-3 text-muted-foreground shadow-none hover:text-foreground data-[state=active]:bg-accent data-[state=active]:text-foreground data-[state=active]:shadow-none">
              <InfoIcon className="h-4 w-4" />
              Details
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="p-6">
            {loading ? (
              <div className="space-y-3" role="status" aria-label="Loading repository details">
                <div className="h-6 w-2/5 animate-pulse rounded-lg bg-muted" />
                <div className="h-4 w-full animate-pulse rounded-lg bg-muted" />
                <div className="h-4 w-11/12 animate-pulse rounded-lg bg-muted" />
                <div className="h-4 w-3/4 animate-pulse rounded-lg bg-muted" />
                <div className="h-32 w-full animate-pulse rounded-xl bg-muted" />
              </div>
            ) : (
              <>
                {/* README Tab */}
                <TabsContent value="readme" className="mt-0">
                  {repoDetails?.readme ? (
                    <div className="prose dark:prose-invert max-w-none">
                      <MarkdownRenderer content={repoDetails.readme} urlTransform={readmeUrlTransform(repository.full_name)} />
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      <FileTextIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>No README found</p>
                    </div>
                  )}
                </TabsContent>

                {/* Insights Tab */}
                <TabsContent value="insights" className="mt-0 space-y-6">
                  {/* Language Breakdown */}
                  {repoDetails?.languages && Object.keys(repoDetails.languages).length > 0 && (
                    <div>
                      <h3 className="mb-3 text-base font-semibold">Language Breakdown</h3>
                      <div className="space-y-2">
                        {Object.entries(repoDetails.languages)
                          .sort(([, a], [, b]) => b - a)
                          .map(([language, bytes]) => {
                            const total = Object.values(repoDetails.languages).reduce((a, b) => a + b, 0)
                            const percentage = ((bytes / total) * 100).toFixed(1)
                            return (
                              <div key={language}>
                                <div className="flex justify-between text-sm mb-1">
                                  <span className="flex items-center gap-2 font-medium">
                                    <i className="h-2.5 w-2.5 rounded-full" style={{ background: languageColor(language) }} aria-hidden="true" />
                                    {language}
                                  </span>
                                  <span className="text-muted-foreground">{percentage}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent">
                                  <div
                                    className="h-1.5 rounded-full bg-quiet"
                                    style={{ width: `${percentage}%` }}
                                  ></div>
                                </div>
                              </div>
                            )
                          })}
                      </div>
                    </div>
                  )}

                  {/* Repository Activity */}
                  <div>
                    <h3 className="mb-3 text-base font-semibold">Repository Activity</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="text-xl font-semibold tabular-nums">{formatCompactNumber(repository.stargazers_count)}</div>
                        <div className="text-sm text-muted-foreground">Stars</div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="text-xl font-semibold tabular-nums">{formatCompactNumber(repository.forks_count)}</div>
                        <div className="text-sm text-muted-foreground">Forks</div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="text-xl font-semibold tabular-nums">{formatCompactNumber(repository.watchers_count)}</div>
                        <div className="text-sm text-muted-foreground">Watchers</div>
                      </div>
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="text-xl font-semibold tabular-nums">{formatCompactNumber(repository.open_issues_count)}</div>
                        <div className="text-sm text-muted-foreground">Open Issues</div>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* Details Tab */}
                <TabsContent value="details" className="mt-0 space-y-6">
                  {/* General Information */}
                  <div>
                    <h3 className="mb-3 text-base font-semibold">General Information</h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Owner</span>
                        <span className="font-medium">{repository.owner.login}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Repository</span>
                        <span className="font-medium">{repository.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Visibility</span>
                        <Badge variant="secondary" className="gap-1.5">
                          {repository.private ? <LockIcon className="h-3.5 w-3.5" aria-hidden="true" /> : <GlobeIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                          {repository.private ? 'Private' : 'Public'}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Default Branch</span>
                        <span className="font-medium">{repository.default_branch}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Created</span>
                        <span className="font-medium">{formatDate(repository.created_at)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Last Updated</span>
                        <span className="font-medium">{formatDate(repository.updated_at)}</span>
                      </div>
                    </div>
                  </div>

                  {/* License */}
                  {repository.license && (
                    <div>
                      <h3 className="mb-3 text-base font-semibold">License</h3>
                      <div className="rounded-xl border border-border bg-card p-4">
                        <div className="font-medium">{repository.license.name}</div>
                      </div>
                    </div>
                  )}

                  {/* Links */}
                  <div>
                    <h3 className="mb-3 text-base font-semibold">Links</h3>
                    <div className="space-y-2">
                      {repository.homepage && (
                        <a
                          href={repository.homepage}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex w-fit items-center gap-2 text-sm text-link underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
                        >
                          <GlobeIcon className="h-4 w-4 text-quiet" aria-hidden="true" /> Homepage
                          <ArrowSquareOutIcon className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      <a
                        href={`${repository.html_url}/issues`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-fit items-center gap-2 text-sm text-link underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
                      >
                        <BugIcon className="h-4 w-4 text-quiet" aria-hidden="true" /> Issues
                        <ArrowSquareOutIcon className="h-3 w-3" aria-hidden="true" />
                      </a>
                      <a
                        href={`${repository.html_url}/pulls`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-fit items-center gap-2 text-sm text-link underline-offset-4 transition-colors duration-150 hover:text-foreground hover:underline"
                      >
                        <GitPullRequestIcon className="h-4 w-4 text-quiet" aria-hidden="true" /> Pull Requests
                        <ArrowSquareOutIcon className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </TabsContent>
              </>
            )}
          </div>
        </div>
      </Tabs>
    </div>
  )
}
