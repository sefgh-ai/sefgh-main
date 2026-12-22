'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { ChatIcon, ArrowFatUpIcon, ArrowFatDownIcon, ArrowBendUpLeftIcon, DotsThreeVerticalIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useSendNotification } from '@/hooks/useSendNotification'
import { fetchWithSession } from '@/lib/supabase/session-fetch'
import styles from '@/components/home/home.module.css'

// Format date consistently for SSR
const formatDate = (dateString) => {
  if (!dateString) return ''
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  
  if (diffMins < 1) return 'just now'
  if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`
  
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`
}

// Single comment component (Reddit-style)
function Comment({ comment, onReply, onVote, onDelete, depth = 0 }) {
  const { user } = useAuth()
  const [showReplyForm, setShowReplyForm] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleReplySubmit = async () => {
    if (!replyText.trim()) {
      toast.error('Comment cannot be empty')
      return
    }

    setIsSubmitting(true)
    try {
      await onReply(comment.id, replyText)
      setReplyText('')
      setShowReplyForm(false)
      toast.success('Reply posted!')
    } catch (error) {
      toast.error('Failed to post reply')
    } finally {
      setIsSubmitting(false)
    }
  }

  const netVotes = comment.upvotes - comment.downvotes

  return (
    <div className={cn(depth > 0 && "ml-2 border-l border-border pl-3 sm:ml-4 sm:pl-6")}>
      <div className={depth > 0 ? "py-3" : "py-5"}>
        {/* Comment Header */}
        <div className="mb-2 flex items-start gap-3">
          <Avatar className="h-8 w-8">
            <AvatarImage src={comment.user_avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.user_id}`} />
            <AvatarFallback>
              {comment.user_name?.[0]?.toUpperCase() || comment.user_email?.[0]?.toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>
          
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-x-2">
              <span className="text-sm font-semibold">
                {comment.user_name || comment.user_email?.split('@')[0] || 'Anonymous User'}
              </span>
              <span className="text-xs text-quiet">
                {formatDate(comment.created_at)}
              </span>
              {comment.is_edited && (
                <span className="text-xs italic text-quiet">(edited)</span>
              )}
            </div>
            
            {/* Comment Text */}
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
              {comment.comment_text}
            </p>
          </div>

          {/* Options Menu */}
          {user && user.id === comment.user_id && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Comment options" className="ui-icon-btn h-8 w-8">
                  <DotsThreeVerticalIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="dark text-foreground">
                <DropdownMenuItem onClick={() => onDelete(comment.id)}>
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Comment Actions */}
        <div className="ml-9 flex items-center gap-2 text-sm">
          {/* Vote Buttons */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              aria-label="Upvote comment"
              className="ui-icon-btn h-8 w-8"
              onClick={() => onVote(comment.id, 'upvote')}
            >
              <ArrowFatUpIcon className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className={cn("min-w-6 text-center text-[13px] font-medium tabular-nums", netVotes === 0 ? "text-quiet" : "text-foreground")}>
              {netVotes}
            </span>
            <button
              type="button"
              aria-label="Downvote comment"
              className="ui-icon-btn h-8 w-8"
              onClick={() => onVote(comment.id, 'downvote')}
            >
              <ArrowFatDownIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Reply Button */}
          {user && depth < 5 && (
            <button
              type="button"
              onClick={() => setShowReplyForm(!showReplyForm)}
              aria-expanded={showReplyForm}
              className="ui-btn ui-btn-sm ui-btn-quiet h-8 gap-1.5 px-2.5 font-medium"
            >
              <ArrowBendUpLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Reply
            </button>
          )}
        </div>

        {/* Reply Form */}
        {showReplyForm && (
          <div className="ml-11 mt-3 space-y-2.5">
            <Textarea
              placeholder="Write your reply..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              className="min-h-[80px]"
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={handleReplySubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Posting...' : 'Post Reply'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowReplyForm(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Nested Replies - Will implement recursive loading later */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="pb-3">
          {comment.replies.map((reply) => (
            <Comment
              key={reply.id}
              comment={reply}
              onReply={onReply}
              onVote={onVote}
              onDelete={onDelete}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function RepoCommentsSection({ repoFullName, initialComments }) {
  const { user } = useAuth()
  const { sendToSelf } = useSendNotification()
  const [comments, setComments] = useState(initialComments || [])
  const [newComment, setNewComment] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sortBy, setSortBy] = useState('newest') // 'newest', 'popular', 'controversial'

  const handleCommentSubmit = async () => {
    if (!user) {
      toast.error('Please login to comment')
      return
    }

    if (!newComment.trim()) {
      toast.error('Comment cannot be empty')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetchWithSession('/api/repo/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoFullName,
          commentText: newComment,
          parentId: null
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to post comment')
      }

      setComments([data.comment, ...comments])
      setNewComment('')
      toast.success('Comment posted!')
      
      // Send notification for first-time commenters
      await sendToSelf(
        "Comment Posted! 💬",
        `Your comment on ${repoFullName} has been posted. Join the discussion!`,
        "success",
        `/repo/${repoFullName}`
      )
    } catch (error) {
      console.error('Comment error:', error)
      toast.error(error.message || 'Failed to post comment')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReply = async (parentId, replyText) => {
    if (!user) {
      toast.error('Please login to reply')
      throw new Error('Not authenticated')
    }

    const response = await fetchWithSession('/api/repo/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repoFullName,
        commentText: replyText,
        parentId: parentId
      })
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Failed to post reply')
    }

    // Add reply to nested comments recursively
    const addReplyToComment = (comments, parentId, newReply) => {
      return comments.map(comment => {
        if (comment.id === parentId) {
          return {
            ...comment,
            replies: [...(comment.replies || []), newReply]
          }
        }
        if (comment.replies && comment.replies.length > 0) {
          return {
            ...comment,
            replies: addReplyToComment(comment.replies, parentId, newReply)
          }
        }
        return comment
      })
    }

    setComments(addReplyToComment(comments, parentId, data.comment))
  }

  const handleVote = async (commentId, voteType) => {
    if (!user) {
      toast.error('Please login to vote')
      return
    }

    try {
      const response = await fetchWithSession('/api/repo/comments/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commentId,
          voteType
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to vote')
      }

      // Update comment in state
      setComments(comments.map(comment => 
        comment.id === commentId 
          ? { ...comment, upvotes: data.upvotes, downvotes: data.downvotes }
          : comment
      ))
    } catch (error) {
      console.error('Vote error:', error)
      toast.error('Failed to vote')
    }
  }

  const handleDelete = async (commentId) => {
    if (!confirm('Are you sure you want to delete this comment?')) return

    try {
      const response = await fetchWithSession(`/api/repo/comments?id=${commentId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error('Failed to delete comment')
      }

      setComments(comments.filter(c => c.id !== commentId))
      toast.success('Comment deleted')
    } catch (error) {
      console.error('Delete error:', error)
      toast.error('Failed to delete comment')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={`flex items-center gap-2 text-lg font-bold ${styles.display}`}>
          <ChatIcon className="h-5 w-5 text-quiet" aria-hidden="true" />
          Comments ({comments.length})
        </h2>
        
        {/* Sort Options */}
        <div className={styles.tabs} role="group" aria-label="Sort comments">
          <button
            type="button"
            aria-pressed={sortBy === 'newest'}
            className={cn(styles.tab, sortBy === 'newest' && styles.tabOn, styles.focusRing)}
            onClick={() => setSortBy('newest')}
          >
            Newest
          </button>
          <button
            type="button"
            aria-pressed={sortBy === 'popular'}
            className={cn(styles.tab, sortBy === 'popular' && styles.tabOn, styles.focusRing)}
            onClick={() => setSortBy('popular')}
          >
            Popular
          </button>
        </div>
      </div>

      {/* New Comment Form */}
      {user ? (
        <div>
          <Textarea
            placeholder="Share your thoughts about this repository..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            className="mb-3 min-h-[100px]"
          />
          <Button
            onClick={handleCommentSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Posting...' : 'Post Comment'}
          </Button>
        </div>
      ) : (
        <p className="rounded-xl bg-secondary px-4 py-3 text-center text-sm text-muted-foreground">
          Please login to post a comment
        </p>
      )}

      {/* Comments List */}
      <div className="divide-y divide-border border-t border-border">
        {comments.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <ChatIcon className="mx-auto mb-3 h-7 w-7 text-quiet" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              No comments yet. Be the first to share your thoughts!
            </p>
          </div>
        ) : (
          comments.map((comment) => (
            <Comment
              key={comment.id}
              comment={comment}
              onReply={handleReply}
              onVote={handleVote}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>
    </div>
  )
}
