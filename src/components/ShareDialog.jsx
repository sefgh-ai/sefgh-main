"use client"

import { useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { LinkSimpleIcon, CopyIcon, CheckIcon, GlobeIcon, LockIcon, XLogoIcon, FacebookLogoIcon, LinkedinLogoIcon, TrashIcon } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { useSendNotification, NotificationTemplates } from '@/hooks/useSendNotification'
import { fetchWithSession } from '@/lib/supabase/session-fetch'

// Visibility is a choice, not the action, so it shows its state by fill and
// edge. Create share link is the one green button here.
const CHOICE = 'border-border bg-transparent text-muted-foreground'
const CHOICE_ON = 'border-input bg-accent text-accent-foreground hover:bg-accent'

export default function ShareDialog({ open, onOpenChange, conversation, snapshot, onAfterShare }) {
  const [title, setTitle] = useState(conversation?.title || '')
  const [summary, setSummary] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [creating, setCreating] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const { sendFromTemplate } = useSendNotification()

  const canShare = conversation && Array.isArray(snapshot) && snapshot.length > 0

  const doShare = async () => {
    if (!canShare) return
    setCreating(true)
    try {
      const res = await fetchWithSession(`/api/conversations/${conversation.id}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic, title: title || conversation.title, summary }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to create link')
      setShareUrl(json.url)
      toast.success('Share link ready')
      
      // Send notification
      await sendFromTemplate(null, NotificationTemplates.conversationShared(title || conversation?.title || 'Conversation'))
      
      onAfterShare?.(json)
    } catch (e) {
      toast.error(e.message)
    } finally {
      setCreating(false)
    }
  }

  const deleteShare = async () => {
    try {
      const res = await fetchWithSession(`/api/conversations/${conversation.id}/share`, { method: 'DELETE' })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        throw new Error(j.error || 'Failed to delete share')
      }
      setShareUrl('')
      toast.success('Share link deleted')
    } catch (e) {
      toast.error(e.message)
    }
  }

  const copyLink = async () => {
    if (!shareUrl) return
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const shareTo = (platform) => {
    const text = encodeURIComponent(`Check out this AI chat: ${title || conversation?.title || ''}`)
    const url = encodeURIComponent(shareUrl)
    if (!url) return
    let target = ''
    switch (platform) {
      case 'twitter':
        target = `https://twitter.com/intent/tweet?text=${text}&url=${url}`
        break
      case 'linkedin':
        target = `https://www.linkedin.com/sharing/share-offsite/?url=${url}`
        break
      case 'facebook':
        target = `https://www.facebook.com/sharer/sharer.php?u=${url}`
        break
      default:
        return
    }
    window.open(target, '_blank', 'noopener,noreferrer')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share Conversation</DialogTitle>
          <DialogDescription>
            Create a link to share this chat. Choose visibility and add a short summary.
          </DialogDescription>
        </DialogHeader>

        {/* Visibility */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" aria-pressed={isPublic} className={isPublic ? CHOICE_ON : CHOICE} onClick={() => setIsPublic(true)}>
            <GlobeIcon className="h-4 w-4 mr-2" /> Public
          </Button>
          <Button variant="outline" size="sm" aria-pressed={!isPublic} className={!isPublic ? CHOICE_ON : CHOICE} onClick={() => setIsPublic(false)}>
            <LockIcon className="h-4 w-4 mr-2" /> Private
          </Button>
          <Badge variant="secondary" className="ml-auto">
            {snapshot?.length || 0} messages
          </Badge>
        </div>

        {/* Title */}
        <div className="space-y-1">
          <label htmlFor="share-title" className="text-sm font-medium">Title</label>
          <Input id="share-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Conversation title" />
        </div>

        {/* Summary */}
        <div className="space-y-1">
          <label htmlFor="share-summary" className="text-sm font-medium">Summary</label>
          <Textarea id="share-summary" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Short description to help others understand the chat" rows={3} />
        </div>

        {/* Create / Link */}
        {!shareUrl ? (
          <Button onClick={doShare} disabled={!canShare || creating}>
            <LinkSimpleIcon className="h-4 w-4 mr-2" />
            {creating ? 'Creating...' : 'Create share link'}
          </Button>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Input readOnly aria-label="Share link" value={shareUrl} />
              <Button variant="outline" onClick={copyLink} aria-label={copied ? 'Copied' : 'Copy link'}>
                {copied ? <CheckIcon className="h-4 w-4 text-success" aria-hidden="true" /> : <CopyIcon className="h-4 w-4" aria-hidden="true" />}
              </Button>
              <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={deleteShare} aria-label="Delete share link">
                <TrashIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">Post it on socials:</span>
              <Button variant="ghost" size="sm" onClick={() => shareTo('twitter')}>
                <XLogoIcon className="h-4 w-4 mr-2" /> Twitter
              </Button>
              <Button variant="ghost" size="sm" onClick={() => shareTo('linkedin')}>
                <LinkedinLogoIcon className="h-4 w-4 mr-2" /> LinkedIn
              </Button>
              <Button variant="ghost" size="sm" onClick={() => shareTo('facebook')}>
                <FacebookLogoIcon className="h-4 w-4 mr-2" /> Facebook
              </Button>
            </div>
            <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              Public links can be reshared. Share responsiblyOpens in a new window, deleteOpens in a new window at any time. If sharing with third parties, their policies apply.
            </div>
          </div>
        )}

        <Separator />

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
