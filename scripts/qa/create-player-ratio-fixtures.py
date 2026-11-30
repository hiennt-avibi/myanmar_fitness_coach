"""Disposable browser fixtures from the owner clip; never changes catalogue media."""
from pathlib import Path
import math
import struct
import subprocess
import sys
import wave

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'output/qa-tools'))
import imageio_ffmpeg

out = ROOT / 'output/playwright/player-intro'
out.mkdir(parents=True, exist_ok=True)
for name, width, height in [('5x4', 800, 640), ('4x5', 640, 800)]:
    subprocess.run([
        imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error',
        '-i', str(ROOT / 'public/media/video/vid-side-steps.mp4'), '-t', '4',
        '-vf', f'scale={width}:{height}:force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=white,setsar=1',
        '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '26',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out / f'video-{name}.mp4'),
    ], check=True)
for name, seconds in [('voice', 1.2), ('count', 0.15)]:
    with wave.open(str(out / f'{name}.wav'), 'wb') as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(16000)
        audio.writeframes(b''.join(struct.pack('<h', int(1000 * math.sin(i * 2 * math.pi * 440 / 16000))) for i in range(int(16000 * seconds))))
