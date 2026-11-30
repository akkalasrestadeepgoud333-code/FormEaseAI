import { Link } from 'react-router-dom'
import { useLanguage } from '../lib/languageContext'
import { uiCopy } from '../lib/uiCopy'
import { Logo } from './Logo'

const ABOUT = {
  English: {
    about: 'FormEase AI helps you understand and fill government forms in English, Telugu and Hindi — by voice or touch.',
    disclaimer: 'FormEase AI is a helper, not a government department. Check every draft and submit it yourself at the official office or website.',
  },
  Telugu: {
    about: 'FormEase AI ప్రభుత్వ ఫారమ్‌లను తెలుగు, హిందీ, ఇంగ్లీష్‌లో — మాటతో లేదా నొక్కి — అర్థం చేసుకుని నింపడానికి సహాయపడుతుంది.',
    disclaimer: 'FormEase AI ఒక సహాయకుడు మాత్రమే, ప్రభుత్వ శాఖ కాదు. ప్రతి డ్రాఫ్ట్ చూసి, అధికారిక కార్యాలయం లేదా వెబ్‌సైట్‌లో మీరే సమర్పించండి.',
  },
  Hindi: {
    about: 'FormEase AI सरकारी फ़ॉर्म को हिंदी, तेलुगु और अंग्रेज़ी में — बोलकर या दबाकर — समझने और भरने में मदद करता है।',
    disclaimer: 'FormEase AI एक सहायक है, सरकारी विभाग नहीं। हर ड्राफ़्ट जाँचें और आधिकारिक कार्यालय या वेबसाइट पर खुद जमा करें।',
  },
} as const

export function Footer() {
  const { language } = useLanguage()
  const nav = uiCopy[language].nav
  const copy = ABOUT[language]
  return (
    <footer className="border-t border-line bg-surface" id="about">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-md">
            <Logo />
            <p className="mt-3 text-base leading-7 text-muted">{copy.about}</p>
          </div>
          <nav className="grid grid-cols-2 gap-x-8 gap-y-2 text-base sm:grid-cols-3" aria-label="Footer">
            <Link className="text-muted hover:text-brand" to="/fill">{nav.fill}</Link>
            <Link className="text-muted hover:text-brand" to="/assistant">{nav.ask}</Link>
            <Link className="text-muted hover:text-brand" to="/applications">{nav.explore}</Link>
            <Link className="text-muted hover:text-brand" to="/forms">{nav.scan}</Link>
            <Link className="text-muted hover:text-brand" to="/mobile">{nav.mobile}</Link>
            <Link className="text-muted hover:text-brand" to="/dashboard">Dashboard</Link>
          </nav>
        </div>
        <p className="mt-8 border-t border-line pt-6 text-sm text-muted">{copy.disclaimer}</p>
      </div>
    </footer>
  )
}
