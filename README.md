# FormEase AI

Multilingual application-assistance app in English, Telugu and Hindi. The production app is fully hosted: a Cloudflare Worker serves the website and API, D1 stores account data, and Workers AI provides chat and speech-to-text. No computer backend, Ollama, local database or paid API is required to use it.

Live app: `https://formeaseai.callora-relay-prototype.workers.dev`

Anyone with the URL can open the live app and use the guest agent. Saved chats, forms and account data remain separated by login/session; no keys or secrets are shipped in the frontend bundle.

## Features

- Cloud-first React frontend with guest assistant access and optional account sign-in.
- Cloudflare Worker API with D1 persistence, salted PBKDF2 password hashes and HttpOnly session cookies.
- Workers AI assistant with official-source grounding, structured JSON replies, emotion detection and language locking for English, Telugu and Hindi.
- Cloud Whisper transcription for Telugu/Hindi voice input; native Android recognition is used for English voice input; native Android TTS speaks replies in the selected language.
- Browser OCR with `tesseract.js` and worker-side form analysis.
- Guided application templates for learning licence, passport, Aadhaar, scholarship, bank account and GST registration.
- Form filling asks missing fields one at a time and blocks PDF download until all fields are complete.
- Persistent floating voice agent with chat history, form context, interruption, repeat, speech-rate control and emotion-aware pacing.
- PDF drafts are clearly marked as drafts and are never submitted to any authority.

## Use the app from GitHub

There is no need to run a local backend.

```bash
git clone https://github.com/akkalasrestadeepgoud333-code/FormEaseAI.git
cd FormEaseAI
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend automatically uses the live Cloudflare backend at `https://formeaseai.callora-relay-prototype.workers.dev`. A custom backend address is only needed when developing against your own Worker.

Optional override:

```bash
VITE_API_URL=https://YOUR-WORKER.workers.dev npm run dev
```

## GitHub Pages deployment

`.github/workflows/deploy-pages.yml` builds the frontend and publishes it to GitHub Pages. It uses the live Cloudflare API, so visitors do not run any backend.

1. In GitHub repository settings, set Pages source to **GitHub Actions**.
2. Push to `main` or run the workflow manually.
3. Open the Pages URL printed by GitHub Actions.

## Deploy your own free backend

1. Create a free Cloudflare account and run `npx wrangler login`.
2. Create the D1 database with `npm run db:create`.
3. Put the returned `database_id` into `wrangler.toml`.
4. Apply the schema with `npm run db:migrate`.
5. Deploy with `npm run deploy`.
6. Open the Worker URL printed by Wrangler.

No paid API keys are used. When Workers AI is unavailable, the Worker and app fall back to built-in deterministic guidance.

## Android app

The installed app loads the deployed Worker URL in its WebView. It works anywhere with mobile data or Wi-Fi; the PC can be switched off.

```powershell
$env:FORMEASE_SERVER_URL = "https://formeaseai.callora-relay-prototype.workers.dev"
npm install
npm run mobile:sync
```

Then build with a JDK compatible with the bundled Gradle version:

```powershell
$env:ANDROID_HOME = "C:\Users\srest\AppData\Local\Android\Sdk"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat --no-daemon :app:assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

If Gradle reports unreadable files or reparse points under `android\app\src\main\assets\public`, read and rewrite those files before building. This is a OneDrive sync artifact, not an app error.

## Checks

```bash
npm run typecheck:worker
npm run lint
npm run build
```

## Main API

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `PATCH /api/auth/profile`
- `POST /api/speech/transcribe`
- `POST /api/assistant`
- `GET /api/forms/templates`
- `POST /api/forms/analyze`
- `POST /api/forms/converse`
- `POST /api/forms/pdf`
- `POST /api/documents/pdf`
- `GET|POST /api/features/*`
- `GET|POST /api/recovery/*`

Generated PDFs are drafts. Always verify and submit through the official portal. The app is not affiliated with any government department.
