'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { StarIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { fetchWithSession } from '@/lib/supabase/session-fetch'

// `compact` (REPO-001): for the narrow side column of the redesigned repo page;
// the score sits under the title and the inner cards lose their frame.
export function RepoRatingSection({ repoFullName, initialRatings, userRating, compact = false }) {
  const cardClass = compact ? "rounded-none border-0 bg-transparent p-0" : "p-6"
  const { user } = useAuth()
  const [ratings, setRatings] = useState(initialRatings || { total: 0, average: 0 })
  const [myRating, setMyRating] = useState(userRating?.rating || 0)
  const [hoverRating, setHoverRating] = useState(0)
  const [reviewText, setReviewText] = useState(userRating?.review_text || '')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleRatingSubmit = async () => {
    if (!user) {
      toast.error('Please login to rate')
      return
    }

    if (myRating === 0) {
      toast.error('Please select a rating')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetchWithSession('/api/repo/rating', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoFullName,
          rating: myRating,
          reviewText: reviewText.trim() || null
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to submit rating')
      }

      setRatings(data.ratings)
      toast.success('Rating submitted successfully!')
    } catch (error) {
      console.error('Rating error:', error)
      toast.error(error.message || 'Failed to submit rating')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Overall Rating Display */}
      <Card className={cardClass}>
        <div className={compact ? "mb-2 flex flex-col gap-3" : "flex items-center justify-between mb-4"}>
          <div>
            <h3 className="mb-1 text-[15px] font-semibold">SEFGH Community Rating</h3>
            <p className="text-sm text-muted-foreground">
              {ratings.total === 0 ? 'No ratings yet' : `Based on ${ratings.total} rating${ratings.total > 1 ? 's' : ''}`}
            </p>
          </div>
          <div className={compact ? "flex items-center gap-3" : "text-center"}>
            <div className="text-3xl font-bold tabular-nums text-foreground">
              {ratings.average > 0 ? (Math.round(ratings.average * 10) / 10).toString() : '-'}
            </div>
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <StarIcon
                  key={star}
                  className={cn(
                    "h-4 w-4",
                    star <= Math.round(ratings.average)
                      ? "text-warning"
                      : "text-quiet"
                  )}
                  weight={star <= Math.round(ratings.average) ? "fill" : "regular"}
                />
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* User Rating Form */}
      {user ? (
        <Card className={cn(cardClass, compact && "border-t border-border pt-5")}>
          <h3 className="mb-3 text-[15px] font-semibold">
            {userRating ? 'Your Rating' : 'Rate this Repository'}
          </h3>
          
          {/* Star Rating */}
          <div className="-ml-1.5 mb-3 flex gap-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Rate ${star} ${star === 1 ? "star" : "stars"}`}
                aria-pressed={myRating === star}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => setMyRating(star)}
                className="grid h-9 w-9 place-items-center rounded-lg transition-colors duration-150 hover:bg-secondary active:bg-accent"
              >
                <StarIcon
                  className={cn(
                    "h-6 w-6 transition-colors duration-150",
                    star <= (hoverRating || myRating)
                      ? "text-warning"
                      : "text-quiet"
                  )}
                  weight={star <= (hoverRating || myRating) ? "fill" : "regular"}
                />
              </button>
            ))}
            {myRating > 0 && (
              <span className="ml-2 text-sm text-muted-foreground self-center">
                {myRating} star{myRating > 1 ? 's' : ''}
              </span>
            )}
          </div>

          {/* Review Text */}
          <Textarea
            placeholder="Share your experience with this repository... (optional)"
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            className="mb-3 min-h-[92px]"
          />

          <Button
            variant="secondary"
            onClick={handleRatingSubmit}
            disabled={isSubmitting || myRating === 0}
          >
            {isSubmitting ? 'Submitting...' : userRating ? 'Update Rating' : 'Submit Rating'}
          </Button>
        </Card>
      ) : (
        <Card className={cn(cardClass, compact ? "border-t border-border pt-4" : "text-center")}>
          <p className="text-sm text-muted-foreground">
            Please login to rate this repository
          </p>
        </Card>
      )}
    </div>
  )
}
