// Templates now live in /shared/forms so the browser app and the Worker use the exact same
// questions, validation and conditions (the app keeps working offline with the same rules).
export { TEMPLATES, GENERIC_TEMPLATE, findTemplate, isKnownTemplate, resolveTemplateKey, detectFormRequest, normalizeFormNames } from '../../shared/forms/templates'
export type { FormField, FormTemplate } from '../../shared/forms/types'
export { toLegacyTemplate } from '../../shared/forms/legacy'
