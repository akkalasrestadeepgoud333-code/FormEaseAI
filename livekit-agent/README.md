# FormEase voice agent (LiveKit)

The "Talk live" voice of FormEase AI. It runs free on LiveKit Cloud's **Build** plan
(no card; when the free monthly minutes/credits are used up it simply stops — it never charges).

```
person ──voice──▶ LiveKit  (noise handling, semantic turn detection, interruptions)
                    │ speech-to-text: Deepgram Nova-3 (English/Hindi), Cartesia Ink Whisper (Telugu)
                    ▼
            FormEase form engine (FormEase server /api/forms/converse) — decides every reply
                    │ text-to-speech
person ◀──voice─────┘
```

No chat LLM is used: replies come from the FormEase form engine, so every answer is checked
(Aadhaar checksum, name spelling check, place names, number edits, "go back") and the free
credits last longer.

## Deploy (Windows: just run `setup-livekit.bat`)

```
lk cloud auth          # once: links your LiveKit Cloud project
lk agent create        # first time (from this folder)
lk agent deploy        # later updates
```

Then give the FormEase server the project's keys (so the website can open rooms):

```
npx wrangler secret put LIVEKIT_URL         # wss://<your-project>.livekit.cloud
npx wrangler secret put LIVEKIT_API_KEY
npx wrangler secret put LIVEKIT_API_SECRET
```

## Optional settings (agent environment variables)

| Variable | Default |
|---|---|
| `FORMEASE_API_URL` | `https://formeaseai.callora-relay-prototype.workers.dev` |
| `FORMEASE_STT_MODEL_EN` / `_HI` / `_TE` | `deepgram/nova-3` / `deepgram/nova-3` / `cartesia/ink-whisper` |
| `FORMEASE_TTS_MODEL` | `google/gemini-3.8-flash-lite-tts` |
| `FORMEASE_TTS_VOICE` (or `_EN` / `_HI` / `_TE`) | `Kore` |

## Test

```
npm install
npm test
```
