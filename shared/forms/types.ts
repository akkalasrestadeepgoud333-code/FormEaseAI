// Shared form model used by both the Cloudflare Worker and the React app.
// Keep this file free of runtime dependencies so it can run anywhere (browser, worker, node tests).

export type Lang = 'en' | 'te' | 'hi'
export type Localized = Record<Lang, string>

/**
 * How an answer is understood and validated.
 * The parser for each kind lives in parse.ts.
 */
export type FieldKind =
  | 'name' // person name, capital letters, titles removed
  | 'text' // free text
  | 'date_past' // a date that cannot be in the future (DOB)
  | 'mobile_in' // Indian 10-digit mobile number
  | 'email'
  | 'pincode' // Indian 6-digit PIN code
  | 'aadhaar' // 12-digit Aadhaar number with Verhoeff checksum
  | 'pan' // PAN: 5 letters, 4 digits, 1 letter
  | 'ifsc' // IFSC: 4 letters, 0, 6 alphanumerics
  | 'number' // digits only
  | 'choice' // one of options
  | 'multi' // several of options
  | 'yesno'
  | 'consent' // must be yes to finish

export type FieldOption = {
  value: string // value written on the form (English, as printed)
  labels: Localized // how it is shown and spoken
  synonyms?: string[] // extra words people say for it, any language
}

export type FieldCondition = {
  field: string
  equals?: string | string[]
  notEquals?: string
  includes?: string // for multi fields
  notEmpty?: boolean
}

export type FormField = {
  id: string
  kind: FieldKind
  labels: Localized
  /** Natural question to ask. Falls back to a generic question built from the label. */
  questions?: Partial<Localized>
  /** Why the form needs this, in simple words. Spoken when the user asks "why?". */
  why?: Partial<Localized>
  /** Example answer. */
  example?: Partial<Localized>
  options?: FieldOption[]
  optional?: boolean
  /** Becomes required when any of these match (overrides `optional`). */
  requiredWhen?: FieldCondition[]
  /** All of these must match for the field to be asked. */
  when?: FieldCondition | FieldCondition[]
  /** At least one of these must match for the field to be asked. */
  whenAny?: FieldCondition[]
  section?: string
  /** Read the value back to the user after it is captured (important numbers, names, dates). */
  confirm?: boolean
  /** Printed as First / Middle / Last name boxes on the PDF (PAN Form 93). */
  splitName?: boolean
  maxLength?: number
}

export type FormSection = { id: string; labels: Localized }

export type FormTemplate = {
  key: string
  title: Localized
  /** One short line explaining what this form is for. */
  summary?: Partial<Localized>
  source_url: string
  official_form_name?: string
  sections?: FormSection[]
  fields: FormField[]
  /** Things the person must carry / do after the PDF, shown on the final screen. */
  next_steps?: Partial<Record<Lang, string[]>>
  is_generic?: boolean
}

export type Values = Record<string, string>

export type ValidationIssue = {
  field: string
  label: string
  type: string
  message: string
}

export type ParseResult =
  | { ok: true; value: string; display?: string }
  | { ok: false; error: string; errorType: string }
