import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { createItdaNotification, fetchItdaSchemes } from './api'
import {
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  inputClass,
  labelClass,
} from '../super-admin/ui'

export default function ItdaAdminNotificationsPage() {
  const [scope, setScope] = useState('area')
  const [schemeId, setSchemeId] = useState('')
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const schemes = useQuery({
    queryKey: ['itda-admin', 'schemes'],
    queryFn: fetchItdaSchemes,
  })
  const sendNotification = useMutation({ mutationFn: createItdaNotification })

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')
    if (scope === 'scheme_applicants' && !schemeId) {
      setFormError('Choose a scheme.')
      return
    }
    try {
      const result = await sendNotification.mutateAsync({
        scope,
        title: title.trim(),
        message: message.trim(),
        ...(scope === 'scheme_applicants' ? { schemeId } : {}),
      })
      setSuccess(
        `In-app notification sent to ${result.recipientCount.toLocaleString()} student(s).`,
      )
      setTitle('')
      setMessage('')
    } catch (error) {
      setFormError(error.userMessage || error.message || 'Unable to send the notification.')
    }
  }

  return (
    <>
      <PageHeading
        title="Local notifications"
        description="Send an announcement to verified students in your ITDA, or target applicants to a scheme handled by your ITDA."
      />
      <p className="max-w-3xl rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-muted">
        Students receive an in-app notification. Email, SMS, and WhatsApp are also attempted only
        when each student has opted in and the channel is configured on the server.
      </p>
      <ErrorNotice error={schemes.error} onRetry={() => schemes.refetch()} />
      {schemes.isLoading ? (
        <Panel>
          <LoadingState label="Loading local schemes…" />
        </Panel>
      ) : (
        <Panel title="Compose notification" className="max-w-3xl">
          {success && (
            <p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-800">
              {success}
            </p>
          )}
          {formError && (
            <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
              {formError}
            </p>
          )}
          <form className="space-y-5" onSubmit={submit}>
            <label className={labelClass}>
              Audience
              <select
                className={inputClass}
                value={scope}
                onChange={(event) => setScope(event.target.value)}
              >
                <option value="area">All students in my ITDA</option>
                <option value="scheme_applicants">Applicants to a local scheme</option>
              </select>
            </label>
            {scope === 'scheme_applicants' && (
              <label className={labelClass}>
                Scheme
                <select
                  className={inputClass}
                  value={schemeId}
                  onChange={(event) => setSchemeId(event.target.value)}
                  required
                >
                  <option value="">Choose a scheme</option>
                  {(schemes.data || []).map((scheme) => (
                    <option key={scheme.id} value={scheme.id}>
                      {scheme.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className={labelClass}>
              Title
              <input
                className={inputClass}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={160}
                required
              />
            </label>
            <label className={labelClass}>
              Message
              <textarea
                className={`${inputClass} min-h-40 py-3`}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={5000}
                required
              />
            </label>
            <button
              type="submit"
              disabled={sendNotification.isPending}
              className="min-h-11 rounded-xl bg-forest-800 px-5 text-sm font-bold text-white hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sendNotification.isPending ? 'Sending…' : 'Send notification'}
            </button>
          </form>
        </Panel>
      )}
    </>
  )
}
