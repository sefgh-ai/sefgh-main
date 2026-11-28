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
  const cardClass = compact ? "p-0 border-0 bg-transparent shadow-none" : "p-6 bg-card/50"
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
    <div className="space-y-6">
      {/* Overall Rating Display */}
      <Card className={cardClass}>
        <div className={compact ? "mb-2 flex flex-col gap-3" : "flex items-center justify-between mb-4"}>
          <div>
            <h3 className="text-lg font-semibold mb-1">SEFGH Community Rating</h3>
            <p className="text-sm text-muted-foreground">
              {ratings.total === 0 ? 'No ratings yet' : `Based on ${ratings.total} rating${ratings.total > 1 ? 's' : ''}`}
            </p>
          </div>
          <div className={compact ? "flex items-center gap-3" : "text-center"}>
            <div className="text-4xl font-bold text-yellow-500">
              {ratings.average > 0 ? (Math.round(ratings.average * 10) / 10).toString() : '-'}
            </div>
            <div className="flex gap-0.5 mt-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <StarIcon
                  key={star}
                  className={cn(
                    "h-5 w-5",
                    star <= Math.round(ratings.average)
                      ? "text-yellow-500"
                      : "text-muted-foreground"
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
        <Card className={cardClass}>
          <h3 className="text-lg font-semibold mb-4">
            {userRating ? 'Your Rating' : 'Rate this Repository'}
          </h3>
          
          {/* Star Rating */}
          <div className="flex gap-2 mb-4">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Rate ${star} ${star === 1 ? "star" : "stars"}`}
                aria-pressed={myRating === star}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => setMyRating(star)}
                className="transition-transform hover:scale-110"
              >
                <StarIcon
                  className={cn(
                    "h-8 w-8 cursor-pointer transition-colors",
                    star <= (hoverRating || myRating)
                      ? "text-yellow-500"
                      : "text-muted-foreground"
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
            className="mb-4 min-h-[100px]"
          />

          <Button
            onClick={handleRatingSubmit}
            disabled={isSubmitting || myRating === 0}
          >
            {isSubmitting ? 'Submitting...' : userRating ? 'Update Rating' : 'Submit Rating'}
          </Button>
        </Card>
      ) : (
        <Card className={cn(cardClass, "text-center")}>
          <p className="text-muted-foreground">
            Please login to rate this repository
          </p>
        </Card>
      )}
    </div>
  )
}
