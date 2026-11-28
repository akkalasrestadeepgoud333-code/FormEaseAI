import argparse
import json
import os
from pathlib import Path

from datasets import Audio, load_dataset, load_dataset_builder

os.environ.setdefault('HF_HUB_DISABLE_SYMLINKS_WARNING', '1')


def clean_value(value):
    if isinstance(value, bytes):
        return f"<bytes:{len(value)}>"
    if isinstance(value, dict):
        return {key: clean_value(item) for key, item in value.items()}
    if isinstance(value, list):
        return [clean_value(item) for item in value]
    return value


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--lang', choices=['telugu', 'hindi'], default='telugu')
    parser.add_argument('--split', default='valid')
    parser.add_argument('--limit', type=int, default=20)
    parser.add_argument('--out-dir', default=None)
    args = parser.parse_args()

    out_dir = Path(args.out_dir) if args.out_dir else Path('datasets/stt') / f'indicvoices_{args.lang}_{args.split}_sample'
    audio_dir = out_dir / 'audio'
    audio_dir.mkdir(parents=True, exist_ok=True)

    builder = load_dataset_builder('ai4bharat/IndicVoices', args.lang)
    features = builder.info.features
    features['audio_filepath'] = Audio(decode=False)
    dataset = load_dataset(
        'ai4bharat/IndicVoices',
        args.lang,
        split=args.split,
        streaming=True,
        features=features,
    )


    metadata_path = out_dir / 'metadata.jsonl'
    saved = 0
    with metadata_path.open('w', encoding='utf-8') as metadata_file:
        for index, row in enumerate(dataset):
            if index >= args.limit:
                break

            audio = row.get('audio_filepath') or {}
            audio_bytes = audio.get('bytes')
            audio_path = audio.get('path') or f'{index}.wav'
            extension = Path(audio_path).suffix or '.wav'
            clip_path = audio_dir / f'{index:04d}{extension}'

            if audio_bytes:
                clip_path.write_bytes(audio_bytes)
            elif audio_path and Path(audio_path).exists():
                clip_path.write_bytes(Path(audio_path).read_bytes())

            record = clean_value({key: value for key, value in row.items() if key != 'audio_filepath'})
            record['audio'] = {
                'file': str(clip_path.relative_to(out_dir)).replace('\\', '/'),
                'sampling_rate': audio.get('sampling_rate'),
                'source_path': clean_value(audio.get('path')),
            }
            metadata_file.write(json.dumps(record, ensure_ascii=False) + '\n')
            saved += 1

    print(f'Saved {saved} samples to {out_dir}')


if __name__ == '__main__':
    main()
