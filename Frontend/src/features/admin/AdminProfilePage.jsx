import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Card } from '../../components/ui'
import { adminItdaLabel } from './utils'

function ProfileField({ label, value }) {
  return (
    <div className="border-b border-slate-100 py-3 last:border-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-ink">{value || '—'}</dd>
    </div>
  )
}

export default function AdminProfilePage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">YUVATHA AP · ITDA Administration</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Profile</h1>
        <p className="mt-2 text-muted">Your ITDA administrator account details.</p>
      </header>
      <Card>
        <div className="mb-4 flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-50 text-forest-800">
            <span className="text-lg font-extrabold">{(user?.name || user?.fullName || 'A').slice(0, 1).toUpperCase()}</span>
          </span>
          <div>
            <h2 className="font-bold text-ink">{user?.name || user?.fullName || 'Administrator'}</h2>
            <Badge variant="success">ITDA Admin</Badge>
          </div>
        </div>
        <dl>
          <ProfileField label="Name" value={user?.name || user?.fullName} />
          <ProfileField label="Email" value={user?.email} />
          <ProfileField label="Mobile" value={user?.mobile} />
          <ProfileField label="ITDA" value={adminItdaLabel(user, i18n.language)} />
          <ProfileField label="Role" value={t('admin.roles.itda_admin')} />
        </dl>
      </Card>
    </div>
  )
}
