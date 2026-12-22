'use client'

import { formatCompactNumber } from "@/lib/utils/formatters";
import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { ArrowFatUpIcon, ArrowFatDownIcon } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import { fetchWithSession } from '@/lib/supabase/session-fetch'

export function RepoVoteSection({ repoFullName, initialVotes, userVote }) {
  const { user } = useAuth()
  const [votes, setVotes] = useState(initialVotes || { upvotes: 0, downvotes: 0, net_votes: 0 })
  const [currentVote, setCurrentVote] = useState(userVote) // null, 'upvote', or 'downvote'
  const [isVoting, setIsVoting] = useState(false)

  const handleVote = async (voteType) => {
    if (!user) {
      toast.error('Please login to vote')
      return
    }

    if (isVoting) return

    setIsVoting(true)

    try {
      // Optimistic UI update
      let newVotes = { ...votes }
      let newCurrentVote = currentVote

      // If clicking same vote, remove it
      if (currentVote === voteType) {
        if (voteType === 'upvote') {
          newVotes.upvotes -= 1
          newVotes.net_votes -= 1
        } else {
          newVotes.downvotes -= 1
          newVotes.net_votes += 1
        }
        newCurrentVote = null
      }
      // If changing vote
      else if (currentVote) {
        if (currentVote === 'upvote') {
          newVotes.upvotes -= 1
          newVotes.downvotes += 1
          newVotes.net_votes -= 2
        } else {
          newVotes.downvotes -= 1
          newVotes.upvotes += 1
          newVotes.net_votes += 2
        }
        newCurrentVote = voteType
      }
      // If new vote
      else {
        if (voteType === 'upvote') {
          newVotes.upvotes += 1
          newVotes.net_votes += 1
        } else {
          newVotes.downvotes += 1
          newVotes.net_votes -= 1
        }
        newCurrentVote = voteType
      }

      setVotes(newVotes)
      setCurrentVote(newCurrentVote)

      // API call
      const response = await fetchWithSession('/api/repo/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoFullName,
          voteType: newCurrentVote
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to vote')
      }

      // Update with actual server data
      setVotes(data.votes)
      setCurrentVote(data.userVote)

    } catch (error) {
      console.error('Vote error:', error)
      toast.error(error.message || 'Failed to vote')
      
      // Revert optimistic update on error
      setVotes(initialVotes)
      setCurrentVote(userVote)
    } finally {
      setIsVoting(false)
    }
  }

  // Vote counts in short Indian units (K, L, Cr), the same on server and browser.
  const formatVotes = (count) => formatCompactNumber(count)

  return (
    <div className="flex items-center gap-0.5">
      {/* Upvote Button: your vote shows as a filled arrow on a raised tone */}
      <button
        type="button"
        onClick={() => handleVote('upvote')}
        disabled={isVoting}
        aria-label="Upvote"
        aria-pressed={currentVote === 'upvote'}
        className={cn("ui-icon-btn w-8 sm:w-9", currentVote === 'upvote' && "text-matte-sage hover:text-matte-sage")}
      >
        <ArrowFatUpIcon
          className="h-[18px] w-[18px]"
          weight={currentVote === 'upvote' ? "fill" : "regular"}
          aria-hidden="true"
        />
      </button>

      {/* Vote Count */}
      <div
        className="min-w-8 px-0.5 text-center text-sm font-semibold tabular-nums text-foreground"
        title={`${votes.upvotes} upvotes • ${votes.downvotes} downvotes`}
      >
        {formatVotes(votes.net_votes)}
      </div>

      {/* Downvote Button */}
      <button
        type="button"
        onClick={() => handleVote('downvote')}
        disabled={isVoting}
        aria-label="Downvote"
        aria-pressed={currentVote === 'downvote'}
        className={cn("ui-icon-btn w-8 sm:w-9", currentVote === 'downvote' && "text-matte-warn hover:text-matte-warn")}
      >
        <ArrowFatDownIcon
          className="h-[18px] w-[18px]"
          weight={currentVote === 'downvote' ? "fill" : "regular"}
          aria-hidden="true"
        />
      </button>

      {/* The split, where there is room; the total's tooltip has it everywhere */}
      <div className="hidden whitespace-nowrap px-2 text-xs text-quiet lg:block">
        {votes.upvotes} upvotes • {votes.downvotes} downvotes
      </div>
    </div>
  )
}
