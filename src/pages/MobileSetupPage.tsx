import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { AlertTriangle, CheckCircle2, RefreshCw, Smartphone, Wifi } from 'lucide-react'
import { clearApiBase, getApiBase, normalizeApiBase, setApiBase } from '../lib/api'

const CLOUD_URL = 'https://formeaseai.callora-relay-prototype.workers.dev'

export function MobileSetupPage() {
  const [backendUrl, setBackendUrl] = useState(getApiBase() || '')
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)
  const native = Capacitor.isNativePlatform()

  const testConnection = async () => {
    setTesting(true)
    setStatus('Checking the backend…')
    try {
      const base = normalizeApiBase(backendUrl)
      if (!base) throw new Error('Use the cloud backend or enter a custom backend address.')
      const response = await fetch(`${base}/api/health`)
      if (!response.ok) throw new Error(`Backend returned ${response.status}.`)
      const data = (await response.json()) as { status?: string }
      if (data.status !== 'ok') throw new Error('Backend is not ready yet.')
      setStatus(`Connected to ${base}.`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not reach the backend.')
    } finally {
      setTesting(false)
    }
  }

  const save = () => {
    try {
      setApiBase(backendUrl)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'That address is not valid.')
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-brand-soft p-2 text-brand">
          <Smartphone className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Mobile app</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Backend connection</h1>
        </div>
      </div>

      {native ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm leading-6 text-muted">
            This installed app always uses the FormEase cloud backend. Your computer can be switched off; keep mobile data or Wi-Fi on.
          </p>
          <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-ink">Cloud backend</p>
              <p className="mt-1 break-all text-xs leading-5 text-muted">{CLOUD_URL}</p>
              <p className="mt-2 text-xs leading-5 text-muted">
                If the agent does not reply, the phone is offline or the cloud service is temporarily unreachable. Recheck the connection below.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Recheck connection
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-4 rounded-xl border border-line bg-surface p-5">
          <p className="text-sm leading-6 text-muted">
            This browser uses the FormEase cloud backend by default. Custom addresses are for local development only.
          </p>
          <div className="flex items-start gap-2 rounded-lg bg-brand-soft p-3 text-xs leading-5 text-brand">
            <Wifi className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>Leave this blank to use the deployed FormEase cloud backend.</p>
          </div>
          <label className="block text-sm font-medium text-ink" htmlFor="backend-url">
            Custom backend address
          </label>
          <input
            id="backend-url"
            value={backendUrl}
            onChange={(event) => setBackendUrl(event.target.value)}
            inputMode="url"
            autoComplete="off"
            placeholder="Leave blank to use the cloud backend"
            className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
          />
          <p className="text-xs leading-5 text-muted">
            If you saved a local computer address before, click <strong>Use cloud backend</strong> to clear it.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void testConnection()}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink disabled:opacity-60"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {testing ? 'Checking…' : 'Test connection'}
            </button>
            <button
              type="button"
              onClick={save}
              className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white"
            >
              Save custom backend
            </button>
            <button
              type="button"
              onClick={clearApiBase}
              className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-muted"
            >
              Use cloud backend
            </button>
          </div>
          <p className="flex items-start gap-2 text-sm text-muted" aria-live="polite">
            {status ? (
              status.startsWith('Connected') ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden="true" />
              )
            ) : null}
            <span>{status}</span>
          </p>
        </div>
      )}
    </div>
  )
}
