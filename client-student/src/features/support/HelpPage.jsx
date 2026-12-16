import { useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { Button, Card, Input, Textarea, Toast } from '../../components/ui'
import { submitSupportMessage } from './api'

const faqKeys = ['profile', 'opportunities', 'apply']

export default function HelpPage() {
  const { t } = useTranslation()
  const [submitted, setSubmitted] = useState(false)
  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t('support.nameRequired')),
        email: z.string().trim().email(t('support.emailInvalid')),
        message: z.string().trim().min(10, t('support.messageRequired')),
      }),
    [t],
  )
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', message: '' },
  })
  const mutation = useMutation({
    mutationFn: submitSupportMessage,
    onSuccess: () => {
      reset()
      setSubmitted(true)
    },
  })

  const submit = (values) => {
    setSubmitted(false)
    mutation.mutate(values)
  }

  return (
    <div className="container-page py-9 sm:py-12">
      <header className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t('support.title')}
        </h1>
        <p className="mt-3 leading-7 text-muted">{t('support.description')}</p>
      </header>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <section>
          <h2 className="mb-4 text-xl font-bold text-ink">{t('support.faqTitle')}</h2>
          <div className="divide-y divide-slate-200 rounded-3xl border border-slate-100 bg-white px-5 shadow-card sm:px-7">
            {faqKeys.map((key) => (
              <details key={key} className="group py-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-lg text-left font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600">
                  {t(`support.questions.${key}`)}
                  <span
                    className="text-xl text-forest-700 transition-transform group-open:rotate-45"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="pb-2 pr-7 leading-7 text-muted">
                  {t(`support.questions.${key}Answer`)}
                </p>
              </details>
            ))}
          </div>
        </section>

        <Card>
          <h2 className="text-xl font-bold text-ink">{t('support.contactTitle')}</h2>
          <form className="mt-5 space-y-4" onSubmit={handleSubmit(submit)} noValidate>
            <Controller
              name="name"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  label={t('support.name')}
                  placeholder={t('support.namePlaceholder')}
                  autoComplete="name"
                  error={errors.name?.message}
                />
              )}
            />
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <Input
                  {...field}
                  label={t('support.email')}
                  placeholder={t('support.emailPlaceholder')}
                  type="email"
                  autoComplete="email"
                  error={errors.email?.message}
                />
              )}
            />
            <Controller
              name="message"
              control={control}
              render={({ field }) => (
                <Textarea
                  {...field}
                  label={t('support.message')}
                  placeholder={t('support.messagePlaceholder')}
                  rows={5}
                  error={errors.message?.message}
                />
              )}
            />
            {mutation.isError && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
                {t('support.errorTitle')}: {mutation.error?.userMessage || t('errors.network')}
              </p>
            )}
            <Button type="submit" loading={mutation.isPending} className="w-full sm:w-auto">
              {t(mutation.isPending ? 'support.sending' : 'support.submit')}
            </Button>
          </form>
          {submitted && (
            <div className="mt-4">
              <Toast title={t('support.successTitle')} onDismiss={() => setSubmitted(false)}>
                {t('support.successBody')}
              </Toast>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
