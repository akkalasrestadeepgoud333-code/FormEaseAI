---
title: FormEase AI
sdk: docker
app_port: 7860
---

# FormEase AI

Multilingual application-assistance application in English, Telugu and Hindi. All inference is local and the budget is zero: no paid APIs, paid hosting or paid models.

## Features

- SQLite account database with unique emails, salted PBKDF2 password hashes, HttpOnly session cookies and protected profile routes.
- Professional sign-in, registration and profile pages with client and server validation.
- AI assistant with official-source RAG and a local Ollama model pool: `llama3.2:3b`, `qwen2.5:3b` and `gemma2:2b`, with automatic fallback and a user-visible model selector.
- Local Shruti/Cactus speech-to-text for live microphone dictation and uploaded voice notes in English, Telugu and Hindi, with browser voice selection for spoken replies.
- Form workspace at `/forms`:
  - Upload any known or anonymous form photo for local OCR with `rapidocr_onnxruntime`.
  - Choose a supported form type without a photo.
  - Local AI identifies known forms from OCR text; unrecognised forms become editable anonymous templates with detected fields.
  - Generated anonymous templates are stored locally, so voice filling and PDF export keep working after refresh or restart.
  - Missing-field questions can be spoken aloud through browser speech synthesis.
  - Users can answer by typing or speaking.
  - Download a filled PDF draft generated locally with ReportLab.
  - Apply saved facts and confirm values with spoken read-back before downloading.
- Power Suite at `/features`:
  - Spoken life-event → journey plan with "today / next / after approval" phases and official source pins.
  - Source-truth sidebar with exact excerpts, last-checked dates and refusal receipts.
  - Local fact vault with consent records and reuse across supported form drafts.
  - Rejection-Proof Docket that compares form values with proof text and prints a one-page action PDF.
  - Counter-Mode Card with a printable official-link checklist and counter script.
  - Jargon Decoder for common government and financial terms.
  - Grievance Ghostwriter that drafts but never submits a complaint.
  - Status Whisperer for manual ARN/SRN tracking and follow-up warnings.
  - Deadline Radar for renewals, deadlines and expiry reminders.
  - CSC/helpline script generator with same-language read-aloud.
  - Language Lock keeps the chosen language across plans, checks, scripts and PDFs.
- Recovery Lab at `/recovery`:
  - Draft State Machine with explicit states, guaranteed local autosave, duplicate-submit guard and JSON export.
  - OCR Confidence Review Queue with machine-read values, confidence, source lines and manual corrections.
  - Alias and Locale-Format Vault for legal-name order, initials, dates, addresses and identifier variants.
  - Stuck-Step Handoff Packet with PII redaction and no auto-send.
  - Local Error Decoder for rejection, KYC, OTP, payment and session failures.
  - Submission Receipt Journal that keeps “sent” separate from confirmed acknowledgement.
  - Field Provenance Cards, citation freshness linter, preflight cards and local-only proof panel.
  - Consent Ledger, document provenance ledger, content-language overlay and accessible answer-sheet export.
  - Ask-Your-Document citations, script-aware OCR router and offline model-health dashboard.
- Assistant replies now include structured source cards and refusal receipts.
- Assistant language lock now rejects English prose for Telugu/Hindi replies and falls back to localized source-link answers when the local model cannot answer in the selected language.
- Spoken answers use maximum browser volume by default and include a persistent voice-volume slider in the assistant workspace.
- Persistent voice agent at bottom-right on every page:
  - Remembers conversation and active form context across route changes and refresh within the session.
  - Understands spoken names, dates, mobile numbers, Aadhaar, PAN, addresses and select options in English, Telugu and Hindi.
  - Asks natural, empathetic follow-up questions instead of reading field labels mechanically.
  - Supports text input, voice input, interruption while speaking, and listening/speaking/processing indicators.
  - Maps answers into form fields, validates them, requests review and requires explicit confirmation; nothing is submitted automatically.
  - Falls back to official-source answers for general questions outside the active form.
  - Detects frustration, worry, confusion, urgency, hesitation and positive signals in English, Telugu and Hindi, then adapts tone, wording and speech pace.
  - Explains any field in simple language using the visible field label and hint; it never invents eligibility or official requirements.
  - Confirms repaired validation issues and shows live form progress.
  - Offers quick actions for explanation, repeat, slower speech and faster speech, plus persistent speech-rate and local-model controls.
- Local SQLite tables for facts, cases, drafts, provenance, consents, audit events, statuses, deadlines and grievances.
- Larger free STT benchmark sets with speaker-held-out splits in `datasets/`.

The generated PDF is a draft, not an official government form. Always verify and submit through the official portal.

Feature data is stored only in the local SQLite database. Status tracking is manual, grievance drafts are never submitted, and the application is not affiliated with any government department.

## Run

```bash
npm install
npm run dev
```

```bash
python -m pip install -r backend/requirements.txt
ollama pull llama3.2:3b
ollama pull qwen2.5:3b
ollama pull gemma2:2b
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Frontend: `http://localhost:5173`
Backend: `http://127.0.0.1:8000`
Health: `http://127.0.0.1:8000/api/health`
Database: `backend/data/formease.db`

Set `OLLAMA_MODELS` to a comma-separated local model order and `OLLAMA_MODEL` to the default model. Telugu and Hindi prefer `qwen2.5:3b` when installed; English prefers the configured order. `/api/health` reports installed models and the active model.

The Vite dev server proxies `/api` to the backend, so auth cookies work same-origin. Set `VITE_API_URL` only when serving the frontend from another origin.

## Android mobile app

The Android app is a Capacitor wrapper around this React UI. It keeps inference local on your computer and talks to the FastAPI backend over the same Wi-Fi; it does not use a cloud service and does not run Ollama or the Python models on the phone.

Start the backend so the phone can reach it:

```bash
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
```

Build and install the APK:

```bash
npm install
npm run mobile:apk
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to the phone and install it, or run `npm run mobile:open` to install through Android Studio.

Open the app, go to **Mobile app**, enter the computer's LAN address such as `http://192.168.1.100:8000`, tap **Test connection**, then **Save and restart**. The phone and computer must be on the same Wi-Fi. Windows users can find the LAN address with `ipconfig` (IPv4 address of the Wi-Fi adapter).

Microphone and camera permissions are requested by the app. Local STT remains on the computer, so the app still needs the backend running; turn it off only after closing the app.

The PWA/USB path still works as a fallback. Use `adb reverse tcp:5173 tcp:5173` and open `http://localhost:5173` on the phone if you do not want to install the APK.

## Public free cloud deployment

GitHub stores source code; it does not run the app. For a public URL without keeping your computer on, this project includes a single Docker image that serves the built React UI and the FastAPI backend together, starts Ollama inside the container, and pulls `llama3.2:3b` and `qwen2.5:3b` at startup.

Use a free Hugging Face Space with the Docker SDK:

1. Create a Space and choose **Docker** as the SDK.
2. In the Space settings, add a Trusted Publisher: provider **GitHub Actions**, repository `akkalasrestadeepgoud333-code/FormEaseAI`, branch `main`, workflow `deploy-huggingface.yml`.
3. In the GitHub repository, add a repository **variable** (not a secret) `HF_SPACE_REPO` = `username/space-name`.
4. Set the Space environment variable `FORMEASE_SECURE_COOKIES=1` so the Android app can stay signed in over HTTPS.
5. Push to the `main` branch. `.github/workflows/deploy-huggingface.yml` publishes keylessly with OIDC; no `HF_TOKEN` is stored.
6. Open the Space URL. The first boot can take several minutes while models download.
7. In the installed Android app, open **Mobile app**, enter the Space URL, tap **Test connection**, then **Save and restart**. The phone no longer needs your PC.

Free cloud limits matter: the Space sleeps after inactivity, the first request after waking is slow, and the filesystem is not persistent, so SQLite data and generated drafts can reset after a restart. This is suitable for a portfolio/demo deployment, not a production service holding real personal documents. The local desktop and Android paths remain the private, local-only options.

## Main API

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `PATCH /api/auth/profile`
- `GET /api/health`
- `POST /api/speech/transcribe`
- `POST /api/assistant`
- `GET /api/forms/templates`
- `POST /api/forms/analyze`
- `POST /api/forms/converse`
- `POST /api/forms/pdf`
- `POST /api/documents/pdf`
- `POST /api/features/journey`
- `POST /api/features/source-truth`
- `POST /api/features/docket/check`
- `POST /api/features/docket/pdf`
- `POST /api/features/jargon/decode`
- `POST /api/features/grievance/draft`
- `POST /api/features/counter-script`
- `GET|POST /api/features/facts`
- `GET|POST /api/features/cases`
- `GET|POST|PATCH /api/features/statuses`
- `GET|POST /api/features/deadlines`
- `GET|POST /api/features/grievances`
- `GET /api/features/export`
- `GET|POST /api/recovery/drafts`
- `POST /api/recovery/ocr/review`
- `POST /api/recovery/aliases/generate`
- `POST /api/recovery/errors/decode`
- `POST /api/recovery/handoff`
- `POST /api/recovery/field-cards`
- `POST /api/recovery/citations/lint`
- `POST /api/recovery/preflight`
- `GET /api/recovery/privacy`
- `POST /api/recovery/language-overlay`
- `POST /api/recovery/accessibility/export`
- `POST /api/recovery/ask-document`
- `POST /api/recovery/ocr/router`
- `POST /api/recovery/ocr/router/image`
- `GET /api/recovery/model-health`
- `GET|POST /api/recovery/aliases`
- `GET|POST /api/recovery/receipts`
- `GET|POST /api/recovery/consents`
- `GET|POST /api/recovery/documents`
- `GET /api/recovery/export`
- `DELETE /api/recovery/data`

## Checks

```bash
npm run lint
npm run a11y
npm run build
python backend/eval_agent.py
```

Dataset details and benchmark results are in `datasets/README.md`.
