import { useState } from 'react'
import { Button } from '../../components/ui'

const categories = [
  ['training', 'Training'],
  ['scholarship', 'Scholarship'],
  ['employment', 'Employment'],
  ['self_employment', 'Self employment'],
  ['entrepreneurship', 'Entrepreneurship'],
]

function dateValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : ''
}

function listValue(value) {
  return Array.isArray(value) ? value.join('\n') : ''
}

export function schemeEditorValues(scheme) {
  const eligibility = scheme?.eligibility || {}
  return {
    title: scheme?.title || '',
    department: scheme?.department || '',
    category: scheme?.category || 'employment',
    schemeType: scheme?.schemeType || 'government',
    targetItdaId: String(scheme?.targetItdaId?._id || scheme?.targetItdaId || ''),
    targetMandalId: String(scheme?.targetMandalId?._id || scheme?.targetMandalId || ''),
    description: scheme?.description || '',
    benefits: scheme?.benefits || '',
    officialUrl: scheme?.officialUrl || '',
    sourceName: scheme?.sourceName || '',
    sourceVerified: Boolean(scheme?.sourceVerified),
    startDate: dateValue(scheme?.startDate),
    endDate: dateValue(scheme?.endDate),
    ageMin: eligibility.ageRange?.min ?? '',
    ageMax: eligibility.ageRange?.max ?? '',
    categories: eligibility.categories || [],
    education: listValue(eligibility.education),
    districts: (eligibility.districts || []).map((item) => String(item?._id || item)),
    itdas: (eligibility.itdas || []).map((item) => String(item?._id || item)),
    requiredDocuments: listValue(scheme?.requiredDocuments),
    availableSeats: scheme?.availableSeats ?? '',
    selectionCriteria: scheme?.selectionCriteria || '',
    contactDetails: scheme?.contactDetails || '',
    status: scheme?.status || 'draft',
  }
}

function payload(values, scope) {
  const parseList = (value) =>
    value
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean)
  return {
    title: values.title.trim(),
    department: values.department.trim(),
    category: values.category,
    schemeType: scope === 'itda' ? 'itda' : values.schemeType,
    ...(scope === 'super' && values.targetItdaId ? { targetItdaId: values.targetItdaId } : {}),
    ...(values.targetMandalId ? { targetMandalId: values.targetMandalId } : { targetMandalId: null }),
    description: values.description.trim(),
    benefits: values.benefits.trim(),
    officialUrl: values.officialUrl.trim(),
    sourceName: values.sourceName.trim(),
    sourceVerified: values.sourceVerified,
    startDate: values.startDate,
    endDate: values.endDate,
    availableSeats: values.availableSeats === '' ? null : Number(values.availableSeats),
    selectionCriteria: values.selectionCriteria.trim(),
    contactDetails: values.contactDetails.trim(),
    requiredDocuments: parseList(values.requiredDocuments),
    status: scope === 'super' ? values.status : 'draft',
    eligibility: {
      ageRange: {
        ...(values.ageMin !== '' ? { min: Number(values.ageMin) } : {}),
        ...(values.ageMax !== '' ? { max: Number(values.ageMax) } : {}),
      },
      categories: values.categories,
      education: parseList(values.education),
      districts: values.districts,
      itdas: values.itdas,
    },
  }
}

const fieldClass =
  'mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-forest-700 focus:outline-none focus:ring-2 focus:ring-forest-200'

export function validBannerFile(file) {
  const extension = file?.name?.split('.').pop()?.toLowerCase()
  const extensionMime = ['jpg', 'jpeg'].includes(extension)
    ? 'image/jpeg'
    : extension === 'png'
      ? 'image/png'
      : ''
  if (!extensionMime) return false
  return !file.type || file.type === 'application/octet-stream' || file.type === extensionMime
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`block text-sm font-semibold text-slate-800 ${className}`}>
      {label}
      {children}
    </label>
  )
}

export default function SchemeEditor({
  scheme,
  scope = 'super',
  districts = [],
  itdas = [],
  mandals = [],
  pending = false,
  error = '',
  onCancel,
  onSave,
}) {
  const [values, setValues] = useState(() => schemeEditorValues(scheme))
  const [banner, setBanner] = useState(null)
  const [validation, setValidation] = useState('')
  const scopedMandals =
    scope === 'super' && values.targetItdaId
      ? mandals.filter(
          (item) => String(item.itdaId?._id || item.itdaId || '') === values.targetItdaId,
        )
      : mandals
  const set = (key) => (event) =>
    setValues((current) => ({
      ...current,
      [key]: event.target.value,
      ...(key === 'sourceVerified'
        ? {}
        : { sourceVerified: false }),
      ...(key === 'targetItdaId' ? { targetMandalId: '' } : {}),
    }))
  const toggle = (key, id) =>
    setValues((current) => ({
      ...current,
      sourceVerified: false,
      [key]: current[key].includes(id)
        ? current[key].filter((value) => value !== id)
        : [...current[key], id],
    }))

  function submit(event) {
    event.preventDefault()
    setValidation('')
    if (
      !values.title.trim() ||
      !values.department.trim() ||
      !values.description.trim() ||
      !values.benefits.trim() ||
      !values.startDate ||
      !values.endDate
    ) {
      setValidation('Complete the required scheme fields and date range.')
      return
    }
    if (values.endDate < values.startDate) {
      setValidation('The end date cannot be before the start date.')
      return
    }
    if (values.sourceVerified && !values.officialUrl.trim()) {
      setValidation('Add the official information URL before confirming source verification.')
      return
    }
    const min = values.ageMin === '' ? null : Number(values.ageMin)
    const max = values.ageMax === '' ? null : Number(values.ageMax)
    if (
      (min !== null && (!Number.isInteger(min) || min < 0 || min > 120)) ||
      (max !== null && (!Number.isInteger(max) || max < 0 || max > 120)) ||
      (min !== null && max !== null && max < min)
    ) {
      setValidation('Enter a valid eligible age range.')
      return
    }
    if (
      values.availableSeats !== '' &&
      (!Number.isInteger(Number(values.availableSeats)) || Number(values.availableSeats) < 0)
    ) {
      setValidation('Available seats must be a whole number of zero or more.')
      return
    }
    if (banner && !validBannerFile(banner)) {
      setValidation('Choose a JPG or PNG banner image.')
      return
    }
    if (banner && banner.size > 5 * 1024 * 1024) {
      setValidation('The banner image must be 5 MB or smaller.')
      return
    }
    onSave(payload(values, scope), banner)
  }

  return (
    <form className="space-y-5" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Scheme name">
          <input className={fieldClass} required maxLength={200} value={values.title} onChange={set('title')} />
        </Field>
        <Field label="Department">
          <input className={fieldClass} required maxLength={160} value={values.department} onChange={set('department')} />
        </Field>
        <Field label="Scheme category">
          <select className={fieldClass} value={values.category} onChange={set('category')}>
            {categories.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </Field>
        {scope === 'super' ? (
          <Field label="Scheme type">
            <select className={fieldClass} value={values.schemeType} onChange={set('schemeType')}>
              <option value="government">Government</option>
              <option value="itda">ITDA</option>
            </select>
          </Field>
        ) : (
          <Field label="Scheme type"><input className={fieldClass} value="ITDA" readOnly /></Field>
        )}
        {scope === 'super' && (
          <Field label="Target ITDA (optional)">
            <select className={fieldClass} value={values.targetItdaId} onChange={set('targetItdaId')}>
              <option value="">All ITDAs</option>
              {itdas.map((item) => <option value={String(item._id || item.id)} key={item._id || item.id}>{item.name}</option>)}
            </select>
          </Field>
        )}
        <Field label="Target mandal (optional)">
          <select className={fieldClass} value={values.targetMandalId} onChange={set('targetMandalId')} disabled={scope === 'super' && !values.targetItdaId}>
            <option value="">All mandals in scope</option>
            {scopedMandals.map((item) => <option value={String(item._id || item.id)} key={item._id || item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Available seats (optional)">
          <input className={fieldClass} type="number" min="0" step="1" value={values.availableSeats} onChange={set('availableSeats')} />
        </Field>
        <Field label="Application start date">
          <input className={fieldClass} type="date" required value={values.startDate} onChange={set('startDate')} />
        </Field>
        <Field label="Application last date">
          <input className={fieldClass} type="date" min={values.startDate || undefined} required value={values.endDate} onChange={set('endDate')} />
        </Field>
        <Field label="Minimum age (optional)">
          <input className={fieldClass} type="number" min="0" max="120" value={values.ageMin} onChange={set('ageMin')} />
        </Field>
        <Field label="Maximum age (optional)">
          <input className={fieldClass} type="number" min="0" max="120" value={values.ageMax} onChange={set('ageMax')} />
        </Field>
      </div>
      <Field label="Description">
        <textarea className={`${fieldClass} min-h-24`} required maxLength={10000} value={values.description} onChange={set('description')} />
      </Field>
      <Field label="Benefits">
        <textarea className={`${fieldClass} min-h-20`} required maxLength={3000} value={values.benefits} onChange={set('benefits')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Eligible qualifications (one per line or comma-separated)">
          <textarea className={`${fieldClass} min-h-20`} value={values.education} onChange={set('education')} />
        </Field>
        <Field label="Required documents (one per line or comma-separated)">
          <textarea className={`${fieldClass} min-h-20`} value={values.requiredDocuments} onChange={set('requiredDocuments')} />
        </Field>
        <Field label="Selection criteria">
          <textarea className={`${fieldClass} min-h-20`} maxLength={5000} value={values.selectionCriteria} onChange={set('selectionCriteria')} />
        </Field>
        <Field label="Contact details">
          <textarea className={`${fieldClass} min-h-20`} maxLength={1000} value={values.contactDetails} onChange={set('contactDetails')} />
        </Field>
        <Field label="Official information URL">
          <input className={fieldClass} type="url" maxLength={2000} value={values.officialUrl} onChange={set('officialUrl')} />
        </Field>
        <Field label="Official source / department name">
          <input className={fieldClass} maxLength={160} value={values.sourceName} onChange={set('sourceName')} />
        </Field>
        <label className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-800">
          <input
            type="checkbox"
            checked={values.sourceVerified}
            onChange={(event) =>
              setValues((current) => ({ ...current, sourceVerified: event.target.checked }))
            }
          />
          I checked this information against the official source
        </label>
        <Field label="Scheme banner image (JPG or PNG, up to 5 MB)">
          <input className={`${fieldClass} py-2`} type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" onChange={(event) => setBanner(event.target.files?.[0] || null)} />
          {banner && <span className="mt-1 block text-xs font-normal">Selected: {banner.name}</span>}
          {!banner && scheme?.bannerImage && <span className="mt-1 block text-xs font-normal">A banner is already saved.</span>}
        </Field>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold text-slate-800">Eligible student categories</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {['SC', 'ST', 'BC', 'OC'].map((category) => (
            <label key={category} className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm">
              <input type="checkbox" checked={values.categories.includes(category)} onChange={() => toggle('categories', category)} />
              {category}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
        <fieldset className="max-h-48 space-y-2 overflow-auto rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-sm font-semibold">Eligible districts</legend>
          {districts.map((item) => (
            <label key={item._id || item.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={values.districts.includes(String(item._id || item.id))} onChange={() => toggle('districts', String(item._id || item.id))} />
              {item.name}
            </label>
          ))}
          {!districts.length && <p className="text-sm text-slate-500">No district options.</p>}
        </fieldset>
        {scope === 'super' ? (
          <fieldset className="max-h-48 space-y-2 overflow-auto rounded-xl border border-slate-200 p-3">
            <legend className="px-1 text-sm font-semibold">Eligible ITDAs</legend>
            {itdas.map((item) => (
              <label key={item._id || item.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={values.itdas.includes(String(item._id || item.id))} onChange={() => toggle('itdas', String(item._id || item.id))} />
                {item.name}
              </label>
            ))}
          </fieldset>
        ) : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">This scheme is scoped to your assigned ITDA.</p>}
      </div>
      {scope === 'super' && (
        <Field label="Publication status">
          <select className={fieldClass} value={values.status} onChange={set('status')}>
            <option value="draft">Draft</option>
            <option value="active">Publish now</option>
            <option value="closed">Closed</option>
          </select>
        </Field>
      )}
      {(validation || error) && <p role="alert" className="text-sm text-red-700">{validation || error}</p>}
      <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={pending}>{scope === 'itda' ? 'Save draft' : 'Save scheme'}</Button>
      </div>
    </form>
  )
}
