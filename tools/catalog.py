"""Check chapter text and decoded audio, then update playlist.json and library.json."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import subprocess

REPO_ROOT = Path(__file__).resolve().parent.parent


def load_story(story_id: str) -> tuple[list[dict], dict, Path]:
    """Validate story_id against library.json and return (library, story, base_dir)."""
    lib_path = REPO_ROOT / 'library.json'
    library = json.loads(lib_path.read_text(encoding='utf8'))
    story = next((item for item in library if item.get('id') == story_id), None)
    if story is None:
        valid = ', '.join(item.get('id', '') for item in library)
        raise ValueError(f'Unknown story id: {story_id!r}. Valid options: {valid}')
    rel_base = story.get('base', '')
    base = (REPO_ROOT / rel_base).resolve() if rel_base else REPO_ROOT
    if base != REPO_ROOT and not base.is_relative_to(REPO_ROOT):
        raise ValueError(f'Invalid story base path outside repository: {rel_base!r}')
    return library, story, base


def check_factory(base: Path):
    """Build a chapter validator bound to the given story directory."""

    def check(item):
        n, title = item
        stem = f'{n:02}'
        text = (base / 'chapters' / f'{stem}.txt').read_text(encoding='utf8')
        if re.search('[一-龥]', text) or text.count('“') != text.count('”'):
            raise ValueError(f'Check translation: {n}')
        mp3_path = base / 'tracks' / f'{stem}.mp3'
        if not mp3_path.exists():
            return dict(title=title, seconds=0, audio=False)
        meta = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_format', '-of', 'json', str(mp3_path)
        ], encoding='utf8'))['format']
        seconds = float(meta['duration'])
        assert int(meta['tags']['track']) == n and meta['tags']['title'].endswith(title), str(mp3_path)
        assert .18 < seconds / len(text.split()) < .6, str(mp3_path)
        proc = subprocess.run(
            ['ffmpeg', '-nostdin', '-v', 'info', '-xerror', '-i', str(mp3_path),
             '-af', 'silencedetect=noise=-48dB:d=4', '-f', 'null', '-'],
            capture_output=True, check=True,
        )
        if b'silence_start' in proc.stderr:
            print('Check pause', n, re.findall(rb'silence_start: ([0-9.]+)', proc.stderr))
        return dict(title=title, seconds=round(seconds, 2))

    return check


def main() -> None:
    parser = argparse.ArgumentParser(description='Validate chapters/audio and update playlist.json.')
    parser.add_argument('--story', default='the-tu-dai-thua-ky', help='Story ID from library.json')
    args = parser.parse_args()

    library, story, base = load_story(args.story)
    titles = (base / 'titles.txt').read_text(encoding='utf8').splitlines()
    with ThreadPoolExecutor(3) as pool:
        chapters = list(pool.map(check_factory(base), enumerate(titles, 1)))

    audio_count = sum(1 for c in chapters if c.get('audio', True) and c['seconds'] > 0)
    total_seconds = sum(c['seconds'] for c in chapters)
    print(args.story, len(chapters), 'chapters,', audio_count, 'audio tracks,', round(total_seconds, 2), 'seconds')

    (base / 'playlist.json').write_text(
        json.dumps(chapters, ensure_ascii=False, indent=2) + '\n',
        encoding='utf8',
    )
    story['audioCount'] = audio_count
    story['chapterCount'] = len(chapters)
    (REPO_ROOT / 'library.json').write_text(
        json.dumps(library, ensure_ascii=False, indent=2) + '\n',
        encoding='utf8',
    )


if __name__ == '__main__':
    main()
