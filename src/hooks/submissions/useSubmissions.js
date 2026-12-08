'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { logError } from '@/lib/error-tracking'
import { fetchGitHubRepoData } from '@/lib/github-api'
import { useSendNotification } from '@/hooks/useSendNotification'
import { deleteOutcome, savedNotification, submissionError } from '@/lib/submissions/submissions-view'

/**
 * The signed-in person's submissions (SUBMISSIONS-001). Loading is the old
 * page's query; submitting is the old dialog's steps, with the owner's
 * "saved" wording (R-282); deleting asks for the deleted row back, so a
 * delete the database refuses is reported as a failure (R-283).
 */
export const useSubmissions = (user) => {
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [supabase] = useState(() => createClient())
  const { sendToSelf } = useSendNotification()

  const fetchSubmissions = useCallback(async () => {
    if (!user) return

    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('repo_submissions')
        .select('*')
        .eq('user_id', user.id)
        .order('submitted_at', { ascending: false })

      if (error) throw error

      setSubmissions(data || [])
    } catch (error) {
      console.error('Error fetching submissions:', error)
      logError('submissions_fetch_failed', error, { userId: user?.id })
      toast.error('Failed to load submissions')
    } finally {
      setLoading(false)
    }
  }, [user, supabase])

  useEffect(() => {
    if (user) {
      fetchSubmissions()
    }
  }, [user, fetchSubmissions])

  /** Returns true when the submission was saved. */
  const submit = useCallback(async ({ url, title, description }) => {
    const problem = submissionError({ url, title, description })
    if (problem) {
      toast.error(problem)
      return false
    }
    const cleanUrl = url.trim()
    let toastId = toast.loading('Checking the repository…')
    try {
      // Reads are limited to the person's own rows, so this only catches a
      // project they already submitted themselves (R-284).
      const { data: existing } = await supabase
        .from('repo_submissions')
        .select('id')
        .eq('url', cleanUrl)
        .maybeSingle()
      if (existing) {
        toast.error('You have already submitted this repository', { id: toastId })
        return false
      }

      const githubData = await fetchGitHubRepoData(cleanUrl)

      const { data, error } = await supabase
        .from('repo_submissions')
        .insert({
          user_id: user.id,
          url: cleanUrl,
          title: title.trim(),
          description: description.trim(),
          tags: githubData.tags || [],
        })
        .select()
        .single()
      if (error) throw error

      setSubmissions((prev) => [data, ...prev])
      toast.success('Project submitted', { id: toastId, description: 'It is saved to your submissions.' })
      toastId = null

      const note = savedNotification(title)
      await sendToSelf(note.title, note.message, note.type, note.link)
      return true
    } catch (error) {
      console.error('Submission error:', error)
      logError('submission_failed', error, { userId: user?.id })
      const message =
        error.message === 'Repository not found'
          ? "That repository doesn't exist or is private."
          : error.message || 'Please try again later.'
      toast.error('Failed to submit project', { id: toastId ?? undefined, description: message })
      return false
    }
  }, [supabase, user, sendToSelf])

  const handleDelete = useCallback(async (submissionId) => {
    // Optimistic update
    const backup = submissions
    setSubmissions(prev => prev.filter(s => s.id !== submissionId))

    try {
      const result = await supabase
        .from('repo_submissions')
        .delete()
        .eq('id', submissionId)
        .eq('user_id', user.id) // Security: ensure user owns the submission
        .select('id')

      const outcome = deleteOutcome(result)
      if (outcome === 'failed') throw result.error
      if (outcome === 'not-deleted') {
        setSubmissions(backup)
        logError('submission_delete_refused', new Error('No row deleted'), { submissionId, userId: user?.id })
        toast.error("Couldn't delete this submission", { description: 'It is still saved. Please try again later.' })
        return
      }

      toast.success('Submission deleted')
    } catch (error) {
      // Rollback on error
      setSubmissions(backup)
      console.error('Delete failed:', error)
      logError('submission_delete_failed', error, { submissionId, userId: user?.id })
      toast.error("Failed to delete submission")
    }
  }, [submissions, supabase, user])

  return {
    submissions,
    loading,
    submit,
    handleDelete,
    refetch: fetchSubmissions
  }
}
