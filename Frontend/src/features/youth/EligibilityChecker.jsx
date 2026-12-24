import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Button, Card, Input, Toast } from '../../components/ui'
import { checkEligibility } from './api'

export default function EligibilityChecker() {
  const { t } = useTranslation()
  const [question, setQuestion] = useState('')
  const mutation = useMutation({ mutationFn: checkEligibility })

  const submit = (event) => {
    event.preventDefault()
    mutation.mutate({ question: question.trim() })
  }

  return (
    <Card>
      <h2 className="text-xl font-bold text-ink">{t('youth.aiCheckerTitle')}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{t('youth.aiCheckerDescription')}</p>
      <form className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={submit}>
        <div className="min-w-0 flex-1">
          <Input
            label={t('youth.aiQuestion')}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={t('youth.aiPlaceholder')}
            required
            minLength={3}
          />
        </div>
        <Button type="submit" loading={mutation.isPending} disabled={question.trim().length < 3}>
          {t('youth.checkEligibility')}
        </Button>
      </form>
      {mutation.isError && <p role="alert" className="mt-4 text-sm font-medium text-red-700">{mutation.error?.userMessage || t('errors.network')}</p>}
      {mutation.data && (
        <div className="mt-4">
          <Toast title={mutation.data.eligible === null ? t('youth.aiNoMatch') : t(mutation.data.eligible ? 'youth.eligible' : 'youth.notEligible')} variant={mutation.data.eligible ? 'success' : 'info'}>
            {mutation.data.message}
          </Toast>
          {mutation.data.isDemo && <p className="mt-2 text-xs leading-5 text-muted">{t('youth.aiDisclaimer')}</p>}
          {mutation.data.reasons?.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              {mutation.data.reasons.map((reason, index) => (
                <li key={`${reason.key}-${index}`}>
                  {reason.key === 'age' && t('youth.reasonAge', { min: reason.min, max: reason.max })}
                  {reason.key === 'qualification' && t('youth.reasonQualification', { qualification: t(`opportunities.qualifications.${reason.required}`) })}
                  {reason.key === 'itda' && t('youth.reasonItda')}
                  {reason.key === 'closed' && t('youth.reasonClosed')}
                  {reason.key === 'profile' && t('youth.reasonProfile')}
                  {reason.key === 'category' && t('youth.reasonCategory', { allowed: (reason.allowed || []).join(', ') })}
                  {reason.key === 'education' && t('youth.reasonEducation', { allowed: (reason.allowed || []).join(', ') })}
                  {reason.key === 'district' && t('youth.reasonDistrict')}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}
