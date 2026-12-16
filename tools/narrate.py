"""Generate chapter audio with the Ngọc Huyền voice. Run from repository root."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
from korvatts import TTS
from korvatts.text_processor import chunk_text

REPO_ROOT = Path(__file__).resolve().parent.parent
DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']


def vietnamese_number(n: int) -> str:
    """Convert chapter number (1..999) into natural spoken Vietnamese."""
    if n <= 0 or n >= 1000:
        raise ValueError(f'Unsupported chapter number: {n}')
    if n <= 10:
        return 'mười' if n == 10 else DIGITS[n]
    if n < 20:
        unit = n % 10
        return 'mười ' + ('lăm' if unit == 5 else DIGITS[unit])
    if n < 100:
        tens, unit = divmod(n, 10)
        head = f'{DIGITS[tens]} mươi'
        if unit == 0:
            return head
        unit_word = {1: 'mốt', 5: 'lăm'}.get(unit, DIGITS[unit])
        return f'{head} {unit_word}'
    hundreds, rem = divmod(n, 100)
    head = f'{DIGITS[hundreds]} trăm'
    if rem == 0:
        return head
    if rem < 10:
        return f'{head} lẻ {DIGITS[rem]}'
    return f'{head} {vietnamese_number(rem)}'


def load_story(story_id: str) -> tuple[dict, Path]:
    """Validate story_id against library.json and return (story, base_dir)."""
    library = json.loads((REPO_ROOT / 'library.json').read_text(encoding='utf8'))
    story = next((item for item in library if item.get('id') == story_id), None)
    if story is None:
        valid = ', '.join(item.get('id', '') for item in library)
        raise ValueError(f'Unknown story id: {story_id!r}. Valid options: {valid}')
    rel_base = story.get('base', '')
    base = (REPO_ROOT / rel_base).resolve() if rel_base else REPO_ROOT
    if base != REPO_ROOT and not base.is_relative_to(REPO_ROOT):
        raise ValueError(f'Invalid story base path outside repository: {rel_base!r}')
    return story, base


def narrate(model, story: dict, base: Path, titles: list[str], n: int) -> None:
    """Synthesize a single chapter MP3 file for the given story."""
    key = f'{n:02}'
    title = titles[n - 1]
    text = (base / 'chapters' / f'{key}.txt').read_text(encoding='utf8')
    text = text.translate(str.maketrans({'“': '', '”': '', '…': '...', '—': ', '}))
    chunks = [f'Chương {vietnamese_number(n)}. {title.rstrip("?!")}.']
    chunks.extend(chunk_text(' '.join(text.splitlines()), max_len=210))
    dest = base / 'tracks' / f'{key}.mp3'
    dest.parent.mkdir(parents=True, exist_ok=True)
    temp = dest.with_suffix('.part.mp3')
    rate = model.sample_rate
    cmd = [
        'ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
        '-ac', '1', '-i', 'pipe:0', '-ar', '24000', '-b:a', '64k',
        '-metadata', f'title=Chương {n} - {title}', '-metadata', f'track={n}',
        '-metadata', f'album={story["title"]}',
        '-metadata', f'artist={story["author"]}', str(temp),
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
        for i, sentence in enumerate(chunks):
            wav, seconds = model.synthesize(
                sentence, voice='ngoc_huyen', lang='vi',
                total_steps=8, speed=1.05, seed=1000 * n + i,
            )
            if not np.isfinite(wav).all() or np.abs(wav).max() < .01 or seconds < .1 * len(sentence.split()):
                raise ValueError(f'Invalid audio for paragraph {i}')
            print(f'{i + 1}/{len(chunks)}, {seconds:.2f}s', flush=True)
            encoder.stdin.write(wav.astype('<f4').tobytes())
            encoder.stdin.write(bytes(4 * int(rate * (.55 if i == 0 else .19))))
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('MP3 encoding failed')
    temp.replace(dest)


def main() -> None:
    parser = argparse.ArgumentParser(description='Generate chapter MP3s for a story in library.json.')
    parser.add_argument('--story', default='the-tu-dai-thua-ky', help='Story ID from library.json')
    parser.add_argument('chapters', nargs='+', type=int, help='1-based chapter numbers to narrate')
    args = parser.parse_args()

    story, base = load_story(args.story)
    titles = (base / 'titles.txt').read_text(encoding='utf8').splitlines()
    tts = TTS(num_threads=4)
    for ch in args.chapters:
        narrate(tts, story, base, titles, ch)


if __name__ == '__main__':
    main()
