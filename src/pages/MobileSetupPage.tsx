import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { AlertTriangle, CheckCircle2, RefreshCw, Smartphone, Wifi } from 'lucide-react'
import { clearApiBase, getApiBase, normalizeApiBase, setApiBase } from '../lib/api'

export function MobileSetupPage() {
  const [backendUrl, setBackendUrl] = useState(getApiBase() || 'http://192.168.1.100:8000')
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)
  const native = Capacitor.isNativePlatform()

  const testConnection = async () => {
    setTesting(true)
    setStatus('Checking the desktop backend…')
    try {
      const base = normalizeApiBase(backendUrl)
      if (!base) throw new Error('Enter your computer LAN address first.')
      const response = await fetch(`${base}/api/health`)
      if (!response.ok) throw new Error(`Backend returned ${response.status}.`)
      const data = (await response.json()) as { status?: string }
      if (data.status !== 'ok') throw new Error('Backend is not ready yet.')
      setStatus(`Connected. Ollama model and local services are ready at ${base}.`)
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
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Connect to your computer</h1>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-muted">
        {native
          ? 'This installed app can connect to your computer or to the deployed FormEase cloud backend.'
          : 'In a browser this page configures the same address used by the app.'}
      </p>

      <div className="mt-6 space-y-4 rounded-xl border border-line bg-surface p-5">
        <div className="flex items-start gap-2 rounded-lg bg-brand-soft p-3 text-xs leading-5 text-brand">
          <Wifi className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            Use the deployed Space URL for phone-only access, or keep the backend running on your computer with <code>python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000</code> and connect the phone to the same Wi-Fi.
          </p>
        </div>
        <label className="block text-sm font-medium text-ink" htmlFor="backend-url">
          Computer address
        </label>
        <input
          id="backend-url"
          value={backendUrl}
          onChange={(event) => setBackendUrl(event.target.value)}
          inputMode="url"
          autoComplete="off"
          placeholder="http://192.168.1.100:8000"
          className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink"
        />
        <p className="text-xs leading-5 text-muted">
          On Windows, run <code>ipconfig</code> and use the IPv4 address of the Wi-Fi adapter.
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
            Save and restart
          </button>
          <button
            type="button"
            onClick={clearApiBase}
            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-muted"
          >
            Use local proxy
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
    </div>
  )
}
