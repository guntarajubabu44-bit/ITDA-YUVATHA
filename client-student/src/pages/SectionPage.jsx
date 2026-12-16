import { useTranslation } from 'react-i18next'
import { Card } from '../components/ui'

export default function SectionPage({ titleKey, bodyKey = 'layout.comingSoon' }) {
  const { t } = useTranslation()
  return (
    <div className="container-page py-12 sm:py-16">
      <Card className="mx-auto max-w-3xl px-6 py-10 text-center sm:px-12 sm:py-14">
        <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">{t(titleKey)}</h1>
        <p className="mx-auto mt-3 max-w-xl leading-7 text-muted">{t(bodyKey)}</p>
      </Card>
    </div>
  )
}
