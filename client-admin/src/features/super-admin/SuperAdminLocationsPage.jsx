import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '../../components/ui'
import {
  createSuperDistrict,
  createSuperItda,
  createSuperMandal,
  createSuperState,
  deleteSuperDistrict,
  deleteSuperItda,
  deleteSuperMandal,
  deleteSuperState,
  fetchSuperDistricts,
  fetchSuperItdas,
  fetchSuperMandals,
  fetchSuperStates,
  updateSuperDistrict,
  updateSuperItda,
  updateSuperMandal,
  updateSuperState,
} from './api'
import {
  EmptyState,
  ErrorNotice,
  FormField,
  inputClass,
  LoadingState,
  Modal,
  PageHeading,
  Panel,
  Table,
  TableCell,
} from './ui'

const tabs = [
  { id: 'states', label: 'States' },
  { id: 'districts', label: 'Districts' },
  { id: 'itdas', label: 'ITDA areas' },
  { id: 'mandals', label: 'Mandals & mapping' },
]

function optionId(value) {
  return typeof value === 'string' ? value : value?._id || ''
}

function EditLocationForm({
  type,
  item,
  states,
  districts,
  itdas,
  onSave,
  onCancel,
  pending,
  error,
}) {
  const [values, setValues] = useState(() => {
    if (type === 'states') {
      return {
        code: item?.code || '',
        name: item?.name || '',
        isActive: item?.isActive ?? true,
      }
    }
    if (type === 'districts') {
      return {
        code: item?.code || '',
        name: item?.name || '',
        stateId: optionId(item?.stateId),
        isActive: item?.isActive ?? true,
      }
    }
    if (type === 'itdas') {
      return {
        code: item?.code || '',
        name: item?.name || '',
        hq: item?.hq || '',
        hqTown: item?.hqTown || '',
        nameTe: item?.nameTe || '',
        districtId: optionId(item?.districtId),
        isActive: item?.isActive ?? true,
      }
    }
    return {
      code: item?.code || '',
      lgdCode: item?.lgdCode || '',
      name: item?.name || '',
      nameTe: item?.nameTe || '',
      itdaId: optionId(item?.itdaId),
      districtId: optionId(item?.districtId),
    }
  })

  const change = (field) => (event) =>
    setValues((current) => ({ ...current, [field]: event.target.value }))
  const itdaOptions = itdas || []

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(values)
      }}
    >
      {type === 'states' && (
        <>
          <FormField label="State name">
            <input
              className={inputClass}
              value={values.name}
              maxLength={120}
              required
              onChange={change('name')}
            />
          </FormField>
          <FormField label="State code">
            <input
              className={inputClass}
              value={values.code}
              maxLength={8}
              required
              onChange={change('code')}
            />
          </FormField>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={values.isActive}
              onChange={(event) => setValues({ ...values, isActive: event.target.checked })}
            />{' '}
            Active state
          </label>
        </>
      )}
      {type === 'districts' && (
        <>
          <FormField label="District name">
            <input
              className={inputClass}
              value={values.name}
              maxLength={120}
              required
              onChange={change('name')}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="District code">
              <input
                className={inputClass}
                value={values.code}
                maxLength={24}
                required
                onChange={change('code')}
              />
            </FormField>
            <FormField label="State">
              <select
                className={inputClass}
                value={values.stateId}
                required
                onChange={change('stateId')}
              >
                <option value="">Select a state</option>
                {(states || [])
                  .filter((state) => state.isActive)
                  .map((state) => (
                    <option key={state._id} value={state._id}>
                      {state.name}
                    </option>
                  ))}
              </select>
            </FormField>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={values.isActive}
              onChange={(event) => setValues({ ...values, isActive: event.target.checked })}
            />{' '}
            Active district
          </label>
        </>
      )}
      {type === 'itdas' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="ITDA code">
              <input
                className={inputClass}
                value={values.code}
                maxLength={40}
                required
                onChange={change('code')}
              />
            </FormField>
            <FormField label="ITDA name">
              <input
                className={inputClass}
                value={values.name}
                maxLength={160}
                required
                onChange={change('name')}
              />
            </FormField>
            <FormField label="Headquarters">
              <input
                className={inputClass}
                value={values.hq}
                maxLength={160}
                required
                onChange={change('hq')}
              />
            </FormField>
            <FormField label="Headquarters town (optional)">
              <input
                className={inputClass}
                value={values.hqTown}
                maxLength={160}
                onChange={change('hqTown')}
              />
            </FormField>
            <FormField label="District">
              <select
                className={inputClass}
                value={values.districtId}
                required
                onChange={change('districtId')}
              >
                <option value="">Select a district</option>
                {(districts || [])
                  .filter((district) => district.isActive)
                  .map((district) => (
                    <option key={district._id} value={district._id}>
                      {district.name}
                    </option>
                  ))}
              </select>
            </FormField>
            <FormField label="Telugu name (optional)">
              <input
                className={inputClass}
                value={values.nameTe}
                maxLength={160}
                onChange={change('nameTe')}
              />
            </FormField>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={values.isActive}
              onChange={(event) => setValues({ ...values, isActive: event.target.checked })}
            />{' '}
            Active ITDA area
          </label>
        </>
      )}
      {type === 'mandals' && (
        <>
          <FormField label="Mandal name">
            <input
              className={inputClass}
              value={values.name}
              maxLength={160}
              required
              onChange={change('name')}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="ITDA mapping">
              <select
                className={inputClass}
                value={values.itdaId}
                required
                onChange={(event) => {
                  const nextItda = itdaOptions.find((entry) => entry._id === event.target.value)
                  setValues((current) => ({
                    ...current,
                    itdaId: event.target.value,
                    districtId: optionId(nextItda?.districtId),
                  }))
                }}
              >
                <option value="">Select an ITDA</option>
                {itdaOptions
                  .filter((itda) => itda.isActive)
                  .map((itda) => (
                    <option key={itda._id} value={itda._id}>
                      {itda.name}
                    </option>
                  ))}
              </select>
            </FormField>
            <FormField label="District (must match ITDA)">
              <select
                className={inputClass}
                value={values.districtId}
                required
                onChange={change('districtId')}
              >
                <option value="">Select a district</option>
                {(districts || []).map((district) => (
                  <option key={district._id} value={district._id}>
                    {district.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Code (optional)">
              <input
                className={inputClass}
                value={values.code}
                maxLength={80}
                onChange={change('code')}
              />
            </FormField>
            <FormField label="LGD code (optional)">
              <input
                className={inputClass}
                value={values.lgdCode}
                maxLength={80}
                onChange={change('lgdCode')}
              />
            </FormField>
          </div>
          <FormField label="Telugu name (optional)">
            <input
              className={inputClass}
              value={values.nameTe}
              maxLength={160}
              onChange={change('nameTe')}
            />
          </FormField>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {item ? 'Save changes' : 'Create record'}
        </Button>
      </div>
    </form>
  )
}

export default function SuperAdminLocationsPage() {
  const [tab, setTab] = useState('states')
  const [modalItem, setModalItem] = useState(undefined)
  const [feedback, setFeedback] = useState('')
  const [mutationError, setMutationError] = useState('')
  const queryClient = useQueryClient()
  const statesQuery = useQuery({
    queryKey: ['super-admin', 'states', 'all'],
    queryFn: () => fetchSuperStates({ includeInactive: true }),
  })
  const districtsQuery = useQuery({
    queryKey: ['super-admin', 'districts'],
    queryFn: () => fetchSuperDistricts({ limit: 100 }),
  })
  const itdasQuery = useQuery({
    queryKey: ['super-admin', 'itdas', 'all'],
    queryFn: () => fetchSuperItdas({ limit: 100 }),
  })
  const mandalsQuery = useQuery({
    queryKey: ['super-admin', 'mandals', 'all'],
    queryFn: () => fetchSuperMandals({ limit: 100 }),
  })
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['super-admin', 'states'] }),
      queryClient.invalidateQueries({ queryKey: ['super-admin', 'districts'] }),
      queryClient.invalidateQueries({ queryKey: ['super-admin', 'itdas'] }),
      queryClient.invalidateQueries({ queryKey: ['super-admin', 'mandals'] }),
    ])
  const saveMutation = useMutation({
    mutationFn: ({ id, values }) => {
      if (tab === 'states') return id ? updateSuperState(id, values) : createSuperState(values)
      if (tab === 'districts')
        return id ? updateSuperDistrict(id, values) : createSuperDistrict(values)
      if (tab === 'itdas') return id ? updateSuperItda(id, values) : createSuperItda(values)
      return id ? updateSuperMandal(id, values) : createSuperMandal(values)
    },
    onSuccess: () => {
      setModalItem(undefined)
      setMutationError('')
      setFeedback('Location record saved.')
      refresh()
    },
    onError: (error) => setMutationError(error.userMessage || error.message),
  })
  const deleteMutation = useMutation({
    mutationFn: ({ type, id }) =>
      type === 'states'
        ? deleteSuperState(id)
        : type === 'districts'
          ? deleteSuperDistrict(id)
          : type === 'itdas'
            ? deleteSuperItda(id)
            : deleteSuperMandal(id),
    onSuccess: () => {
      setFeedback('Location record deleted.')
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const records =
    tab === 'states'
      ? statesQuery.data?.items || []
      : tab === 'districts'
        ? districtsQuery.data?.items || []
        : tab === 'itdas'
          ? itdasQuery.data?.items || []
          : mandalsQuery.data?.items || []
  const loading =
    tab === 'states'
      ? statesQuery.isLoading
      : tab === 'districts'
        ? districtsQuery.isLoading
        : tab === 'itdas'
          ? itdasQuery.isLoading
          : mandalsQuery.isLoading
  const error =
    tab === 'states'
      ? statesQuery.error
      : tab === 'districts'
        ? districtsQuery.error
        : tab === 'itdas'
          ? itdasQuery.error
          : mandalsQuery.error

  return (
    <div>
      <PageHeading
        title="State & District Management"
        description="Manage states, districts, ITDA areas, and mandal mappings from one place."
        action={
          <Button
            onClick={() => {
              setMutationError('')
              setModalItem(null)
            }}
          >
            <Plus className="h-4 w-4" /> Add{' '}
            {tab === 'states'
              ? 'state'
              : tab === 'itdas'
                ? 'ITDA'
                : tab === 'mandals'
                  ? 'mandal'
                  : 'district'}
          </Button>
        }
      />
      {feedback && (
        <p role="status" className="mb-4 rounded-xl bg-forest-50 p-3 text-sm text-forest-900">
          {feedback}
        </p>
      )}
      <div
        className="mb-4 flex gap-2 overflow-x-auto rounded-xl bg-slate-200 p-1"
        role="tablist"
        aria-label="Location type"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`min-h-10 shrink-0 rounded-lg px-4 text-sm font-bold ${tab === item.id ? 'bg-white text-forest-900 shadow-sm' : 'text-slate-600'}`}
            onClick={() => {
              setTab(item.id)
              setModalItem(undefined)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <ErrorNotice
        error={
          error ||
          (tab !== 'states' ? statesQuery.error : null) ||
          (tab !== 'districts' ? districtsQuery.error : null) ||
          (tab === 'mandals' ? itdasQuery.error : null)
        }
        onRetry={() => {
          statesQuery.refetch()
          districtsQuery.refetch()
          itdasQuery.refetch()
          mandalsQuery.refetch()
        }}
      />
      <Panel
        title={
          tab === 'states'
            ? 'State directory'
            : tab === 'districts'
              ? 'District directory'
              : tab === 'itdas'
                ? 'ITDA area directory'
                : 'Mandal-to-ITDA mapping'
        }
      >
        {loading ? (
          <LoadingState />
        ) : records.length === 0 ? (
          <EmptyState>No location records found. Add the first record to get started.</EmptyState>
        ) : (
          <Table
            headers={
              tab === 'states'
                ? ['State', 'Code', 'Status', 'Actions']
                : tab === 'districts'
                  ? ['District', 'Code', 'State', 'Status', 'Actions']
                  : tab === 'itdas'
                    ? ['ITDA area', 'Code', 'District', 'Headquarters', 'Status', 'Actions']
                    : ['Mandal', 'Code', 'District', 'Mapped ITDA', 'Actions']
            }
          >
            {records.map((item) => (
              <tr key={item._id}>
                <TableCell>
                  <span className="font-bold">{item.name}</span>
                </TableCell>
                <TableCell>{item.code || item.lgdCode || '—'}</TableCell>
                {tab === 'states' ? (
                  <TableCell>{item.isActive ? 'Active' : 'Inactive'}</TableCell>
                ) : tab === 'districts' ? (
                  <>
                    <TableCell>{item.stateId?.name || '—'}</TableCell>
                    <TableCell>{item.isActive ? 'Active' : 'Inactive'}</TableCell>
                  </>
                ) : tab === 'itdas' ? (
                  <>
                    <TableCell>{item.districtId?.name || item.district || '—'}</TableCell>
                    <TableCell>{item.hq || '—'}</TableCell>
                    <TableCell>{item.isActive ? 'Active' : 'Inactive'}</TableCell>
                  </>
                ) : (
                  <>
                    <TableCell>{item.districtId?.name || '—'}</TableCell>
                    <TableCell>{item.itdaId?.name || 'Unmapped'}</TableCell>
                  </>
                )}
                <TableCell>
                  <div className="flex gap-3">
                    <button
                      className="font-semibold text-forest-800 underline"
                      type="button"
                      onClick={() => {
                        setMutationError('')
                        setModalItem(item)
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="font-semibold text-red-700 underline"
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Delete ${item.name}?`))
                          deleteMutation.mutate({ type: tab, id: item._id })
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </TableCell>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {modalItem !== undefined && (
        <Modal
          title={`${modalItem ? 'Edit' : 'Add'} ${tab === 'states' ? 'state' : tab === 'itdas' ? 'ITDA area' : tab === 'mandals' ? 'mandal mapping' : 'district'}`}
          onClose={() => setModalItem(undefined)}
        >
          <EditLocationForm
            type={tab}
            item={modalItem}
            states={statesQuery.data?.items}
            districts={districtsQuery.data?.items}
            itdas={itdasQuery.data?.items}
            pending={saveMutation.isPending}
            error={mutationError}
            onCancel={() => setModalItem(undefined)}
            onSave={(values) => saveMutation.mutate({ id: modalItem?._id, values })}
          />
        </Modal>
      )}
    </div>
  )
}
