import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Link2, ShieldCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card, ErrorState, Skeleton } from '../../components/ui'
import { createCvShare, downloadYouthCv, fetchYouthCv, revokeCvShare, updateYouthProfile } from './api'

function writePdf(blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'my-path-cv.pdf'
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function DigitalCvPage() {
  const { publicId } = useParams()
  const { t } = useTranslation()
  const client = useQueryClient()
  const publicView = Boolean(publicId)
  const [skills, setSkills] = useState('')
  const [experience, setExperience] = useState('')
  const [share, setShare] = useState(null)
  const query = useQuery({ queryKey: publicView ? ['public-cv', publicId] : ['youth', 'cv'], queryFn: () => publicView ? fetchPublicYouthCv(publicId) : fetchYouthCv(), enabled: true })
  useEffect(() => { if (query.data && !publicView) { setSkills((query.data.skills || []).join(', ')); setExperience(query.data.experience || '') } }, [query.data, publicView])
  const saveProfile = useMutation({ mutationFn: () => updateYouthProfile({ skillsInput: skills, experience }), onSuccess: () => client.invalidateQueries({ queryKey: ['youth', 'cv'] }) })
  const createShare = useMutation({ mutationFn: () => createCvShare(7), onSuccess: (result) => setShare(result) })
  const revokeShare = useMutation({ mutationFn: revokeCvShare, onSuccess: () => setShare(null) })
  const pdf = useMutation({ mutationFn: downloadYouthCv, onSuccess: writePdf })
  if (query.isLoading) return <div className="container-page space-y-4 py-10" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-2/3"/><Skeleton className="h-80 rounded-3xl"/></div>
  if (query.isError) return <div className="container-page py-10"><ErrorState title="CV unavailable" onRetry={() => query.refetch()}>{query.error?.userMessage || 'This CV link may have expired or been revoked.'}</ErrorState></div>
  const cv = query.data
  const cvUrl = share ? `${window.location.origin}/cv/${share.publicId}` : ''
  return <div className="container-page max-w-3xl space-y-5 py-8 sm:py-12"><header><h1 className="text-3xl font-extrabold text-ink">{publicView ? 'Youth CV' : 'Digital CV'}</h1><p className="mt-2 text-muted">A shareable profile with no phone, email, Aadhaar, or certificate numbers.</p></header>{!publicView && <Card className="space-y-4"><label className="block text-sm font-semibold">Skills<textarea value={skills} onChange={(event) => setSkills(event.target.value)} placeholder="Add skills separated by commas" className="mt-1 min-h-20 w-full rounded-xl border border-slate-300 p-3"/></label><label className="block text-sm font-semibold">Experience<textarea value={experience} onChange={(event) => setExperience(event.target.value)} className="mt-1 min-h-20 w-full rounded-xl border border-slate-300 p-3"/></label><div className="flex flex-wrap gap-2"><Button onClick={() => saveProfile.mutate()} loading={saveProfile.isPending}>Save CV details</Button><Button variant="outline" onClick={() => pdf.mutate()} loading={pdf.isPending}><Download className="h-4 w-4"/>Download PDF</Button></div>{(saveProfile.isError || pdf.isError) && <p role="alert" className="text-sm text-red-700">{saveProfile.error?.userMessage || pdf.error?.userMessage || t('errors.network')}</p>}</Card>}<Card><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-forest-700"/><h2 className="text-xl font-bold">Preview</h2></div><h3 className="mt-5 text-2xl font-extrabold">{cv.fullName}</h3><p className="mt-2 text-muted">{[cv.age && `${cv.age} years`, cv.itda, cv.educationQualification].filter(Boolean).join(' · ')}</p>{cv.interests?.length > 0 && <p className="mt-4"><strong>Interests:</strong> {cv.interests.join(', ')}</p>}{cv.skills?.length > 0 && <p className="mt-2"><strong>Skills:</strong> {cv.skills.join(', ')}</p>}{cv.experience && <p className="mt-2"><strong>Experience:</strong> {cv.experience}</p>}</Card>{!publicView && <Card><h2 className="text-lg font-bold">Share this CV</h2><p className="mt-1 text-sm text-muted">Create a private link that expires in 7 days. Revoke it anytime.</p>{share ? <div className="mt-3 space-y-3"><a className="break-all text-forest-800 underline" href={cvUrl}>{cvUrl}</a><div className="flex items-center gap-2"><Link2 className="h-4 w-4"/><span className="text-sm">Expires {new Date(share.expiresAt).toLocaleString()}</span></div><Button variant="danger" onClick={() => revokeShare.mutate(share.publicId)} loading={revokeShare.isPending}>Revoke link</Button></div> : <Button className="mt-3" onClick={() => createShare.mutate()} loading={createShare.isPending}>Create share link</Button>}</Card>}<Link to="/profile" className="inline-flex min-h-11 items-center font-bold text-forest-800">Edit profile</Link></div>
}

async function fetchPublicYouthCv(publicId) {
  const { default: api } = await import('../../services/axios')
  const { unwrapResponse } = await import('../../services/backendApi')
  return unwrapResponse(await api.get(`/cv/${encodeURIComponent(publicId)}`))
}

