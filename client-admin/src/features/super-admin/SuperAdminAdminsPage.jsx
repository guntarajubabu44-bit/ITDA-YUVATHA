import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { Button } from '../../components/ui'
import {
  createSuperAdmin,
  deleteSuperAdmin,
  fetchSuperAdmins,
  fetchSuperItdas,
  fetchSuperStates,
  resetSuperAdminPassword,
  setSuperAdminStatus,
  updateSuperAdmin,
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

function initialAdmin(admin) {
  return {
    name: admin?.name || '',
    email: admin?.email || '',
    mobile: admin?.mobile || '',
    role: admin?.role || 'state_admin',
    stateId: admin?.assignedState || '',
    itdaId: admin?.assignedItda || '',
    password: '',
  }
}

function AdminForm({ admin, states, itdas, onCancel, onSave, loading, error }) {
  const [values, setValues] = useState(() => initialAdmin(admin))
  const [validation, setValidation] = useState('')
  const isEditing = Boolean(admin)

  const submit = (event) => {
    event.preventDefault()
    setValidation('')
    if (!values.name.trim() || !/^[6-9]\d{9}$/.test(values.mobile.replace(/\D/g, '').slice(-10))) {
      setValidation('Enter a name and a valid Indian mobile number.')
      return
    }
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      setValidation('Enter a valid email address.')
      return
    }
    if (!isEditing && values.password.length < 12) {
      setValidation('The initial password must contain at least 12 characters.')
      return
    }
    if (values.role === 'state_admin' && !values.stateId) {
      setValidation('Select the state assigned to this administrator.')
      return
    }
    if (values.role === 'itda_admin' && !values.itdaId) {
      setValidation('Select the ITDA assigned to this administrator.')
      return
    }
    const body = {
      name: values.name.trim(),
      email: values.email.trim(),
      mobile: values.mobile.trim(),
      role: values.role,
      ...(values.role === 'state_admin' ? { stateId: values.stateId } : { itdaId: values.itdaId }),
      ...(!isEditing ? { password: values.password } : {}),
    }
    onSave(body)
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full name">
          <input
            className={inputClass}
            value={values.name}
            maxLength={120}
            required
            onChange={(event) => setValues({ ...values, name: event.target.value })}
          />
        </FormField>
        <FormField label="Mobile number">
          <input
            className={inputClass}
            inputMode="tel"
            value={values.mobile}
            required
            onChange={(event) => setValues({ ...values, mobile: event.target.value })}
          />
        </FormField>
        <FormField label="Email (optional)">
          <input
            className={inputClass}
            type="email"
            value={values.email}
            onChange={(event) => setValues({ ...values, email: event.target.value })}
          />
        </FormField>
        <FormField label="Administrator role">
          <select
            className={inputClass}
            value={values.role}
            onChange={(event) => setValues({ ...values, role: event.target.value })}
          >
            <option value="state_admin">State Admin</option>
            <option value="itda_admin">ITDA Admin</option>
          </select>
        </FormField>
        {values.role === 'state_admin' ? (
          <FormField label="Assigned state">
            <select
              className={inputClass}
              value={values.stateId}
              required
              onChange={(event) => setValues({ ...values, stateId: event.target.value })}
            >
              <option value="">Select a state</option>
              {(states || []).map((state) => (
                <option key={state._id} value={state._id}>
                  {state.name} ({state.code})
                </option>
              ))}
            </select>
          </FormField>
        ) : (
          <FormField label="Assigned ITDA">
            <select
              className={inputClass}
              value={values.itdaId}
              required
              onChange={(event) => setValues({ ...values, itdaId: event.target.value })}
            >
              <option value="">Select an ITDA</option>
              {(itdas || [])
                .filter((itda) => itda.isActive)
                .map((itda) => (
                  <option key={itda._id} value={itda._id}>
                    {itda.name}
                  </option>
                ))}
            </select>
          </FormField>
        )}
        {!isEditing && (
          <FormField label="Temporary password">
            <input
              className={inputClass}
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={72}
              required
              value={values.password}
              onChange={(event) => setValues({ ...values, password: event.target.value })}
            />
          </FormField>
        )}
      </div>
      {(validation || error) && (
        <p role="alert" className="text-sm text-red-700">
          {validation || error}
        </p>
      )}
      <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={loading}>
          {isEditing ? 'Save changes' : 'Create admin'}
        </Button>
      </div>
    </form>
  )
}

function PasswordForm({ onCancel, onSave, loading, error }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const mismatch = confirm.length > 0 && password !== confirm
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (password.length < 12 || password !== confirm) return
        onSave(password)
      }}
    >
      <FormField label="New temporary password">
        <input
          className={inputClass}
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={72}
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </FormField>
      <FormField label="Confirm password">
        <input
          className={inputClass}
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
      </FormField>
      {mismatch && (
        <p role="alert" className="text-sm text-red-700">
          Passwords do not match.
        </p>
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
        <Button
          type="submit"
          loading={loading}
          disabled={password.length < 12 || password !== confirm}
        >
          Reset password
        </Button>
      </div>
    </form>
  )
}

export default function SuperAdminAdminsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [formError, setFormError] = useState('')
  const params = useMemo(
    () => ({ page, limit: 20, search, role, status }),
    [page, search, role, status],
  )
  const adminsQuery = useQuery({
    queryKey: ['super-admin', 'admins', params],
    queryFn: () => fetchSuperAdmins(params),
  })
  const statesQuery = useQuery({ queryKey: ['super-admin', 'states'], queryFn: fetchSuperStates })
  const itdasQuery = useQuery({
    queryKey: ['super-admin', 'itdas', 'all'],
    queryFn: () => fetchSuperItdas({ limit: 100 }),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['super-admin', 'admins'] })
  const saveMutation = useMutation({
    mutationFn: ({ id, values }) => (id ? updateSuperAdmin(id, values) : createSuperAdmin(values)),
    onSuccess: () => {
      setModal(null)
      setFeedback('Administrator details saved.')
      setFormError('')
      refresh()
    },
    onError: (error) => setFormError(error.userMessage || error.message),
  })
  const statusMutation = useMutation({
    mutationFn: ({ id, status: nextStatus }) => setSuperAdminStatus(id, nextStatus),
    onSuccess: () => {
      setFeedback('Administrator status updated.')
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteSuperAdmin,
    onSuccess: () => {
      setFeedback('Administrator account deleted.')
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const passwordMutation = useMutation({
    mutationFn: ({ id, password }) => resetSuperAdminPassword(id, password),
    onSuccess: () => {
      setModal(null)
      setFeedback('Password reset; active sessions were revoked.')
    },
    onError: (error) => setFormError(error.userMessage || error.message),
  })
  const data = adminsQuery.data
  const records = data?.items || []

  return (
    <div>
      <PageHeading
        title="Manage administrators"
        description="Create and maintain State Admin and ITDA Admin accounts, assignments, and access."
        action={
          <Button
            onClick={() => {
              setFormError('')
              setModal({ type: 'edit', admin: null })
            }}
          >
            <Plus className="h-4 w-4" /> Add admin
          </Button>
        }
      />
      <ErrorNotice error={adminsQuery.error} onRetry={adminsQuery.refetch} />
      {feedback && (
        <p role="status" className="mb-4 rounded-xl bg-forest-50 p-3 text-sm text-forest-900">
          {feedback}
        </p>
      )}
      <Panel>
        <div className="mb-4 grid gap-3 md:grid-cols-[minmax(220px,1fr)_200px_180px]">
          <label className="relative block">
            <span className="sr-only">Search administrators</span>
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-500" aria-hidden="true" />
            <input
              className={`${inputClass} pl-9`}
              placeholder="Search name, email, mobile"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
          </label>
          <select
            className={inputClass}
            aria-label="Filter by role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value)
              setPage(1)
            }}
          >
            <option value="">All roles</option>
            <option value="state_admin">State Admin</option>
            <option value="itda_admin">ITDA Admin</option>
          </select>
          <select
            className={inputClass}
            aria-label="Filter by status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
            }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
        {adminsQuery.isLoading ? (
          <LoadingState />
        ) : records.length === 0 ? (
          <EmptyState>No administrator accounts match these filters.</EmptyState>
        ) : (
          <Table
            headers={['Administrator', 'Role', 'Assignment', 'Status', 'Last login', 'Actions']}
          >
            {records.map((admin) => (
              <tr key={admin.id}>
                <TableCell>
                  <p className="font-bold">{admin.name}</p>
                  <p className="text-xs text-slate-500">{admin.email || admin.mobile}</p>
                </TableCell>
                <TableCell>{admin.role === 'state_admin' ? 'State Admin' : 'ITDA Admin'}</TableCell>
                <TableCell>
                  {admin.role === 'state_admin'
                    ? admin.assignedStateName || 'State'
                    : admin.assignedItdaName || 'ITDA'}
                </TableCell>
                <TableCell>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${admin.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}
                  >
                    {admin.status}
                  </span>
                </TableCell>
                <TableCell>
                  {admin.lastLogin ? new Date(admin.lastLogin).toLocaleDateString() : 'Never'}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="font-semibold text-forest-800 underline"
                      type="button"
                      onClick={() => {
                        setFormError('')
                        setModal({ type: 'edit', admin })
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="font-semibold text-forest-800 underline"
                      type="button"
                      onClick={() => {
                        setFormError('')
                        setModal({ type: 'password', admin })
                      }}
                    >
                      Reset password
                    </button>
                    <button
                      className="font-semibold text-forest-800 underline"
                      type="button"
                      disabled={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({
                          id: admin.id,
                          status: admin.status === 'active' ? 'blocked' : 'active',
                        })
                      }
                    >
                      {admin.status === 'active' ? 'Block' : 'Unblock'}
                    </button>
                    <button
                      className="font-semibold text-red-700 underline"
                      type="button"
                      disabled={deleteMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Delete ${admin.name}'s administrator account?`))
                          deleteMutation.mutate(admin.id)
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
        {data?.pagination?.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 text-sm">
            <span>
              Page {page} of {data.pagination.totalPages} · {data.pagination.total} admins
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Panel>
      {modal?.type === 'edit' && (
        <Modal
          title={modal.admin ? 'Edit administrator' : 'Create administrator'}
          onClose={() => setModal(null)}
        >
          {(statesQuery.isError || itdasQuery.isError) && (
            <ErrorNotice error={statesQuery.error || itdasQuery.error} />
          )}
          <AdminForm
            admin={modal.admin}
            states={statesQuery.data?.items}
            itdas={itdasQuery.data?.items}
            loading={saveMutation.isPending}
            error={formError}
            onCancel={() => setModal(null)}
            onSave={(values) => saveMutation.mutate({ id: modal.admin?.id, values })}
          />
        </Modal>
      )}
      {modal?.type === 'password' && (
        <Modal
          title={`Reset password · ${modal.admin.name}`}
          description="This revokes the administrator's existing sessions."
          onClose={() => setModal(null)}
        >
          <PasswordForm
            onCancel={() => setModal(null)}
            loading={passwordMutation.isPending}
            error={formError}
            onSave={(password) => passwordMutation.mutate({ id: modal.admin.id, password })}
          />
        </Modal>
      )}
    </div>
  )
}
