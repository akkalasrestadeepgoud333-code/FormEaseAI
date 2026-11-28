# FormEase AI dataset workspace

## Folder layout

- `stt/` — speech-to-text audio + transcripts
- `tts/` — text-to-speech audio + transcripts
- `rag/` — verified application content for retrieval
- `eval/` — your own test utterances and question sets

## Download sources

### STT

- AI4Bharat IndicVoices: https://huggingface.co/datasets/ai4bharat/IndicVoices
- Mozilla Common Voice: https://commonvoice.mozilla.org/en/datasets
- LibriSpeech English: https://www.openslr.org/12/

```python
from datasets import load_dataset

ds = load_dataset("ai4bharat/IndicVoices", "telugu", split="train", streaming=True)
```

Use `"hindi"` for Hindi. A Hugging Face token is required.

## Zero-budget data policy

- No paid API, paid hosting, or paid model is used.
- STT runs locally with Shruti/Cactus; assistant generation runs locally with Ollama `llama3.2:3b`.
- The 50-sample per-language set was only a smoke test. The current evaluation corpus uses 200 streamed clips per language with speaker-held-out splits.
- Fine-tuning is not run on small samples; pretrained models are benchmarked first to avoid degrading them.
- Larger free datasets can be streamed from Hugging Face without downloading the full multi-gigabyte archives.

### TTS

- IIT Madras Indic TTS Database: https://www.iitm.ac.in/donlab/indictts/database
- Hindi mirror: https://huggingface.co/datasets/SPRINGLab/IndicTTS_Hindi
- Telugu mirror: https://huggingface.co/datasets/SPRINGLab/IndicTTS_Telugu
- IndicVoices-R: https://github.com/ai4bharat/indicvoices-r

### RAG

Official sources only:

- Parivahan: https://parivahan.gov.in/
- Passport Seva: https://www.passportindia.gov.in/
- UIDAI: https://uidai.gov.in/
- GST portal: https://www.gst.gov.in/

Store each fact with `source_url` and `last_checked`.

## Checklist

- [ ] Common Voice Hindi downloaded
- [ ] Common Voice Telugu downloaded
- [ ] Common Voice English downloaded, or LibriSpeech `train-clean-100`
- [ ] IndicVoices Hindi + Telugu configured
- [ ] Indic TTS or IndicVoices-R configured
- [ ] Official-source RAG corpus created
- [x] 50-sample smoke test per language recorded
- [x] 200-sample evaluation corpus per language recorded
- [x] Speaker-held-out train/test split created

## Evaluation commands

```bash
python datasets/sample_indicvoices.py --lang telugu --split valid --limit 200 --out-dir datasets/stt/indicvoices_telugu_valid_200
python datasets/sample_indicvoices.py --lang hindi --split valid --limit 200 --out-dir datasets/stt/indicvoices_hindi_valid_200
python datasets/split_samples.py --lang telugu --sample-dir datasets/stt/indicvoices_telugu_valid_200
python datasets/split_samples.py --lang hindi --sample-dir datasets/stt/indicvoices_hindi_valid_200
python datasets/eval_stt_baseline.py --model small --lang telugu --sample-dir datasets/stt/indicvoices_telugu_valid_200 --output-tag 200
python datasets/eval_stt_baseline.py --model small --lang hindi --sample-dir datasets/stt/indicvoices_hindi_valid_200 --output-tag 200
python datasets/eval_stt_shruti.py --lang telugu --sample-dir datasets/stt/indicvoices_telugu_valid_200 --output-tag 200
python datasets/eval_stt_shruti.py --lang hindi --sample-dir datasets/stt/indicvoices_hindi_valid_200 --output-tag 200
```

Larger speaker-held-out results:

| Model | Telugu WER | Hindi WER |
| --- | --- | --- |
| Whisper small | 1.109 over 56 clips | 0.658 over 69 clips |
| Shruti/Cactus | 0.511 over 56 clips | 0.229 over 69 clips |

Shruti models are stored in `datasets/models/shruti_telugu/` and `datasets/models/shruti_hindi/`.

### Voice-agent data sufficiency

- Hindi WER `0.229` on 69 held-out clips is usable for command-style field capture when every mapped value is read back and confirmed.
- Telugu WER `0.511` on 56 held-out clips is not sufficient for unattended dictation of arbitrary names and addresses; the agent therefore uses natural prompts with examples, typed fallback, validation, read-back and explicit confirmation.
- Before relaxing confirmation for Telugu, collect at least 200-500 additional speaker-diverse clips covering dates, full names, addresses and phone numbers, then rerun `datasets/eval_stt_shruti.py`.
- The full IndicVoices archives are large (`22.73G` Telugu, `13.33G` Hindi), so current evaluation uses sampled speaker-held-out subsets.

## Backend

```bash
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

The frontend uses `VITE_API_URL` or `http://localhost:8000`.

Assistant answers use Ollama with the `llama3.2:3b` model and the official-source corpus in `datasets/rag/official_sources.jsonl`.

```bash
ollama pull llama3.2:3b
python datasets/rag/build_official_corpus.py
```

Set `OLLAMA_MODEL` to use a different local model.

## Licence reminders

- Common Voice is CC0. Do not attempt to identify speakers or re-host the dataset.
- IndicVoices is CC BY 4.0.
- Indic TTS is CC BY 4.0 but has original project terms.
- Do not store personal voice data without explicit consent.
