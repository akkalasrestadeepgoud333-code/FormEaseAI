import argparse
import json
import re
import sys
from pathlib import Path

from faster_whisper import WhisperModel
from jiwer import wer

sys.stdout.reconfigure(encoding='utf-8')


LANGUAGE_CODES = {'telugu': 'te', 'hindi': 'hi'}


def normalize_text(text):
    text = re.sub(r'\[[^\]]*\]', ' ', text or '')
    text = re.sub(r'\s+', ' ', text).strip()
    return text


def read_rows(path):
    with path.open(encoding='utf-8') as handle:
        return [json.loads(line) for line in handle if line.strip()]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', default='base')
    parser.add_argument('--lang', choices=['telugu', 'hindi', 'both'], default='both')
    parser.add_argument('--sample-dir', default=None)
    parser.add_argument('--output-tag', default=None)
    args = parser.parse_args()

    model = WhisperModel(args.model, device='cpu', compute_type='int8')
    languages = ['telugu', 'hindi'] if args.lang == 'both' else [args.lang]

    for lang in languages:
        sample_dir = Path(args.sample_dir) if args.sample_dir else Path('datasets/stt') / f'indicvoices_{lang}_valid_sample'
        source_dir = sample_dir / 'test'
        rows = read_rows(source_dir / 'metadata.jsonl')
        references = []
        predictions = []
        output_rows = []

        for row in rows:
            audio_path = source_dir / row['audio']['file']
            segments, _ = model.transcribe(
                str(audio_path),
                language=LANGUAGE_CODES[lang],
                beam_size=1,
                vad_filter=False,
            )
            prediction = normalize_text(' '.join(segment.text for segment in segments))
            reference = normalize_text(row.get('normalized') or row.get('text'))
            references.append(reference)
            predictions.append(prediction)
            output_rows.append({
                'audio': row['audio']['file'],
                'reference': reference,
                'prediction': prediction,
            })

        score = wer(references, predictions) if references else 0.0
        suffix = f'_{args.output_tag}' if args.output_tag else ''
        out_dir = Path('datasets/eval') / f'baseline_{args.model}_{lang}{suffix}'
        out_dir.mkdir(parents=True, exist_ok=True)
        with (out_dir / 'predictions.jsonl').open('w', encoding='utf-8') as handle:
            for output_row in output_rows:
                handle.write(json.dumps(output_row, ensure_ascii=False) + '\n')

        print(f'{lang}: WER={score:.3f} over {len(references)} clips')
        for output_row in output_rows[:3]:
            print(f"  REF: {output_row['reference']}")
            print(f"  HYP: {output_row['prediction']}")


if __name__ == '__main__':
    main()
