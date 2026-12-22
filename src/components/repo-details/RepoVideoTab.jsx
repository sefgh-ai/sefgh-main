'use client'

import { useState, useEffect, useCallback } from 'react'
import Image from 'next/image'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { PlayIcon, PlusIcon, TrashIcon, ArrowSquareOutIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { fetchWithSession } from '@/lib/supabase/session-fetch'

export function RepoVideoTab({ repoFullName }) {
  const { user } = useAuth()
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedVideo, setSelectedVideo] = useState(null)
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [newVideoUrl, setNewVideoUrl] = useState('')
  const [newVideoTitle, setNewVideoTitle] = useState('')
  const [newVideoDescription, setNewVideoDescription] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fetchVideos = useCallback(async () => {
    try {
      const response = await fetchWithSession(`/api/repo/videos?repo=${encodeURIComponent(repoFullName)}`)
      const data = await response.json()
      
      if (response.ok) {
        setVideos(data.videos || [])
        if (data.videos && data.videos.length > 0) {
          setSelectedVideo(data.videos[0])
        }
      }
    } catch (error) {
      console.error('Fetch videos error:', error)
    } finally {
      setLoading(false)
    }
  }, [repoFullName])

  useEffect(() => {
    fetchVideos()
  }, [fetchVideos])

  const handleAddVideo = async () => {
    if (!newVideoUrl.trim()) {
      toast.error('Please enter a video URL')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetchWithSession('/api/repo/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoFullName,
          videoUrl: newVideoUrl,
          title: newVideoTitle || null,
          description: newVideoDescription || null
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to add video')
      }

      setVideos([data.video, ...videos])
      if (!selectedVideo) {
        setSelectedVideo(data.video)
      }
      setNewVideoUrl('')
      setNewVideoTitle('')
      setNewVideoDescription('')
      setIsAddDialogOpen(false)
      toast.success('Video added successfully!')
    } catch (error) {
      console.error('Add video error:', error)
      toast.error(error.message || 'Failed to add video')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteVideo = async (videoId) => {
    if (!confirm('Are you sure you want to delete this video?')) return

    try {
      const response = await fetchWithSession(`/api/repo/videos?id=${videoId}`, {
        method: 'DELETE'
      })

      if (!response.ok) {
        throw new Error('Failed to delete video')
      }

      setVideos(videos.filter(v => v.id !== videoId))
      if (selectedVideo?.id === videoId) {
        setSelectedVideo(videos[0] || null)
      }
      toast.success('Video deleted')
    } catch (error) {
      console.error('Delete video error:', error)
      toast.error('Failed to delete video')
    }
  }

  const getEmbedUrl = (video) => {
    if (video.video_type === 'youtube') {
      const match = video.video_url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/)
      const videoId = match ? match[1] : null
      return videoId ? `https://www.youtube.com/embed/${videoId}` : null
    }
    return video.video_url
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="ui-skeleton h-64"></div>
        <div className="ui-skeleton h-4 w-3/4"></div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Add Video Button */}
      {user && (
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="secondary" className="ml-auto flex">
              <PlusIcon className="h-4 w-4" aria-hidden="true" />
              Add Video
            </Button>
          </DialogTrigger>
          <DialogContent className="dark text-foreground">
            <DialogHeader>
              <DialogTitle>Add Video</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Video URL *</label>
                <Input
                  placeholder="https://youtube.com/watch?v=... or GitHub video URL"
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Title (optional)</label>
                <Input
                  placeholder="Video title"
                  value={newVideoTitle}
                  onChange={(e) => setNewVideoTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Description (optional)</label>
                <Textarea
                  placeholder="Brief description of the video"
                  value={newVideoDescription}
                  onChange={(e) => setNewVideoDescription(e.target.value)}
                  rows={3}
                />
              </div>
              <Button
                onClick={handleAddVideo}
                disabled={isSubmitting}
                className="w-full"
              >
                {isSubmitting ? 'Adding...' : 'Add Video'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Video Player */}
      {selectedVideo ? (
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="aspect-video bg-black">
            {selectedVideo.video_type === 'youtube' && getEmbedUrl(selectedVideo) ? (
              <iframe
                src={getEmbedUrl(selectedVideo)}
                title={selectedVideo.title || 'Repository video'}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : selectedVideo.video_type === 'github' ? (
              <video
                src={selectedVideo.video_url}
                controls
                className="w-full h-full"
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <a
                  href={selectedVideo.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-link underline-offset-4 hover:text-foreground hover:underline"
                >
                  <ArrowSquareOutIcon className="h-5 w-5" aria-hidden="true" />
                  Open Video in New Tab
                </a>
              </div>
            )}
          </div>
          {selectedVideo.title && (
            <div className="p-4">
              <h3 className="mb-1 text-[15px] font-semibold">{selectedVideo.title}</h3>
              {selectedVideo.description && (
                <p className="text-sm text-muted-foreground">{selectedVideo.description}</p>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="px-4 py-12 text-center">
          <PlayIcon className="mx-auto mb-3 h-7 w-7 text-quiet" aria-hidden="true" />
          <p className="mb-2 text-sm text-muted-foreground">
            No videos available for this repository yet.
          </p>
          {user && (
            <p className="text-sm text-quiet">
              Click &quot;Add Video&quot; above to contribute a video!
            </p>
          )}
        </div>
      )}

      {/* Video List */}
      {videos.length > 1 && (
        <div className="space-y-2">
          <h4 className="font-semibold text-sm">More Videos</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {videos.filter(v => v.id !== selectedVideo?.id).map((video) => (
              <div
                key={video.id}
                className="relative rounded-xl border border-border p-3 transition-colors duration-150 focus-within:bg-secondary hover:bg-secondary"
              >
                <div className="flex gap-3">
                  {video.thumbnail_url && (
                    <Image
                      src={video.thumbnail_url}
                      alt={video.title || 'Video'}
                      width={96}
                      height={64}
                      unoptimized
                      className="h-16 w-24 rounded-md object-cover"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    {/* The title is the button and covers the card, so Delete can sit beside it. */}
                    <button
                      type="button"
                      onClick={() => setSelectedVideo(video)}
                      className="block max-w-full truncate rounded text-left text-sm font-medium after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                    >
                      {video.title || 'Untitled Video'}
                    </button>
                    <p className="text-xs capitalize text-quiet">
                      {video.video_type}
                    </p>
                  </div>
                  {user && user.id === video.uploaded_by && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative z-10 h-8 w-8 shrink-0"
                      aria-label={`Delete ${video.title || 'Untitled Video'}`}
                      onClick={() => handleDeleteVideo(video.id)}
                    >
                      <TrashIcon className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
