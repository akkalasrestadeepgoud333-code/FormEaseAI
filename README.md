# FormEase AI

A voice-first helper that fills government forms **with** people, one simple question at a time, in **English, తెలుగు and हिन्दी**. Say *"I want a new Aadhaar"*, answer by voice or by tapping big buttons, check your details, and download the filled PDF to take to the official centre.

Live app: `https://formeaseai.callora-relay-prototype.workers.dev`

Budget: **₹0**. Hosting is a free Cloudflare Worker, D1 database and Workers AI free allowance. No paid API is needed.

## What the voice agent does

- **One question at a time.** It explains *why* each detail is needed, gives an example, and lets people say "skip" for optional questions, "go back", "repeat", or "change my mobile number".
- **Understands messy speech.** It reads spoken numbers in all three languages ("nine eight double four", "తొమ్మిది ఎనిమిది", "नौ आठ"), Telugu and Devanagari digits, spoken dates ("15 ఆగస్టు 1995", "fifteenth of August nineteen ninety five") and spoken emails ("ravi dot kumar at the rate gmail dot com"). It also handles several answers in one sentence.
- **Reads emotions and adapts.** When someone sounds worried, confused, frustrated or in a hurry, it reassures them, explains in simpler words, slows its speech, or keeps replies short. After repeated trouble it offers typing or tapping instead.
- **Answers any side question** ("why do you need my phone?", "which document is address proof?") and then comes back to the form.
- **Validates like the real office would.** It checks for a 10-digit mobile number starting with 6–9, a 6-digit PIN code, the Aadhaar Verhoeff checksum, and dates that are not in the future. It removes Mr/Mrs/Dr from names and writes names in capital letters.
- **Real Aadhaar form.** It follows UIDAI *Form 1 (Enrolment & Update, 18+)*: new or update, resident or NRI, demographics, document or Head-of-Family basis, the full address, POI/POA/DOB proof, and the declaration. Questions that don't apply are skipped. For example, a mobile-only update never asks for the address.
- **PIN code auto-fill.** Saying the PIN fills in the district, state and mandal, and offers the post offices for that PIN as buttons (free India Post API).
- **PDF that prints every language.** The PDF is drawn on the device, so Telugu and Hindi print correctly. Labels are in English plus the person's language, with signature boxes and "what to do next" steps.
- **Works offline.** If the internet or the AI quota runs out, the same rule engine runs in the browser, so nobody gets stuck. Answers are saved on the device and can be continued later.
- **Private by design.** Answers stay on the device. Nothing is submitted anywhere. The agent never asks for an OTP, password or bank PIN.

Other forms: PAN card (new Form 93, Income-tax Rules 2026), Income / Caste / Residence certificates (Tahsildar via MeeSeva), Death certificate (MeeSeva / C&DMA), passport, learner driving licence, scholarship (NSP), bank account (KYC), GST registration.

To add a new form, copy one entry in `shared/forms/templates.ts`. Give every field a question, a reason ("why") and an example in all three languages, then add a full test conversation in `tests/forms.test.ts`.

## How it works

```
Browser / Android app                           Cloudflare Worker (free)
┌───────────────────────────────┐   /api/forms/converse   ┌──────────────────────────────────┐
│ Guided form screen (/fill/…)  │ ──────────────────────▶ │ agent.ts                         │
│  big mic · tap answers · TTS  │                         │  1. clean answer / command?      │
│                               │ ◀────────────────────── │     → rule engine (no AI cost)   │
│ shared/forms (same rules)     │   reply + values        │  2. messy / question / emotion?  │
│  → used offline if API fails  │                         │     → AI model → JSON            │
│ lib/pdf.ts → PDF on device    │                         │  3. every value re-validated     │
└───────────────────────────────┘                         │  4. engine picks next question   │
                                                          └──────────────────────────────────┘
AI model chain (all free): Gemini (if key set) → Groq (if key set) → Workers AI Gemma 4 → Llama 4 Scout → Llama 3.3 70B
```

- `shared/forms/`: the form brain used by both the app and the Worker. It holds the templates (`templates.ts`), parsers (`parse.ts`), the question flow (`engine.ts`), emotion detection (`emotion.ts`) and every sentence in three languages (`i18n.ts`).
- `worker/src/agent.ts`: the conversational turn. The AI only *understands and talks*. Code decides what is asked and what is valid, so the AI can never skip a required field or store a wrong value.
- `worker/src/ai.ts`: the zero-budget model routing. Providers that hit their quota are paused automatically instead of failing every request.

Why no fine-tuning? Training a model costs money and wouldn't fix the real problems, which were memory, flow control and validation. Instead, quality is measured with `npm test` (offline unit tests) and `npm run eval` (live conversations in all three languages). When a real user gets stuck, add their sentence to `scripts/eval-agent.mjs`.

## Use the app from GitHub

```bash
git clone https://github.com/akkalasrestadeepgoud333-code/FormEaseAI.git
cd FormEaseAI
npm install
npm run dev
```

Open `http://localhost:5173`. The app uses the live Cloudflare backend automatically, so you don't need to run a server.

To test backend changes on your own PC before deploying, run the new backend and the website together:

```bash
npm run dev:local        # website http://localhost:5173 + backend http://localhost:8787
```

To develop against your own deployed Worker:

```bash
VITE_API_URL=https://YOUR-WORKER.workers.dev npm run dev
```

## Deploy your own free backend

1. Create a free Cloudflare account and run `npx wrangler login`.
2. Run `npm run db:create`, then put the returned `database_id` into `wrangler.toml`.
3. Run `npm run db:migrate`.
4. Run `npm run deploy`.
5. Optional, for the best Telugu and Hindi: get a free key at <https://aistudio.google.com/apikey> and run `npx wrangler secret put GEMINI_API_KEY`.

Without any key, the Worker uses Cloudflare's free 10,000 neurons a day. Clean answers cost nothing because the rule engine handles them. The AI is only called for messy sentences, questions and emotions.

## GitHub Pages

`.github/workflows/deploy-pages.yml` runs the tests, builds the frontend and publishes it to GitHub Pages. It uses the live Cloudflare API and includes a `404.html` fallback, so links like `/fill/aadhaar-card` work. In repository settings, set Pages → Source to **GitHub Actions**, then push to `main`.

## Android app

```powershell
$env:FORMEASE_SERVER_URL = "https://formeaseai.callora-relay-prototype.workers.dev"
npm install
npm run mobile:sync
```

Then build:

```powershell
$env:ANDROID_HOME = "C:\Users\srest\AppData\Local\Android\Sdk"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd android
.\gradlew.bat --no-daemon :app:assembleDebug
```

On the phone, the PDF is saved to Documents and the share sheet opens, so it can be saved to Files or Drive, or sent on WhatsApp. If Gradle reports unreadable files under `android\app\src\main\assets\public`, that's a OneDrive sync artifact. Rewrite those files and build again.

## Checks

```bash
npm test                 # form engine + voice agent tests (offline, fake AI)
npm run typecheck:worker
npm run lint
npm run build
npm run eval             # live conversations against the deployed Worker
```

## Main API

- `POST /api/forms/converse`: one voice-agent turn. Send `{ form_key, values, message, language, current_field, history, start }`.
- `GET /api/forms/templates`, `POST /api/forms/analyze` (scanned forms), `POST /api/forms/pdf`
- `POST /api/assistant`: general questions. It returns `start_form` when the person asks to fill a form.
- `POST /api/speech/transcribe`: Whisper speech-to-text for Telugu and Hindi.
- `GET /api/health` shows which AI providers are available right now.
- `/api/auth/*`, `/api/features/*`, `/api/recovery/*`

Generated PDFs are drafts. Always verify them and submit through the official office or portal. FormEase AI is not affiliated with any government department.
