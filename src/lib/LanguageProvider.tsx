import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Language } from './assistant'
import { LanguageContext } from './languageContext'

const LANGUAGE_KEY = 'formease_language'
const locales: Record<Language, string> = {
  English: 'en-IN',
  Telugu: 'te-IN',
  Hindi: 'hi-IN',
}

function loadLanguage(): Language {
  try {
    const stored = localStorage.getItem(LANGUAGE_KEY)
    if (stored === 'English' || stored === 'Telugu' || stored === 'Hindi') return stored
  } catch {
    return 'English'
  }
  return 'English'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(loadLanguage)

  useEffect(() => {
    document.documentElement.lang = locales[language]
    try {
      localStorage.setItem(LANGUAGE_KEY, language)
    } catch {
      return
    }
  }, [language])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
  }, [])

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  )
}
