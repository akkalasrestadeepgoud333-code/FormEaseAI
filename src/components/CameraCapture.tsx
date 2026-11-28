import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, RefreshCw, X } from 'lucide-react'
import { useLanguage } from '../lib/languageContext'

type CameraCaptureProps = {
  buttonLabel: string
  className?: string
  onCapture: (blob: Blob, fileName: string) => void
}

const copy = {
  English: {
    title: 'Take form photo',
    insecure: 'Camera needs HTTPS or localhost. Open this app on localhost or a secure address.',
    denied: 'Camera could not start. Allow camera access and try again.',
    notReady: 'Camera is still starting. Please wait a moment.',
    failed: 'Photo could not be saved. Please try again.',
    flip: 'Flip camera',
    capture: 'Capture photo',
    cancel: 'Cancel',
  },
  Telugu: {
    title: 'ఫార్మ్ ఫోటో తీయండి',
    insecure: 'కెమెరాకు HTTPS లేదా localhost కావాలి. యాప్ ని localhost లేదా సురక్షిత చిరునామాలో తెరవండి.',
    denied: 'కెమెరా మొదలవ్లేదు. కెమెరా అనుమతి ఇచ్చి మళ్లీ ప్రయత్నించండి.',
    notReady: 'కెమెరా ఇంకా మొదలవుతోంది. కాసేపు వేచి ఉండండి.',
    failed: 'ఫోటో భద్రపరచలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
    flip: 'కెమెరా మార్చండి',
    capture: 'ఫోటో తీయండి',
    cancel: 'రద్దు చేయండి',
  },
  Hindi: {
    title: 'फ़ॉर्म की फ़ोटो लें',
    insecure: 'कैमरे के लिए HTTPS या localhost चाहिए। ऐप को localhost या सुरक्षित पते पर खोलें।',
    denied: 'कैमरा शुरू नहीं हो सका। कैमरा अनुमति दें और फिर प्रयास करें।',
    notReady: 'कैमरा अभी शुरू हो रहा है। कृपया थोड़ा इंतज़ार करें।',
    failed: 'फ़ोटो सेव नहीं हो सकी। कृपया फिर प्रयास करें।',
    flip: 'कैमरा बदलें',
    capture: 'फ़ोटो लें',
    cancel: 'रद्द करें',
  },
}

export function CameraCapture({ buttonLabel, className = '', onCapture }: CameraCaptureProps) {
  const { language } = useLanguage()
  const ui = copy[language]
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }, [])

  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(ui.insecure)
      return
    }
    try {
      stopCamera()
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode } },
        audio: false,
      })
      streamRef.current = stream
      setOpen(true)
      requestAnimationFrame(() => {
        if (!videoRef.current) return
        videoRef.current.srcObject = stream
        void videoRef.current.play()
      })
    } catch {
      setError(ui.denied)
    }
  }

  const flipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment'
    setFacingMode(next)
    void startCamera(next)
  }

  const closeCamera = () => {
    stopCamera()
    setOpen(false)
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video?.videoWidth || !video.videoHeight) {
      setError(ui.notReady)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError(ui.failed)
          return
        }
        onCapture(blob, `formease-photo-${Date.now()}.jpg`)
        closeCamera()
      },
      'image/jpeg',
      0.9,
    )
  }

  return (
    <>
      <button type="button" className={className} onClick={() => void startCamera()}>
        <Camera className="h-4 w-4" aria-hidden="true" />
        {buttonLabel}
      </button>
      {error && !open && (
        <p className="mt-2 text-xs text-warning" role="alert">
          {error}
        </p>
      )}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={ui.title}>
          <div className="w-full max-w-lg rounded-2xl border border-line bg-surface p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-ink">{ui.title}</p>
              <button
                type="button"
                className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"
                onClick={closeCamera}
                aria-label={ui.cancel}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <video ref={videoRef} autoPlay playsInline muted className="mt-3 aspect-[4/3] w-full rounded-xl bg-black object-cover" />
            {error && (
              <p className="mt-2 text-xs text-warning" role="alert">
                {error}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink hover:border-brand"
                onClick={flipCamera}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> {ui.flip}
              </button>
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm text-white hover:bg-brand-dark"
                onClick={capturePhoto}
              >
                <Camera className="h-4 w-4" aria-hidden="true" /> {ui.capture}
              </button>
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink hover:border-brand"
                onClick={closeCamera}
              >
                <CameraOff className="h-4 w-4" aria-hidden="true" /> {ui.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
