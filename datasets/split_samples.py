import argparse
import json
import random
import shutil
from pathlib import Path


def read_rows(path):
    with path.open(encoding='utf-8') as handle:
        return [json.loads(line) for line in handle if line.strip()]


def write_split(rows, source_dir, split_name):
    split_dir = source_dir / split_name
    if split_dir.exists():
        shutil.rmtree(split_dir)
    audio_dir = split_dir / 'audio'
    audio_dir.mkdir(parents=True, exist_ok=True)

    with (split_dir / 'metadata.jsonl').open('w', encoding='utf-8') as handle:
        for row in rows:
            relative = row['audio']['file']
            source_audio = source_dir / relative
            target_audio = audio_dir / Path(relative).name
            shutil.copy2(source_audio, target_audio)
            row['audio']['file'] = f'audio/{target_audio.name}'
            handle.write(json.dumps(row, ensure_ascii=False) + '\n')

    return len(rows)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--lang', choices=['telugu', 'hindi', 'both'], default='both')
    parser.add_argument('--test-ratio', type=float, default=0.2)
    parser.add_argument('--sample-dir', default=None)
    args = parser.parse_args()

    languages = ['telugu', 'hindi'] if args.lang == 'both' else [args.lang]
    for lang in languages:
        source_dir = Path(args.sample_dir) if args.sample_dir else Path('datasets/stt') / f'indicvoices_{lang}_valid_sample'
        rows = read_rows(source_dir / 'metadata.jsonl')
        grouped = {}
        for index, row in enumerate(rows):
            key = row.get('speaker_id') or f'row_{index}'
            grouped.setdefault(key, []).append(row)

        keys = list(grouped)
        random.Random(42).shuffle(keys)
        target_test = max(1, round(len(rows) * args.test_ratio))
        test_keys = []
        test_rows = []
        for key in keys:
            if len(test_rows) >= target_test:
                break
            test_keys.append(key)
            test_rows.extend(grouped[key])

        test_key_set = set(test_keys)
        train_rows = [row for key, group in grouped.items() if key not in test_key_set for row in group]
        train_count = write_split(train_rows, source_dir, 'train')
        test_count = write_split(test_rows, source_dir, 'test')
        print(f'{lang}: train={train_count} test={test_count} test_speakers={len(test_keys)}')


if __name__ == '__main__':
    main()
