import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, ErrorState, Input, Select, Skeleton, Textarea } from '../../components/ui'
import { createItdaMaster, deleteItdaMaster, fetchDistrictOptions, fetchItdaMaster, updateItdaMaster } from './api'

const emptyRecord = () => ({ name: '', nameTe: '', code: '', district: '', headquarters: '', state: 'Andhra Pradesh', officeAddress: '', pinCode: '', officialPhone: '', officialEmail: '', projectOfficerName: '', projectOfficerDesignation: '', establishmentYear: '', numberOfDistricts: '', numberOfMandals: '', numberOfGramPanchayats: '', numberOfVillages: '', tribalPopulation: '', totalPopulation: '', area: '', scheduledAreaStatus: 'unknown', verificationStatus: 'pending', sourceName: '', sourceUrl: '', sourceDocument: '', sourceDate: '', lastVerifiedAt: '', verificationNotes: '', isActive: true })
const sections = {
  basic: ['name', 'nameTe', 'code', 'district', 'headquarters', 'state', 'officeAddress', 'pinCode', 'officialPhone', 'officialEmail', 'projectOfficerName', 'projectOfficerDesignation', 'establishmentYear', 'isActive'],
  administrative: ['numberOfDistricts', 'numberOfMandals', 'numberOfGramPanchayats', 'numberOfVillages', 'tribalPopulation', 'totalPopulation', 'area', 'scheduledAreaStatus'],
  verification: ['verificationStatus', 'sourceName', 'sourceUrl', 'sourceDocument', 'sourceDate', 'lastVerifiedAt', 'verificationNotes'],
}
const numericFields = new Set(['establishmentYear', 'numberOfDistricts', 'numberOfMandals', 'numberOfGramPanchayats', 'numberOfVillages', 'tribalPopulation', 'totalPopulation', 'area'])

export default function AdminItdaMasterPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [verificationStatus, setVerificationStatus] = useState('')
  const [form, setForm] = useState(null)
  const [view, setView] = useState(null)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const list = useQuery({ queryKey: ['itda-master', search, status, verificationStatus], queryFn: () => fetchItdaMaster({ q: search || undefined, isActive: status || undefined, verificationStatus: verificationStatus || undefined, limit: 100 }) })
  const districts = useQuery({ queryKey: ['district-options'], queryFn: fetchDistrictOptions })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['itda-master'] })
  const save = useMutation({ mutationFn: (values) => values._id ? updateItdaMaster(values._id, clean(values)) : createItdaMaster(clean(values)), onSuccess: () => { setForm(null); setErrorMessage(''); setNotice(t('itdaMaster.saved')); refresh() }, onError: (error) => { setNotice(''); setErrorMessage(error.userMessage || t('errors.genericBody')) } })
  const remove = useMutation({ mutationFn: deleteItdaMaster, onSuccess: () => { setView(null); setErrorMessage(''); setNotice(t('itdaMaster.deleted')); refresh() }, onError: (error) => { setNotice(''); setErrorMessage(error.userMessage || t('errors.genericBody')) } })
  const items = list.data?.items || []
  const input = (field) => {
    const value = form[field] ?? ''
    const update = (event) => setForm((current) => ({ ...current, [field]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }))
    if (field === 'district') return <Select key={field} label={t(`itdaMaster.fields.${field}`)} value={value} onChange={update} placeholder={t('itdaMaster.chooseDistrict')} options={(districts.data || []).map((d) => ({ value: d._id, label: d.name }))} />
    if (field === 'isActive') return <Select key={field} label={t(`itdaMaster.fields.${field}`)} value={String(value)} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.value === 'true' }))} options={[{ value: 'true', label: t('itdaMaster.active') }, { value: 'false', label: t('itdaMaster.inactive') }]} />
    if (field === 'verificationStatus') return <Select key={field} label={t(`itdaMaster.fields.${field}`)} value={value} onChange={update} options={['pending', 'verified', 'rejected'].map((v) => ({ value: v, label: t(`itdaMaster.${v}`) }))} />
    if (field === 'scheduledAreaStatus') return <Select key={field} label={t(`itdaMaster.fields.${field}`)} value={value} onChange={update} options={['unknown', 'yes', 'no'].map((v) => ({ value: v, label: t(`itdaMaster.${v}`) }))} />
    if (field === 'officeAddress' || field === 'verificationNotes') return <Textarea key={field} label={t(`itdaMaster.fields.${field}`)} value={value} onChange={update} />
    return <Input key={field} label={t(`itdaMaster.fields.${field}`)} type={['sourceDate', 'lastVerifiedAt'].includes(field) ? 'date' : numericFields.has(field) ? 'number' : 'text'} min={numericFields.has(field) ? '0' : undefined} value={value} onChange={update} required={['name', 'district'].includes(field)} />
  }

  if (list.isLoading || districts.isLoading) return <div className="space-y-4" role="status"><Skeleton className="h-12 w-1/2" /><Skeleton className="h-64 rounded-3xl" /></div>
  if (list.isError || districts.isError) return <ErrorState title={t('errors.genericTitle')} onRetry={() => { list.refetch(); districts.refetch() }}>{(list.error || districts.error)?.userMessage || t('errors.network')}</ErrorState>
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p><h1 className="mt-2 text-3xl font-extrabold text-ink">{t('itdaMaster.title')}</h1><p className="mt-2 text-muted">{t('itdaMaster.description')}</p></div><Button onClick={() => { setNotice(''); setErrorMessage(''); setForm(emptyRecord()) }}>{t('itdaMaster.add')}</Button></header>
    {notice && <p role="status" className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800">{notice}</p>}
    {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
    <Card className="grid gap-4 sm:grid-cols-[1fr_220px_220px]"><Input label={t('itdaMaster.search')} type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('itdaMaster.searchHint')} /><Select label={t('itdaMaster.statusFilter')} value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: t('itdaMaster.allStatuses') }, { value: 'true', label: t('itdaMaster.active') }, { value: 'false', label: t('itdaMaster.inactive') }]} /><Select label={t('itdaMaster.fields.verificationStatus')} value={verificationStatus} onChange={(e) => setVerificationStatus(e.target.value)} options={[{ value: '', label: t('itdaMaster.allStatuses') }, { value: 'pending', label: t('itdaMaster.pending') }, { value: 'verified', label: t('itdaMaster.verified') }, { value: 'rejected', label: t('itdaMaster.rejected') }]} /></Card>
    <Card className="p-0"><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-forest-50 text-xs uppercase text-forest-900"><tr>{['name', 'code', 'district', 'headquarters', 'status', 'actions'].map((key) => <th key={key} className="px-4 py-3">{t(`itdaMaster.columns.${key}`)}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item._id}><td className="px-4 py-3 font-semibold text-ink">{item.name}<div className="text-muted" lang="te">{item.nameTe}</div></td><td className="px-4 py-3">{item.code || '—'}</td><td className="px-4 py-3">{item.district?.name || '—'}</td><td className="px-4 py-3">{item.headquarters || '—'}</td><td className="px-4 py-3"><Badge variant={item.isActive ? 'success' : 'outline'}>{t(item.isActive ? 'itdaMaster.active' : 'itdaMaster.inactive')}</Badge></td><td className="px-4 py-3"><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setView(item)}>{t('itdaMaster.view')}</Button><Button size="sm" variant="outline" onClick={() => setForm({ ...emptyRecord(), ...item, district: item.district?._id || item.district, sourceDate: dateOnly(item.sourceDate), lastVerifiedAt: dateOnly(item.lastVerifiedAt) })}>{t('itdaMaster.edit')}</Button><Button size="sm" variant="danger" onClick={() => { if (window.confirm(t('itdaMaster.confirmDelete'))) remove.mutate(item._id) }} loading={remove.isPending}>{t('itdaMaster.delete')}</Button></div></td></tr>)}{items.length === 0 && <tr><td colSpan="6" className="px-4 py-8 text-center text-muted">{t('itdaMaster.empty')}</td></tr>}</tbody></table></div></Card>
    {form && <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 p-4"><section role="dialog" aria-modal="true" className="mx-auto my-6 max-w-5xl rounded-3xl bg-white p-6"><div className="flex justify-between"><h2 className="text-xl font-bold text-ink">{form._id ? t('itdaMaster.edit') : t('itdaMaster.add')}</h2><Button variant="ghost" onClick={() => setForm(null)}>{t('itdaMaster.close')}</Button></div><form className="mt-5 space-y-6" onSubmit={(e) => { e.preventDefault(); setNotice(''); setErrorMessage(''); save.mutate(form) }}>{Object.entries(sections).map(([section, fields]) => <fieldset key={section} className="space-y-4"><legend className="mb-3 font-bold text-forest-800">{t(`itdaMaster.sections.${section}`)}</legend><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{fields.map(input)}</div></fieldset>)}<div className="flex justify-end gap-3"><Button type="button" variant="outline" onClick={() => setForm(null)}>{t('itdaMaster.close')}</Button><Button type="submit" loading={save.isPending}>{t('itdaMaster.save')}</Button></div></form></section></div>}
    {view && <div className="fixed inset-0 z-50 overflow-y-auto bg-ink/50 p-4"><section role="dialog" aria-modal="true" className="mx-auto my-6 max-w-3xl rounded-3xl bg-white p-6"><div className="flex justify-between"><h2 className="text-xl font-bold text-ink">{view.name} <span lang="te">{view.nameTe}</span></h2><Button variant="ghost" onClick={() => setView(null)}>{t('itdaMaster.close')}</Button></div><dl className="mt-5 grid gap-4 sm:grid-cols-2">{Object.keys(view).filter((key) => !['_id', '__v', 'createdAt', 'updatedAt', 'district'].includes(key)).map((key) => <div key={key}><dt className="text-xs font-semibold text-muted">{t(`itdaMaster.fields.${key}`, key)}</dt><dd className="mt-1 text-sm text-ink">{String(view[key] ?? '—')}</dd></div>)}<div><dt className="text-xs font-semibold text-muted">{t('itdaMaster.fields.district')}</dt><dd>{view.district?.name || '—'}</dd></div></dl></section></div>}
  </div>
}

function clean(values) {
  const result = { ...values }
  delete result._id; delete result.__v; delete result.createdAt; delete result.updatedAt; delete result.createdBy; delete result.updatedBy; delete result.verifiedBy
  for (const field of numericFields) if (result[field] === '') delete result[field]
  for (const field of ['sourceDate', 'lastVerifiedAt']) if (!result[field]) delete result[field]
  return result
}
function dateOnly(value) { return value ? new Date(value).toISOString().slice(0, 10) : '' }
