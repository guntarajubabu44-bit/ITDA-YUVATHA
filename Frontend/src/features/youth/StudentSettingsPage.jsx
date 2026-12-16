import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Accessibility,
  Bell,
  Bot,
  Download,
  Globe2,
  KeyRound,
  LogOut,
  Moon,
  Shield,
  Trash2,
  UserRound,
  Volume2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card, Input, PasswordInput, Select } from '../../components/ui'
import api from '../../services/axios'
import { fetchApplications, fetchSavedOpportunities, fetchYouthProfile } from './api'
import useLogout from '../../app/useLogout'

function readPreference(key, fallback) {
  const value = window.localStorage.getItem(key)
  return value === null ? fallback : value
}

function PreferenceToggle({ checked, onChange, children }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-5 w-5 rounded border-slate-400 text-forest-600 focus:ring-forest-600"
      />
      {children}
    </label>
  )
}

function SettingsCard({ icon: Icon, title, description, children }) {
  return (
    <Card className="h-full">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
        </div>
      </div>
      <div className="mt-4 border-t border-slate-100 pt-4">{children}</div>
    </Card>
  )
}

export default function StudentSettingsPage() {
  const { t, i18n } = useTranslation()
  const profileQuery = useQuery({ queryKey: ['youth', 'profile'], queryFn: fetchYouthProfile })
  const { logout, error: logoutError, isLoggingOut } = useLogout()
  const [theme, setTheme] = useState(() => readPreference('yuvatha-theme', 'light'))
  const [textSize, setTextSize] = useState(() => readPreference('yuvatha-text-size', 'normal'))
  const [voiceEnabled, setVoiceEnabled] = useState(
    () => readPreference('yuvatha-voice-enabled', 'true') === 'true',
  )
  const [voiceLanguage, setVoiceLanguage] = useState(() =>
    readPreference('yuvatha-voice-language', 'en-IN'),
  )
  const [assistantEnabled, setAssistantEnabled] = useState(
    () => readPreference('yuvatha-ai-enabled', 'true') === 'true',
  )
  const [voiceResponses, setVoiceResponses] = useState(
    () => readPreference('yuvatha-ai-voice-responses', 'true') === 'true',
  )
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [testCode, setTestCode] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const [historyMessage, setHistoryMessage] = useState('')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.textSize = textSize
  }, [theme, textSize])

  const persistSetting = (key, value) => {
    window.localStorage.setItem(key, value)
    window.dispatchEvent(new Event('yuvatha:preferences-changed'))
  }

  const changeTheme = (value) => {
    setTheme(value)
    persistSetting('yuvatha-theme', value)
  }

  const changeTextSize = (value) => {
    setTextSize(value)
    persistSetting('yuvatha-text-size', value)
  }

  const changeVoiceEnabled = (value) => {
    setVoiceEnabled(value)
    persistSetting('yuvatha-voice-enabled', String(value))
  }

  const changeVoiceLanguage = (value) => {
    setVoiceLanguage(value)
    persistSetting('yuvatha-voice-language', value)
  }

  const changeAssistantEnabled = (value) => {
    setAssistantEnabled(value)
    persistSetting('yuvatha-ai-enabled', String(value))
  }

  const changeVoiceResponses = (value) => {
    setVoiceResponses(value)
    persistSetting('yuvatha-ai-voice-responses', String(value))
  }

  const requestPasswordCode = async () => {
    setPasswordError('')
    setPasswordMessage('')
    setTestCode('')
    if (!profileQuery.data?.mobile) {
      setPasswordError(t('settings.mobileUnavailable'))
      return
    }
    setPasswordBusy(true)
    try {
      const { data } = await api.post('/auth/forgot-password', { mobile: profileQuery.data.mobile })
      setTestCode(data.testOtp || '')
      setPasswordMessage(t('settings.codeSent'))
    } catch (error) {
      setPasswordError(error.userMessage || t('errors.network'))
    } finally {
      setPasswordBusy(false)
    }
  }

  const updatePassword = async (event) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordMessage('')
    if (!profileQuery.data?.mobile) {
      setPasswordError(t('settings.mobileUnavailable'))
      return
    }
    if (!/^\d{6}$/.test(resetCode) || newPassword.length < 10) {
      setPasswordError(t('settings.passwordValidation'))
      return
    }
    setPasswordBusy(true)
    try {
      await api.post('/auth/reset-password', {
        mobile: profileQuery.data.mobile,
        code: resetCode,
        newPassword,
      })
      setResetCode('')
      setNewPassword('')
      setTestCode('')
      setPasswordMessage(t('settings.passwordUpdated'))
    } catch (error) {
      setPasswordError(error.userMessage || t('errors.network'))
    } finally {
      setPasswordBusy(false)
    }
  }

  const downloadPersonalData = async () => {
    setDownloadError('')
    try {
      const [profile, applications, savedOpportunities] = await Promise.all([
        fetchYouthProfile(),
        fetchApplications(),
        fetchSavedOpportunities(),
      ])
      const content = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          profile,
          applications: applications.items || [],
          savedOpportunities: savedOpportunities.items || [],
        },
        null,
        2,
      )
      const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'yuvatha-personal-data.json'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (error) {
      setDownloadError(error.userMessage || t('errors.network'))
    }
  }

  const clearAssistantHistory = () => {
    window.dispatchEvent(new Event('yuvatha:clear-assistant-history'))
    setHistoryMessage(t('settings.historyCleared'))
  }

  return (
    <div className="container-page space-y-6 py-8 sm:py-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('app.name')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {t('settings.title')}
          </h1>
          <p className="mt-2 max-w-2xl leading-7 text-muted">{t('settings.description')}</p>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-forest-200 px-4 font-semibold text-forest-800 hover:bg-forest-50"
        >
          {t('settings.home')}
        </Link>
      </header>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <SettingsCard
          icon={UserRound}
          title={t('settings.profile')}
          description={t('settings.profileDescription')}
        >
          <Link
            to="/profile"
            className="inline-flex min-h-11 items-center font-semibold text-forest-700 underline underline-offset-2"
          >
            {t('settings.editProfile')}
          </Link>
        </SettingsCard>

        <SettingsCard
          icon={KeyRound}
          title={t('settings.password')}
          description={t('settings.passwordDescription')}
        >
          <form onSubmit={updatePassword} className="space-y-3">
            {profileQuery.isError && (
              <p role="alert" className="text-sm text-red-700">
                {profileQuery.error?.userMessage || t('errors.network')}
              </p>
            )}
            <Input
              label={t('settings.mobile')}
              value={profileQuery.data?.mobile || ''}
              readOnly
              placeholder={profileQuery.isLoading ? t('ui.loading') : ''}
            />
            <Button
              type="button"
              variant="outline"
              loading={passwordBusy}
              onClick={requestPasswordCode}
            >
              {t('settings.sendCode')}
            </Button>
            {testCode && (
              <p role="status" className="rounded-xl bg-saffron-50 p-3 text-sm text-saffron-800">
                {t('settings.testCode', { code: testCode })}
              </p>
            )}
            <Input
              label={t('settings.verificationCode')}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={resetCode}
              onChange={(event) => setResetCode(event.target.value)}
            />
            <PasswordInput
              label={t('settings.newPassword')}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
            <Button type="submit" loading={passwordBusy}>
              {t('settings.updatePassword')}
            </Button>
            {passwordMessage && (
              <p role="status" className="text-sm text-forest-700">
                {passwordMessage}
              </p>
            )}
            {passwordError && (
              <p role="alert" className="text-sm text-red-700">
                {passwordError}
              </p>
            )}
          </form>
        </SettingsCard>

        <SettingsCard
          icon={Globe2}
          title={t('settings.language')}
          description={t('settings.languageDescription')}
        >
          <Select
            label={t('settings.language')}
            value={i18n.resolvedLanguage || 'en'}
            onChange={(event) => i18n.changeLanguage(event.target.value)}
            options={[
              { value: 'en', label: t('settings.english') },
              { value: 'te', label: t('settings.telugu') },
              { value: 'hi', label: t('settings.hindi') },
            ]}
          />
        </SettingsCard>

        <SettingsCard
          icon={Bell}
          title={t('settings.notifications')}
          description={t('settings.notificationsDescription')}
        >
          <Link
            to="/notification-preferences"
            className="inline-flex min-h-11 items-center font-semibold text-forest-700 underline underline-offset-2"
          >
            {t('settings.manageNotifications')}
          </Link>
        </SettingsCard>

        <SettingsCard
          icon={Volume2}
          title={t('settings.voice')}
          description={t('settings.voiceDescription')}
        >
          <div className="space-y-3">
            <PreferenceToggle checked={voiceEnabled} onChange={changeVoiceEnabled}>
              {t('settings.voiceEnabled')}
            </PreferenceToggle>
            <Select
              label={t('settings.voiceLanguage')}
              value={voiceLanguage}
              onChange={(event) => changeVoiceLanguage(event.target.value)}
              options={[
                { value: 'en-IN', label: t('settings.english') },
                { value: 'te-IN', label: t('settings.telugu') },
                { value: 'hi-IN', label: t('settings.hindi') },
              ]}
            />
          </div>
        </SettingsCard>

        <SettingsCard
          icon={Bot}
          title={t('settings.assistant')}
          description={t('settings.assistantDescription')}
        >
          <div className="space-y-2">
            <PreferenceToggle checked={assistantEnabled} onChange={changeAssistantEnabled}>
              {t('settings.assistantEnabled')}
            </PreferenceToggle>
            <PreferenceToggle checked={voiceResponses} onChange={changeVoiceResponses}>
              {t('settings.voiceResponses')}
            </PreferenceToggle>
            <Button type="button" variant="outline" onClick={clearAssistantHistory}>
              {t('settings.clearHistory')}
            </Button>
            {historyMessage && (
              <p role="status" className="text-sm text-forest-700">
                {historyMessage}
              </p>
            )}
          </div>
        </SettingsCard>

        <SettingsCard
          icon={Shield}
          title={t('settings.privacy')}
          description={t('settings.privacyDescription')}
        >
          <Link
            to="/privacy"
            className="inline-flex min-h-11 items-center font-semibold text-forest-700 underline underline-offset-2"
          >
            {t('settings.reviewPrivacy')}
          </Link>
        </SettingsCard>

        <SettingsCard
          icon={LogOut}
          title={t('settings.sessions')}
          description={t('settings.sessionsDescription')}
        >
          <p className="text-sm font-semibold text-ink">{t('settings.currentSession')}</p>
          <Button
            type="button"
            variant="outline"
            loading={isLoggingOut}
            onClick={logout}
            className="mt-3"
          >
            {t('nav.logout')}
          </Button>
          {logoutError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {logoutError}
            </p>
          )}
        </SettingsCard>

        <SettingsCard
          icon={Accessibility}
          title={t('settings.accessibility')}
          description={t('settings.accessibilityDescription')}
        >
          <Select
            label={t('settings.textSize')}
            value={textSize}
            onChange={(event) => changeTextSize(event.target.value)}
            options={[
              { value: 'normal', label: t('settings.normalText') },
              { value: 'large', label: t('settings.largeText') },
              { value: 'larger', label: t('settings.largerText') },
            ]}
          />
        </SettingsCard>

        <SettingsCard
          icon={Moon}
          title={t('settings.appearance')}
          description={t('settings.appearanceDescription')}
        >
          <Select
            label={t('settings.theme')}
            value={theme}
            onChange={(event) => changeTheme(event.target.value)}
            options={[
              { value: 'light', label: t('settings.lightTheme') },
              { value: 'dark', label: t('settings.darkTheme') },
            ]}
          />
        </SettingsCard>

        <SettingsCard
          icon={Download}
          title={t('settings.download')}
          description={t('settings.downloadDescription')}
        >
          <Button type="button" variant="outline" onClick={downloadPersonalData}>
            {t('settings.downloadButton')}
          </Button>
          {downloadError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {downloadError}
            </p>
          )}
        </SettingsCard>

        <SettingsCard
          icon={Trash2}
          title={t('settings.deletion')}
          description={t('settings.deletionDescription')}
        >
          <Link
            to="/profile#delete-account"
            className="inline-flex min-h-11 items-center font-semibold text-red-700 underline underline-offset-2"
          >
            {t('settings.requestDeletion')}
          </Link>
        </SettingsCard>
      </div>

      <p className="text-sm leading-6 text-muted">{t('settings.localPreferencesNote')}</p>
    </div>
  )
}
