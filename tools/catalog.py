"""Check decoded audio and generate the public playlist from final tracks."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import re
import subprocess

titles = Path('titles.txt').read_text(encoding='utf8').splitlines()


def check(item):
    n, title = item
    stem = f'{n:02}'
    text = Path(f'chapters/{stem}.txt').read_text(encoding='utf8')
    if re.search('[一-龥]', text) or text.count('“') != text.count('”'):
        raise ValueError(f'Check translation: {n}')
    path = f'tracks/{stem}.mp3'
    meta = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_format', '-of', 'json', path
    ], encoding='utf8'))['format']
    seconds = float(meta['duration'])
    assert int(meta['tags']['track']) == n and meta['tags']['title'].endswith(title), path
    assert .18 < seconds/len(text.split()) < .5, path
    proc = subprocess.run(['ffmpeg', '-nostdin', '-v', 'info', '-xerror', '-i', path,
                           '-af', 'silencedetect=noise=-48dB:d=4', '-f', 'null', '-'],
                          capture_output=True, check=True)
    if b'silence_start' in proc.stderr:
        print('Check pause', n, re.findall(rb'silence_start: ([0-9.]+)', proc.stderr))
    return dict(title=title, seconds=round(seconds, 2))


with ThreadPoolExecutor(3) as pool:
    chapters = list(pool.map(check, enumerate(titles, 1)))
print(len(chapters), 'tracks', sum(c['seconds'] for c in chapters), 'seconds')
Path('playlist.json').write_text(json.dumps(chapters, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
