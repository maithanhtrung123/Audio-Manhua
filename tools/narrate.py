"""Generate chapter audio (KorvaTTS for Vietnamese, Edge Neural TTS for English). Run from repo root."""
import argparse
import asyncio
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile

REPO_ROOT = Path(__file__).resolve().parent.parent
DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']


def vietnamese_number(n: int) -> str:
    """Convert a non-negative integer below one trillion into natural spoken Vietnamese."""
    if n < 0 or n >= 10 ** 12:
        raise ValueError(f'Unsupported number: {n}')
    if n < 10:
        return DIGITS[n]
    if n < 20:
        unit = n % 10
        return 'mười' + ('' if unit == 0 else ' lăm' if unit == 5 else f' {DIGITS[unit]}')
    if n < 100:
        tens, unit = divmod(n, 10)
        head = f'{DIGITS[tens]} mươi'
        if unit == 0:
            return head
        unit_word = {1: 'mốt', 5: 'lăm'}.get(unit, DIGITS[unit])
        return f'{head} {unit_word}'
    for size, name in ((10 ** 9, 'tỷ'), (10 ** 6, 'triệu'), (1000, 'nghìn'), (100, 'trăm')):
        if n >= size:
            break
    high, rem = divmod(n, size)
    head = f'{vietnamese_number(high)} {name}'
    if rem == 0:
        return head
    if size > 100 and rem < 100:
        head += ' không trăm'
    if rem < 10:
        head += ' lẻ'
    return f'{head} {vietnamese_number(rem)}'


def spell_numbers(text: str) -> str:
    """Spell out digits: the Korva voice works on raw characters and misreads numerals."""
    text = re.sub(r'(?m)^(\s*)(\d+)\.\s+', lambda m: f'{m[1]}Mục {vietnamese_number(int(m[2]))}, ', text)
    text = re.sub(r'(?<=\d)\.(?=\d{3}(?!\d))', '', text)
    text = re.sub(r'(?<=\d)\s*/\s*(?=\d)', ' trên ', text)
    text = re.sub(r'(?<=\d)\s*%', ' phần trăm', text)
    text = re.sub(r'(?<=\d),(?=\d)', ' phẩy ', text)
    text = re.sub(r'(?i)\b(thứ )(1|4)\b', lambda m: m[1] + {'1': 'nhất', '4': 'tư'}[m[2]], text)
    text = re.sub(r'\d+', lambda m: f' {vietnamese_number(int(m[0]))} ', text)
    # The voice slurs 'nghìn không trăm' into 'nghìn một trăm'; 'ngàn' keeps 'không' audible.
    text = text.replace('nghìn không trăm', 'ngàn không trăm')
    text = re.sub(r'[ \t]{2,}', ' ', text)
    return re.sub(r' (?=[.,;:!?”’)\]】》])|(?<=[“‘(\[【《]) ', '', text)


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


def narrate_korva(model, story: dict, base: Path, titles: list[str], n: int) -> None:
    """Synthesize a single Vietnamese chapter MP3 file using KorvaTTS."""
    import numpy as np
    from korvatts.text_processor import chunk_text

    key = f'{n:02}'
    title = titles[n - 1]
    text = (base / 'chapters' / f'{key}.txt').read_text(encoding='utf8')
    text = spell_numbers(text)
    text = text.translate(str.maketrans({'“': '', '”': '', '…': '...', '—': ', '}))
    if story.get('simplePunctuation'):
        # Preserve the reader's text. Let the voice follow commas and full stops only.
        text = text.translate(str.maketrans({
            '【': '', '】': '', '《': '', '》': '', '↑': '',
            ':': ',', ';': ',', '(': ', ', ')': '',
            '%': ' phần trăm', '/': ' trên ',
        }))
        text = ' '.join(line if line.endswith(('.', '?', '!', ',')) else line + '.'
                        for line in map(str.strip, text.splitlines()) if line)
        text = re.sub(r'[.?!]+(?:\s+[.?!]+)*', '.', text)
        text = re.sub(r'\s+,', ',', text)
        text = re.sub(r',+', ',', text)
    chunks = [f'Chương {vietnamese_number(n)}. {title.rstrip("?!")}.']
    chunks.extend(chunk_text(' '.join(text.splitlines()), max_len=260 if story.get('simplePunctuation') else 210))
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
                sentence, voice=story.get('ttsVoice', 'ngoc_huyen'), lang=story.get('lang', 'vi'),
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


def narrate_edge(story: dict, base: Path, titles: list[str], n: int) -> None:
    """Synthesize a single chapter MP3 using Microsoft Edge Neural TTS (e.g. en-SG-LunaNeural)."""
    try:
        import edge_tts
    except ImportError:
        local_tts = REPO_ROOT.parent / 'audio-work' / 'tts'
        if local_tts.is_dir():
            sys.path.insert(0, str(local_tts))
            import edge_tts
        else:
            raise

    key = f'{n:02}'
    title = titles[n - 1]
    lang = story.get('lang', 'en')
    voice = story.get('ttsVoice', 'en-SG-LunaNeural')
    text = (base / 'chapters' / f'{key}.txt').read_text(encoding='utf8').strip()
    heading = f'Chapter {n}. {title.rstrip(".?!")}.' if lang == 'en' else f'Chương {vietnamese_number(n)}. {title.rstrip(".?!")}.'
    spoken_text = heading + '\n\n' + '\n\n'.join(line.strip() for line in text.splitlines() if line.strip())

    dest = base / 'tracks' / f'{key}.mp3'
    dest.parent.mkdir(parents=True, exist_ok=True)
    temp = dest.with_suffix('.part.mp3')

    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as raw_tmp:
        raw_path = Path(raw_tmp.name)

    try:
        async def synth() -> None:
            comm = edge_tts.Communicate(spoken_text, voice=voice, rate='+0%')
            await comm.save(str(raw_path))

        asyncio.run(synth())
        meta_title = f'Chapter {n} - {title}' if lang == 'en' else f'Chương {n} - {title}'
        cmd = [
            'ffmpeg', '-loglevel', 'error', '-y', '-i', str(raw_path),
            '-ac', '1', '-ar', '24000', '-b:a', '64k',
            '-metadata', f'title={meta_title}', '-metadata', f'track={n}',
            '-metadata', f'album={story["title"]}',
            '-metadata', f'artist={story["author"]}', str(temp),
        ]
        subprocess.run(cmd, check=True)
        temp.replace(dest)
        print(f'Synthesized {story["id"]} ch {n:02d} ({voice}) -> {dest.name}', flush=True)
    finally:
        raw_path.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description='Generate chapter MP3s for a story in library.json.')
    parser.add_argument('--story', default='the-tu-dai-thua-ky', help='Story ID from library.json')
    parser.add_argument('--assets-dir', type=Path, help='Local KorvaTTS assets')
    parser.add_argument('chapters', nargs='+', type=int, help='1-based chapter numbers to narrate')
    args = parser.parse_args()

    story, base = load_story(args.story)
    titles = (base / 'titles.txt').read_text(encoding='utf8').splitlines()
    engine = story.get('ttsEngine', 'korva')

    if engine == 'edge':
        for ch in args.chapters:
            narrate_edge(story, base, titles, ch)
    elif engine == 'korva':
        from korvatts import TTS
        tts = TTS(assets_dir=args.assets_dir, num_threads=4)
        for ch in args.chapters:
            narrate_korva(tts, story, base, titles, ch)
    else:
        raise ValueError(f'Unsupported ttsEngine: {engine!r}')


if __name__ == '__main__':
    main()
