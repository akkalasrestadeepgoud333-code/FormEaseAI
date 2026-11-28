import argparse
import json
import os
import re
import sys
import tempfile
import wave
from pathlib import Path

os.environ.setdefault("CACTUS_TELEMETRY", "0")

import av
import numpy as np
from cactus import Whistle
from jiwer import wer

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

MODEL_FILES = {
    "telugu": Path("datasets/models/shruti_telugu/shruti-telugu.cact"),
    "hindi": Path("datasets/models/shruti_hindi/shruti.cact"),
}
SAMPLE_DIRS = {
    "telugu": Path("datasets/stt/indicvoices_telugu_valid_sample"),
    "hindi": Path("datasets/stt/indicvoices_hindi_valid_sample"),
}


def normalize(text, keep_english=False):
    text = str(text or "")
    text = re.sub(r"<[^>]*>", " ", text)
    if keep_english:
        text = re.sub(r"\[[^\]]*(?:noise|chatter|music)[^\]]*\]", " ", text, flags=re.IGNORECASE)
        text = text.replace("[", " ").replace("]", " ")
    else:
        text = re.sub(r"\[[^\]]*\]", " ", text)
    text = re.sub(r"[.,!?।،:;\"'()]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def to_wav16k(src, dst):
    container = av.open(str(src))
    resampler = av.audio.resampler.AudioResampler(format="s16", layout="mono", rate=16000)
    parts = []
    for frame in container.decode(audio=0):
        for out in resampler.resample(frame):
            parts.append(out.to_ndarray().reshape(-1).astype("<i2").tobytes())
    for out in resampler.resample(None):
        parts.append(out.to_ndarray().reshape(-1).astype("<i2").tobytes())
    container.close()
    with wave.open(str(dst), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(16000)
        wav.writeframes(b"".join(parts))


def load_rows(lang, sample_dir):
    metadata = sample_dir / "test" / "metadata.jsonl"
    rows = []
    with metadata.open("r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                rows.append(json.loads(line))
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--lang", choices=["telugu", "hindi", "both"], default="both")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--sample-dir", default=None)
    parser.add_argument("--output-tag", default=None)
    args = parser.parse_args()

    langs = ["telugu", "hindi"] if args.lang == "both" else [args.lang]

    for lang in langs:
        sample_dir = Path(args.sample_dir) if args.sample_dir else SAMPLE_DIRS[lang]
        model = Whistle(str(MODEL_FILES[lang]))
        rows = load_rows(lang, sample_dir)
        if args.limit:
            rows = rows[: args.limit]

        suffix = f"_{args.output_tag}" if args.output_tag else ""
        out_dir = Path("datasets/eval") / f"shruti_{lang}{suffix}"
        out_dir.mkdir(parents=True, exist_ok=True)
        out_file = out_dir / "predictions.jsonl"

        refs = []
        hyps = []
        records = []

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp = Path(tmp_dir)
            for i, row in enumerate(rows):
                audio = row.get("audio")
                audio_name = audio.get("file") if isinstance(audio, dict) else audio
                audio_path = sample_dir / "test" / audio_name
                wav_path = tmp / f"{i:04d}.wav"
                to_wav16k(audio_path, wav_path)
                result = model.transcribe(str(wav_path))
                hyp = result.get("text", "") if isinstance(result, dict) else str(result)
                ref = row.get("unsanitized_normalized") or row.get("normalized") or row.get("text") or ""
                ref_norm = normalize(ref, keep_english=True)
                hyp_norm = normalize(hyp, keep_english=True)
                refs.append(ref_norm)
                hyps.append(hyp_norm)
                records.append(
                    {
                        "audio": str(audio_path),
                        "ref": ref,
                        "ref_norm": ref_norm,
                        "hyp": hyp,
                        "hyp_norm": hyp_norm,
                    }
                )

        score = wer(refs, hyps) if refs else 0.0
        with out_file.open("w", encoding="utf-8") as f:
            for rec in records:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")

        print(f"{lang}: WER={score:.3f} over {len(refs)} clips")
        for rec in records[:3]:
            print(f"  REF: {rec['ref_norm']}")
            print(f"  HYP: {rec['hyp_norm']}")


if __name__ == "__main__":
    main()
