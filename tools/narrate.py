"""Generate a chapter with the Ngọc Huyền voice. Run from repository root."""
from pathlib import Path
import subprocess
import sys

import numpy as np
from korvatts import TTS
from korvatts.text_processor import chunk_text

numbers = 'một hai ba bốn năm sáu bảy tám chín mười'.split()
numbers += ['mười ' + w for w in 'một hai ba bốn lăm sáu bảy tám chín'.split()] + ['hai mươi']
numbers += ['hai mươi ' + w for w in 'mốt hai ba bốn lăm sáu bảy tám chín'.split()] + ['ba mươi']
numbers += ['ba mươi ' + w for w in 'mốt hai ba bốn lăm sáu bảy tám chín'.split()] + ['bốn mươi']
numbers += ['bốn mươi ' + w for w in 'mốt hai ba bốn lăm sáu bảy tám chín'.split()] + ['năm mươi']
numbers += ['năm mươi ' + w for w in 'mốt hai ba bốn lăm sáu bảy tám chín'.split()] + ['sáu mươi']
numbers += ['sáu mươi ' + w for w in 'mốt hai ba bốn lăm sáu bảy tám chín'.split()] + ['bảy mươi']
titles = Path('titles.txt').read_text(encoding='utf8').splitlines()


def narrate(model, n):
    key = f'{n:02}'
    title = titles[n-1]
    text = Path(f'chapters/{key}.txt').read_text(encoding='utf8')
    text = text.translate(str.maketrans({'“':'', '”':'', '…':'...', '—':', '}))
    chunks = [f'Chương {numbers[n-1]}. {title.rstrip("?!")}.']
    chunks.extend(chunk_text(' '.join(text.splitlines()), max_len=210))
    dest = Path(f'tracks/{key}.mp3')
    dest.parent.mkdir(exist_ok=True)
    temp = dest.with_suffix('.part.mp3')
    rate = model.sample_rate
    cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
           '-ac', '1', '-i', 'pipe:0', '-ar', '24000', '-b:a', '64k',
           '-metadata', f'title=Chương {n} - {title}', '-metadata', f'track={n}',
           '-metadata', 'album=Thê tử của ta là đại lão Đại Thừa kỳ',
           '-metadata', 'artist=Hàm Ngư Lão Bạch', str(temp)]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
        for i, sentence in enumerate(chunks):
            wav, seconds = model.synthesize(sentence, voice='ngoc_huyen', lang='vi',
                                            total_steps=8, speed=1.05, seed=1000*n+i)
            if not np.isfinite(wav).all() or np.abs(wav).max() < .01 or seconds < .1*len(sentence.split()):
                raise ValueError(f'Invalid audio for paragraph {i}')
            print(f'{i+1}/{len(chunks)}, {seconds:.2f}s', flush=True)
            encoder.stdin.write(wav.astype('<f4').tobytes())
            encoder.stdin.write(bytes(4*int(rate*(.55 if i == 0 else .19))))
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('MP3 encoding failed')
    temp.replace(dest)


if __name__ == '__main__':
    tts = TTS(num_threads=4)
    for arg in sys.argv[1:]:
        narrate(tts, int(arg))
