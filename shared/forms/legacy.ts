// Older screens (Form Filler, floating chat) read templates in the original shape:
// { type: 'text' | 'date' | 'tel' | 'select' | 'true_false', options: string[] }.
// This adapter keeps them working while exposing the richer fields too.

import type { FieldKind, FormField, FormTemplate } from './types'

export type LegacyFieldType = 'text' | 'date' | 'tel' | 'select' | 'mcq' | 'checkbox' | 'true_false' | 'feedback' | 'rating'

export function legacyType(kind: FieldKind): LegacyFieldType {
  switch (kind) {
    case 'date_past':
      return 'date'
    case 'mobile_in':
      return 'tel'
    case 'choice':
      return 'select'
    case 'multi':
      return 'checkbox'
    case 'yesno':
    case 'consent':
      return 'true_false'
    default:
      return 'text'
  }
}

export type LegacyField = Omit<FormField, 'options'> & {
  type: LegacyFieldType
  options?: string[]
  choices?: FormField['options']
  hints?: FormField['example']
}

export type LegacyTemplate = Omit<FormTemplate, 'fields'> & { fields: LegacyField[] }

export function toLegacyTemplate(template: FormTemplate): LegacyTemplate {
  return {
    ...template,
    fields: template.fields.map((field) => ({
      ...field,
      type: legacyType(field.kind),
      options: field.options?.map((o) => o.value),
      choices: field.options,
      hints: field.example,
    })),
  }
}
