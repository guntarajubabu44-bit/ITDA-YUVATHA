import { useTranslation } from 'react-i18next'
import { Card } from '../components/ui'

export default function SafetyTipsPage() {
  const { i18n } = useTranslation()
  const te = i18n.language === 'te'
  const tips = te
    ? ['ఏ అధికారిక నోటీసూ డబ్బు చెల్లించమని అడగదు.', 'మీ OTP, పాస్‌వర్డ్ లేదా బ్యాంక్ వివరాలను ఎవరికీ చెప్పవద్దు.', 'సందేహాస్పద నోటీసును నివేదించి, మీ ITDA కార్యాలయంలో ధృవీకరించండి.']
    : ['No official notice asks you to pay money.', 'Never share your OTP, password, or bank details.', 'Report suspicious notices and verify them with your ITDA office.']
  return <main className="container-page py-10"><Card className="mx-auto max-w-3xl p-6 sm:p-10"><h1 className="text-3xl font-extrabold text-ink">{te ? 'భద్రతా సూచనలు' : 'Safety tips'}</h1><ul className="mt-6 list-disc space-y-4 pl-6 text-base leading-7 text-muted">{tips.map((tip) => <li key={tip}>{tip}</li>)}</ul></Card></main>
}
