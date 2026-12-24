import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, Bell, BriefcaseBusiness, GraduationCap, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import api from '../services/axios'
import { useAuthStore } from '../app/store'
import { registerYouth, requestRegistrationOtp } from '../features/auth/api'
import { fetchItdas } from '../features/itda/api'
import { Card } from '../components/ui'

const qualifications = ['below_10th', '10th', '12th_inter', 'iti', 'diploma', 'graduate', 'post_graduate', 'other']
const interests = [
  ['jobs', 'Jobs', BriefcaseBusiness], ['skill-development', 'Skills', GraduationCap], ['apprenticeships', 'Apprenticeships', Sparkles],
  ['group1', 'Agriculture', HeartHandshake], ['upsc-appsc', 'Government exams', ShieldCheck], ['job-fairs', 'Job fairs', BriefcaseBusiness],
  ['group2', 'Business', Sparkles], ['group3', 'Sports', HeartHandshake], ['group4', 'Other opportunities', Bell],
]
function getAge(value) {
  if (!value) return null
  const born = new Date(`${value}T00:00:00`)
  if (Number.isNaN(+born)) return null
  const now = new Date()
  return now.getFullYear() - born.getFullYear() - (now < new Date(now.getFullYear(), born.getMonth(), born.getDate()) ? 1 : 0)
}

export default function OnboardingWizard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setSession = useAuthStore((store) => store.setSession)
  const [step, setStep] = useState(0)
  const [form, setForm] = useState({ mobile: '', otp: '', fullName: '', dob: '', gender: '', itda: '', mandal: '', village: '', educationQualification: '', interests: [], sms: false, whatsapp: false, language: document.documentElement.lang?.startsWith('te') ? 'te' : 'en' })
  const [error, setError] = useState('')
  const [retryIn, setRetryIn] = useState(0)
  const itdasQuery = useQuery({ queryKey: ['itdas', 'onboarding'], queryFn: () => fetchItdas({ limit: 100 }) })
  const mandalsQuery = useQuery({ queryKey: ['onboarding-mandals', form.itda], enabled: Boolean(form.itda), queryFn: async () => (await api.get('/mandals', { params: { itda: form.itda, limit: 100 } })).data.data.items })
  const villagesQuery = useQuery({ queryKey: ['onboarding-villages', form.mandal], enabled: Boolean(form.mandal), queryFn: async () => (await api.get(`/mandals/${form.mandal}/villages`, { params: { limit: 100 } })).data.data.items })
  const itdas = itdasQuery.data?.items || []
  const mandals = mandalsQuery.data || []
  const villages = villagesQuery.data || []
  const age = getAge(form.dob)
  const otpMutation = useMutation({ mutationFn: requestRegistrationOtp, onSuccess: (result) => { setRetryIn(result.cooldownSeconds || 60); setError('') }, onError: (cause) => setError(cause.userMessage || cause.message || t('errors.network')) })
  const registerMutation = useMutation({ mutationFn: registerYouth, onSuccess: (session) => { setSession(session); setStep(4) }, onError: (cause) => setError(cause.userMessage || cause.message || t('errors.network')) })
  useEffect(() => { if (!retryIn) return undefined; const timer = setTimeout(() => setRetryIn((n) => Math.max(0, n - 1)), 1000); return () => clearTimeout(timer) }, [retryIn])
  useEffect(() => {
    if (step !== 1 || !('OTPCredential' in window) || !navigator.credentials) return undefined
    const controller = new AbortController()
    navigator.credentials.get({ otp: { transport: ['sms'] }, signal: controller.signal }).then((credential) => {
      if (credential?.code) setForm((current) => ({ ...current, otp: credential.code.slice(0, 6) }))
    }).catch(() => {})
    return () => controller.abort()
  }, [step])
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const toggleInterest = (value) => setForm((current) => ({ ...current, interests: current.interests.includes(value) ? current.interests.filter((item) => item !== value) : current.interests.length < 5 ? [...current.interests, value] : current.interests }))
  const canContinue = useMemo(() => step === 0 ? /^[6-9]\d{9}$/.test(form.mobile) && /^\d{6}$/.test(form.otp) : step === 1 ? form.fullName.trim().length >= 2 && Boolean(form.dob) && age >= 18 && age <= 30 && Boolean(form.itda) : step === 2 ? Boolean(form.educationQualification) && form.interests.length >= 3 && form.interests.length <= 5 : true, [step, form, age])
  const submit = () => {
    setError('')
    if (step < 3) { setStep(step + 1); return }
    registerMutation.mutate({
      fullName: form.fullName.trim(), dob: new Date(`${form.dob}T00:00:00`).toISOString(), ...(form.gender ? { gender: form.gender } : {}), mobile: form.mobile, otp: form.otp,
      itda: form.itda, ...(form.mandal ? { mandal: form.mandal } : {}), ...(form.village ? { village: form.village } : {}), educationQualification: form.educationQualification,
      interestedTrainings: form.interests, interestedJobs: form.interests, interestedExams: form.interests,
      notificationPreferences: { web: true, push: 'Notification' in window && form.push === true, sms: form.sms, whatsapp: form.whatsapp, email: false }, language: form.language,
    })
  }
  if (step === 4) return <main className="container-page flex min-h-[65vh] items-center justify-center py-10"><Card className="w-full max-w-xl p-7 sm:p-10"><Sparkles className="h-9 w-9 text-forest-700"/><h1 className="mt-4 text-3xl font-extrabold">You're in, {form.fullName.split(' ')[0]}!</h1><p className="mt-3 leading-7 text-muted">Your first matches are ready. Add skills and experience later to make them more relevant.</p><div className="mt-6 rounded-2xl bg-forest-50 p-5"><p className="font-bold">Profile completeness</p><p className="mt-1 text-sm text-muted">Your account is ready. Add your skills, experience, or documents whenever you like.</p><div className="mt-3 h-2 rounded-full bg-white"><div className="h-2 w-2/3 rounded-full bg-forest-600"/></div></div><Link to="/dashboard" className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-forest-700 font-bold text-white">See my matches</Link></Card></main>
  return <main className="container-page flex min-h-[65vh] items-center justify-center py-8"><Card className="w-full max-w-xl p-5 sm:p-8"><p className="text-sm font-bold text-forest-700">YUVATHA · {step + 1} of 4</p><div className="mt-3 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-forest-600 transition-all" style={{ width: `${(step + 1) * 25}%` }}/></div>
    <h1 className="mt-5 text-2xl font-extrabold text-ink">{['Your phone number', 'A little about you', 'What are you looking for?', 'How should we reach you?'][step]}</h1>
    <p className="mt-2 text-sm leading-6 text-muted">{['Create your account in under 90 seconds. We’ll text you a one-time code.', 'This helps us show opportunities that fit. Optional details can wait.', 'Pick a qualification and 3 to 5 interests. You can change these later.', 'Dashboard updates are free. Choose separately if you want SMS or WhatsApp alerts.'][step]}</p>
    <div className="mt-6 space-y-4">
      {step === 0 && <><Field label="Mobile number" value={form.mobile} inputMode="numeric" autoComplete="tel" maxLength={10} placeholder="10-digit mobile number" onChange={(e) => set('mobile', e.target.value.replace(/\D/g, '').slice(0, 10))}/><button type="button" disabled={!/^[6-9]\d{9}$/.test(form.mobile) || retryIn > 0 || otpMutation.isPending} onClick={() => otpMutation.mutate(form.mobile)} className="min-h-11 rounded-xl border border-forest-300 px-4 font-bold text-forest-800 disabled:opacity-50">{otpMutation.isPending ? 'Sending…' : retryIn ? `Resend in ${retryIn}s` : 'Send code'}</button><Field label="6-digit code" value={form.otp} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" onChange={(e) => set('otp', e.target.value.replace(/\D/g, '').slice(0, 6))}/></>}
      {step === 1 && <><Field label="Full name" autoComplete="name" value={form.fullName} onChange={(e) => set('fullName', e.target.value)}/><Field label="Date of birth" type="date" value={form.dob} onChange={(e) => set('dob', e.target.value)}/>{age !== null && <p aria-live="polite" className={`rounded-xl p-3 text-sm ${age < 18 || age > 30 ? 'bg-amber-50 text-amber-900' : 'bg-forest-50 text-forest-900'}`}>{age < 18 || age > 30 ? `At ${age}, you can still browse public information and contact the helpline. Youth registration is for ages 18–30.` : `You’re ${age} — you can register as a youth.`}</p>}<label className="block text-sm font-semibold">Gender (optional)<select className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3" value={form.gender} onChange={(e) => set('gender', e.target.value)}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label><label className="block text-sm font-semibold">ITDA<select className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3" value={form.itda} onChange={(e) => { set('itda', e.target.value); set('mandal', ''); set('village', '') }}><option value="">Choose ITDA</option>{itdas.map((item) => <option key={item.id || item._id} value={item.id || item._id}>{item.name}</option>)}</select></label>{itdasQuery.isError && <p role="alert" className="text-sm text-red-700">ITDAs could not load. Check your connection and retry.</p>}{form.itda && <label className="block text-sm font-semibold">Mandal (optional)<select className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3" value={form.mandal} onChange={(e) => { set('mandal', e.target.value); set('village', '') }}><option value="">Choose mandal</option>{mandals.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>}{mandalsQuery.isError && <p className="text-sm text-red-700">Mandals could not load. You can continue without one.</p>}{form.mandal && <label className="block text-sm font-semibold">Village (optional)<select className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3" value={form.village} onChange={(e) => set('village', e.target.value)}><option value="">Choose village</option>{villages.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>}</>}
      {step === 2 && <><fieldset><legend className="text-sm font-bold">Highest qualification</legend><div className="mt-3 grid grid-cols-2 gap-2">{qualifications.map((value) => <button type="button" key={value} onClick={() => set('educationQualification', value)} className={`min-h-12 rounded-xl border px-3 text-left text-sm font-semibold ${form.educationQualification === value ? 'border-forest-600 bg-forest-50 text-forest-900' : 'border-slate-200'}`}>{t(`opportunities.qualifications.${value}`, { defaultValue: value.replaceAll('_', ' ') })}</button>)}</div></fieldset><fieldset className="mt-5"><legend className="text-sm font-bold">Interests ({form.interests.length}/5)</legend><div className="mt-3 grid grid-cols-2 gap-2">{interests.map(([value, label, Icon]) => <button type="button" key={value} aria-pressed={form.interests.includes(value)} onClick={() => toggleInterest(value)} className={`flex min-h-12 items-center gap-2 rounded-xl border px-3 text-left text-sm font-semibold ${form.interests.includes(value) ? 'border-forest-600 bg-forest-50 text-forest-900' : 'border-slate-200'}`}><Icon className="h-4 w-4"/>{label}</button>)}</div></fieldset></>}
      {step === 3 && <><div className="rounded-2xl bg-forest-50 p-4 text-sm leading-6"><Bell className="mr-2 inline h-4 w-4"/>Your dashboard is always free. Push notifications are optional and free; SMS and WhatsApp may use your provider's plan.</div><Choice label="Push notifications (if supported)" checked={form.push || false} onChange={(e) => set('push', e.target.checked)}/><Choice label="SMS alerts (I agree to receive them)" checked={form.sms} onChange={(e) => set('sms', e.target.checked)}/><Choice label="WhatsApp alerts (I agree to receive them)" checked={form.whatsapp} onChange={(e) => set('whatsapp', e.target.checked)}/><label className="block text-sm font-semibold">Language<select className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3" value={form.language} onChange={(e) => set('language', e.target.value)}><option value="en">English</option><option value="te">తెలుగు</option></select></label><p className="text-xs leading-5 text-muted">By creating an account, you agree to our <Link className="underline" to="/privacy">privacy notice</Link>. You can change alert choices anytime in your profile.</p><p className="text-sm text-muted">Identity verification · Coming soon</p></>}
    </div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <div className="mt-6 flex gap-3">{step > 0 && <button type="button" onClick={() => setStep(step - 1)} className="min-h-12 rounded-xl border border-slate-300 px-4 font-bold"><ArrowLeft className="h-4 w-4"/></button>}<button type="button" disabled={!canContinue || otpMutation.isPending || registerMutation.isPending} onClick={submit} className="min-h-12 flex-1 rounded-xl bg-forest-700 px-5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{registerMutation.isPending ? 'Creating your account…' : step === 3 ? 'Create my account' : 'Continue'}</button></div>
    <p className="mt-5 text-center text-sm text-muted">Already have an account? <Link className="font-bold text-forest-800 underline" to="/login">Sign in</Link></p></Card></main>
}
function Field({ label, ...props }) { return <label className="block text-sm font-semibold text-ink">{label}<input {...props} className="mt-1 min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-normal" /></label> }
function Choice({ label, ...props }) { return <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-forest-700" {...props}/>{label}</label> }
