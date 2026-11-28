import { Link } from 'react-router-dom'

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 no-underline" aria-label="FormEase AI home">
      <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl shadow-sm">
        <svg viewBox="0 0 48 48" className="h-full w-full" role="img" aria-label="FormEase AI logo">
          <defs>
            <linearGradient id="formease-logo-bg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop stopColor="#4F46E5" />
              <stop offset="1" stopColor="#312E81" />
            </linearGradient>
          </defs>
          <rect width="48" height="48" rx="13" fill="url(#formease-logo-bg)" />
          <path d="M14 9.5h14.5L36 17v20.5a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2v-26a2 2 0 0 1 2-2Z" fill="white" />
          <path d="M28.5 9.5V17H36" fill="#C7D2FE" />
          <path d="m17.8 28.8 4.1 4.1 8.6-9.2" fill="none" stroke="#4338CA" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 26.5v3.2M38 24.5v5.2M13.5 34v2" stroke="#A5B4FC" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-ink">
        FormEase <span className="text-brand">AI</span>
      </span>
    </Link>
  )
}
