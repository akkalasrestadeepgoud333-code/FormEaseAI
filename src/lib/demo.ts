const demoUser = {
  id: 'demo-user',
  full_name: 'Demo User',
  email: 'demo@example.com',
  phone: '',
  preferred_language: 'English',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

const templates = [
  {
    key: 'learner-licence',
    title: { en: 'Learning licence', te: 'లెర్నర్ లైసెన్స్', hi: 'लर्नर लाइसेंस' },
    source_url: 'https://example.gov/learner-licence',
    fields: [
      { id: 'full_name', labels: { en: 'Full name' }, type: 'text' },
      { id: 'date_of_birth', labels: { en: 'Date of birth' }, type: 'date' },
      { id: 'mobile', labels: { en: 'Mobile number' }, type: 'tel' },
      { id: 'address', labels: { en: 'Address' }, type: 'text' },
    ],
  },
  {
    key: 'passport',
    title: { en: 'Passport', te: 'పాస్\u200cపోర్ట్', hi: 'पासपोर्ट' },
    source_url: 'https://example.gov/passport',
    fields: [
      { id: 'full_name', labels: { en: 'Full name' }, type: 'text' },
      { id: 'date_of_birth', labels: { en: 'Date of birth' }, type: 'date' },
      { id: 'mobile', labels: { en: 'Mobile number' }, type: 'tel' },
    ],
  },
  {
    key: 'aadhaar-update',
    title: { en: 'Aadhaar update', te: 'ఆధార్ అప్\u200cడేట్', hi: 'आधार अपडेट' },
    source_url: 'https://example.gov/aadhaar-update',
    fields: [
      { id: 'full_name', labels: { en: 'Full name' }, type: 'text' },
      { id: 'mobile', labels: { en: 'Mobile number' }, type: 'tel' },
      { id: 'address', labels: { en: 'Address' }, type: 'text' },
    ],
  },
  {
    key: 'gst-registration',
    title: { en: 'GST registration', te: 'జీఎస\u200cటీ రిజిస్ట్రేషన్', hi: 'जीएसटी पंजीकरण' },
    source_url: 'https://example.gov/gst-registration',
    fields: [
      { id: 'business_name', labels: { en: 'Business name' }, type: 'text' },
      { id: 'mobile', labels: { en: 'Mobile number' }, type: 'tel' },
      { id: 'address', labels: { en: 'Address' }, type: 'text' },
    ],
  },
]

const source = {
  title: 'Example official portal',
  url: 'https://example.gov',
  last_checked: '2026-11-29',
  excerpt: 'Static demo source card. Verify details on the official portal.',
}

const listResponses: Record<string, unknown> = {
  'features/facts': { facts: [] },
  'features/cases': { cases: [] },
  'features/statuses': { statuses: [] },
  'features/deadlines': { deadlines: [] },
  'features/grievances': { grievances: [] },
  'features/export': { facts: [], cases: [], statuses: [], deadlines: [], grievances: [] },
  'recovery/drafts': { drafts: [] },
  'recovery/ocr/reviews': { reviews: [] },
  'recovery/aliases': { aliases: [] },
  'recovery/handoff': { packets: [] },
  'recovery/receipts': { receipts: [] },
  'recovery/consents': { consents: [] },
  'recovery/documents': { documents: [] },
  'recovery/export': { drafts: [], aliases: [], receipts: [], consents: [], documents: [] },
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function pdf(): Response {
  const body = '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF'
  return new Response(new TextEncoder().encode(body), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="formease-demo.pdf"',
    },
  })
}

function readBody(init?: RequestInit): Record<string, unknown> {
  try {
    const value = typeof init?.body === 'string' ? JSON.parse(init.body) : {}
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function selectedTemplate(init?: RequestInit): (typeof templates)[number] {
  if (init?.body instanceof FormData) {
    const key = init.body.get('form_key')
    const match = templates.find((template) => template.key === key)
    if (match) return match
  }
  const key = readBody(init).form_key
  return templates.find((template) => template.key === key) ?? templates[0]
}

function apiPath(input: RequestInfo | URL): string | null {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
  try {
    const path = new URL(raw, window.location.origin).pathname
    const marker = path.indexOf('/api/')
    return marker === -1 ? null : path.slice(marker + 5).replace(/\/$/, '')
  } catch {
    return null
  }
}

function demoFetch(input: RequestInfo | URL, init?: RequestInit): Response | null {
  const path = apiPath(input)
  if (path === null) return null

  const method = (init?.method ?? 'GET').toUpperCase()

  if (path === 'api/health' || path === 'health') {
    return json({ status: 'ok', llm_model: 'demo', llm_models: { active: 'demo', available: ['demo'] } })
  }

  if (path.startsWith('auth/me') || path.startsWith('auth/login') || path.startsWith('auth/register') || path.startsWith('auth/profile')) {
    return json(demoUser)
  }
  if (path.startsWith('auth/logout')) return json({ ok: true })

  if (path === 'forms/templates') return json({ templates })
  if (path === 'forms/analyze') {
    const template = selectedTemplate(init)
    return json({
      template,
      values: { [template.fields[0].id]: 'Demo User' },
      missing: template.fields.slice(1).map((field) => ({
        id: field.id,
        label: field.labels.en,
        question: `What is your ${field.labels.en.toLowerCase()}?`,
      })),
      ocr_text: 'Demo OCR text from a static form preview.',
      ocr_engine: 'demo',
      form_engine: 'static-demo',
      source_url: template.source_url,
    })
  }
  if (path === 'forms/converse') {
    return json({
      language: 'English',
      intent: 'answer',
      text: 'This is a static demo reply. Connect a backend to use the local AI assistant.',
      field_updates: [],
      values: readBody(init).values ?? {},
      validation_issues: [],
      question: null,
      requires_review: false,
      submitted: false,
      progress: { filled: 0, total: 0, percent: 0 },
      model: 'demo',
    })
  }

  if (path === 'speech/transcribe') {
    return json({ text: 'Demo transcript', language: 'english', engine: 'demo', model: 'demo' })
  }

  if (path === 'assistant') {
    return json({
      intro: 'Welcome to the static FormEase AI demo. You can explore every workspace without setup.',
      sections: [
        { title: 'Documents', items: ['Identity proof', 'Address proof', 'Passport photo'] },
        { title: 'Next steps', items: ['Check the official portal', 'Review every answer before downloading'] },
      ],
      note: 'This response is generated locally in the browser for the public demo only.',
      suggested: ['What documents do I need?', 'What happens after approval?'],
      engine: 'static-demo',
      sourceCount: 1,
      source_count: 1,
      language: 'English',
      model: 'demo',
      refusal_receipt: null,
      sources: [source],
    })
  }

  if (path === 'features/journey') {
    return json({
      language: 'English',
      title: 'Demo journey',
      detected_application: 'Application',
      phases: [
        { key: 'today', title: 'Today', items: ['Collect documents', 'Check eligibility on the official portal'] },
        { key: 'next', title: 'Next', items: ['Fill the form', 'Review every answer'] },
        { key: 'after', title: 'After approval', items: ['Track status manually', 'Keep acknowledgement safe'] },
      ],
      sources: [source],
      refusal_receipt: null,
      disclaimer: 'Static demo guidance. Verify official requirements.',
    })
  }
  if (path === 'features/source-truth') {
    return json({ language: 'English', verified: true, sources: [source], refusal_receipt: null, note: 'Static demo source check.' })
  }
  if (path === 'features/docket/check') {
    return json({
      language: 'English',
      form_key: 'learner-licence',
      title: 'Learning licence',
      source_url: 'https://example.gov/learner-licence',
      draft_id: 'demo-draft',
      checked_fields: 1,
      document_count: 0,
      findings: [],
      actions: ['Compare every value with your original proof before submitting.'],
      risk: 'low',
      disclaimer: 'Static demo check.',
    })
  }
  if (path === 'features/jargon/decode') {
    return json({ language: 'English', matches: [{ term: 'Acknowledgement', meaning: 'Proof that a portal received your application.' }], note: 'Static demo decoder.' })
  }
  if (path === 'features/grievance/draft') {
    return json({
      language: 'English',
      application: 'Application',
      draft: 'Draft complaint generated for the static demo. Nothing was submitted.',
      channels: ['Official portal', 'Helpline'],
      disclaimer: 'Drafts are never submitted automatically.',
      submitted: false,
    })
  }
  if (path === 'features/counter-script') {
    return json({
      language: 'English',
      script: 'Please tell me which document is missing and where I can upload it.',
      checklist: ['Carry original documents', 'Keep acknowledgement ready'],
      disclaimer: 'Static demo script.',
    })
  }

  if (path === 'recovery/ocr/review' || path === 'recovery/ocr/router' || path === 'recovery/ocr/router/image') {
    return json({
      language: 'English',
      form_key: 'learner-licence',
      title: 'Learning licence',
      detected_scripts: ['English'],
      engine: 'demo',
      reason: 'Static demo OCR preview.',
      normalized_text: 'Demo OCR text',
      items: [{ field: 'full_name', label: 'Full name', raw_value: 'Demo User', value: 'Demo User', confidence: 100, needs_review: false, source_line: '1', status: 'ok' }],
      mean_confidence: 100,
      postprocessing: [],
      needs_review_count: 0,
      disclaimer: 'Static demo OCR result.',
    })
  }
  if (path === 'recovery/aliases/generate') {
    return json({ fact_key: readBody(init).fact_key ?? 'full_name', variants: ['Demo User', 'DEMO USER'] })
  }
  if (path === 'recovery/handoff') {
    return json({ id: 'demo-packet', application: 'Application', redacted: true, packet: 'Static demo handoff packet.', auto_sent: false, created_at: '2026-11-29T00:00:00Z' })
  }
  if (path === 'recovery/errors/decode') {
    return json({
      language: 'English',
      error_text: 'Demo error',
      matches: [{ cause: 'Details did not match', next_action: 'Check spelling and retry manually', confidence: 'low', auto_retry_allowed: false }],
      disclaimer: 'Static demo decoder.',
    })
  }
  if (path === 'recovery/field-cards') {
    return json({ language: 'English', form_key: 'learner-licence', cards: [{ field: 'full_name', value: 'Demo User', source: 'demo' }], note: 'Static demo field cards.' })
  }
  if (path === 'recovery/citations/lint') {
    return json({ citation_map: [], markers: [], resolved: [], unresolved: [], claims_without_citation: false, stale_sources: [], note: 'Static demo citation check.' })
  }
  if (path === 'recovery/preflight') {
    return json({ ready: true, issues: [], note: 'Static demo preflight.' })
  }
  if (path === 'recovery/privacy') {
    return json({
      local_only: true,
      database_path: 'static-demo',
      external_services: [],
      network_calls: [],
      stored_categories: [],
      ai_visibility: 'No data leaves the browser in this demo.',
      deletion_scope: 'Browser-only demo state.',
      export_endpoint: '/api/recovery/export',
    })
  }
  if (path === 'recovery/model-health') {
    return json({
      status: 'ok',
      models: ['demo'],
      rapidocr_available: true,
      rapidocr_version: 'demo',
      ollama_path: 'not used',
      ollama_path_exists: false,
      rag_records: 0,
      browser_speech: 'available',
      checked_at: '2026-11-29T00:00:00Z',
    })
  }
  if (path === 'recovery/ask-document') {
    return json({ language: 'English', question: 'Demo question', answer: 'Static demo answer.', sources: [source], refusal_receipt: null })
  }
  if (path === 'recovery/language-overlay') {
    return json({ language: 'English', original_language: 'English', overlay: [], note: 'Static demo language overlay.' })
  }
  if (path === 'recovery/accessibility/export') {
    return json({ language: 'English', html: '<p>Demo answer sheet</p>', text: 'Demo answer sheet', title: 'Demo answer sheet' })
  }

  if (path === 'forms/pdf' || path === 'documents/pdf' || path === 'features/docket/pdf') return pdf()

  if (method === 'DELETE') return json({ ok: true })
  if (listResponses[path] !== undefined) return json(listResponses[path])
  if (method === 'POST' || method === 'PATCH' || method === 'PUT') {
    const body = readBody(init)
    return json({
      ...body,
      id: body.id ?? 'demo-record',
      key: body.key ?? 'demo',
      created_at: '2026-11-29T00:00:00Z',
      updated_at: '2026-11-29T00:00:00Z',
      ok: true,
    })
  }
  return json({ ok: true })
}

export function installDemoMode() {
  const originalFetch = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const response = demoFetch(input, init)
    return response ? Promise.resolve(response) : originalFetch(input, init)
  }
}
