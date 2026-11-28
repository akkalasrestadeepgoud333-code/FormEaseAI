import { useState } from 'react'
import { AlertTriangle, FileImage, FileText, UploadCloud, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CameraCapture } from '../components/CameraCapture'

type UploadedFile = {
  id: string
  name: string
  size: string
  kind: string
}

export function ScannerPage() {
  const [files, setFiles] = useState<UploadedFile[]>([])
  const [dragging, setDragging] = useState(false)

  const addFile = (file: File) => {
    setFiles((items) => [
      ...items,
      {
        id: `${file.name}-${file.lastModified}-${Math.random()}`,
        name: file.name,
        size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
        kind: file.type || 'Unknown file type',
      },
    ])
  }

  const addFiles = (list: FileList | null) => {
    if (!list) return
    Array.from(list).forEach(addFile)
  }

  const handleCapturedPhoto = (blob: Blob, fileName: string) => {
    addFile(new File([blob], fileName, { type: blob.type || 'image/jpeg' }))
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Documents</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Document upload and scanner</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        Add documents for a local preview. To read a form photo, find missing fields and download a filled PDF draft, use the{' '}
        <Link to="/forms" className="font-medium text-brand hover:underline">
          form workspace
        </Link>
        .
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="surface rounded-xl p-6">
          <div
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              addFiles(event.dataTransfer.files)
            }}
            className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
              dragging ? 'border-brand bg-brand-soft' : 'border-line bg-canvas'
            }`}
          >
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-soft text-brand">
              <UploadCloud className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-4 text-sm font-medium text-ink">Drop files here, or choose from your device</p>
            <p className="mt-1 text-xs text-muted">PDF, PNG, JPG, JPEG or WEBP</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <CameraCapture
                buttonLabel="Take photo"
                className="inline-flex items-center gap-2 rounded-lg border border-brand/30 bg-brand-soft px-4 py-2 text-sm font-medium text-brand hover:border-brand"
                onCapture={handleCapturedPhoto}
              />
              <label className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover">
                Choose files
                <input
                  type="file"
                  multiple
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  aria-label="Choose files to scan"
                  className="sr-only"
                  onChange={(event) => { addFiles(event.target.files); event.target.value = '' }}
                />
              </label>
            </div>
          </div>

          {files.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-semibold text-ink">Selected files</h2>
              <ul className="mt-3 space-y-2">
                {files.map((file) => (
                  <li key={file.id} className="flex items-center gap-3 rounded-lg border border-line bg-canvas p-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface text-brand ring-1 ring-line">
                      {file.kind.includes('pdf') ? <FileText className="h-4 w-4" /> : <FileImage className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-ink">{file.name}</span>
                      <span className="block text-xs text-muted">{file.size} · {file.kind}</span>
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-warning">Not scanned</span>
                    <button
                      type="button"
                      onClick={() => setFiles((items) => items.filter((item) => item.id !== file.id))}
                      className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-surface hover:text-ink"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <section className="surface rounded-xl p-6">
            <h2 className="text-sm font-semibold text-ink">Scanner status</h2>
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-warning">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>This preview keeps files in your browser. Form-photo OCR runs locally in the form workspace.</span>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ['Upload', files.length > 0 ? 'Ready' : 'Waiting'],
                ['Document identification', 'In form workspace'],
                ['Text extraction', 'In form workspace'],
                ['Field explanations', 'In form workspace'],
              ].map(([label, status]) => (
                <div key={label} className="flex items-center justify-between border-b border-line pb-3 last:border-0 last:pb-0">
                  <dt className="text-muted">{label}</dt>
                  <dd className={`text-xs font-medium ${status === 'Ready' ? 'text-success' : 'text-muted'}`}>{status}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="surface rounded-xl p-6">
            <h2 className="text-sm font-semibold text-ink">What this screen will support</h2>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-muted">
              <li>Identify the form purpose and its sections.</li>
              <li>Highlight unclear fields and ask you to confirm.</li>
              <li>Explain fields in your selected language.</li>
              <li>Suggest values only after you grant permission and review each one.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
