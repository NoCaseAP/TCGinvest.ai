#!/usr/bin/env python3
"""Offline speech for the TCGInvest.ai cloud environment (not part of upstream Reel Remix).

`hyperframes transcribe` and `hyperframes tts` download models from huggingface.co,
which this environment blocks. This does the same two jobs with sherpa-onnx, whose
models are on GitHub. No account or key; nothing leaves the machine.

  pip install sherpa-onnx soundfile numpy
  speech_here.py transcribe <video-or-audio> <out.json>     English; [{text,start,end}]
  speech_here.py tts <script.txt> <out.wav> [voice-number 0-53] [speed]
"""
import json
import os
import subprocess
import sys
import tarfile
import urllib.request
from pathlib import Path

import numpy as np
import sherpa_onnx
import soundfile as sf

BASE = "https://github.com/k2-fsa/sherpa-onnx/releases/download"
CACHE = Path(os.environ.get("SPEECH_MODELS", Path.home() / ".cache" / "reel-remix-speech"))
RATE = 16000
CHUNK_SECONDS = 30


def model(group, name):
    folder = CACHE / name
    if not folder.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print(f"downloading {name} (once per machine)", file=sys.stderr)
        archive = CACHE / f"{name}.tar.bz2"
        urllib.request.urlretrieve(f"{BASE}/{group}/{name}.tar.bz2", archive)
        partial = CACHE / f"{name}.partial"
        with tarfile.open(archive) as tar:
            tar.extractall(partial, filter="data")
        (partial / name).rename(folder)
        partial.rmdir()
        archive.unlink()
    return folder


def read_audio(source):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", source, "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
        check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype=np.float32)


def split_points(audio):
    """Cut long audio at the quietest moment near each chunk's end, so no word is halved."""
    points, start = [0], 0
    while len(audio) - start > CHUNK_SECONDS * RATE:
        end = start + CHUNK_SECONDS * RATE
        low = end - 5 * RATE
        frames = audio[low:end][: 5 * RATE // 1600 * 1600].reshape(-1, 1600)
        start = low + int(np.argmin((frames ** 2).mean(axis=1))) * 1600 + 800
        points.append(start)
    return points + [len(audio)]


def transcribe(source, out):
    m = model("asr-models", "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8")
    recognizer = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=str(m / "encoder.int8.onnx"), decoder=str(m / "decoder.int8.onnx"),
        joiner=str(m / "joiner.int8.onnx"), tokens=str(m / "tokens.txt"),
        num_threads=4, model_type="nemo_transducer")
    audio = read_audio(source)
    points = split_points(audio)
    words = []
    for a, b in zip(points, points[1:]):
        stream = recognizer.create_stream()
        stream.accept_waveform(RATE, audio[a:b])
        recognizer.decode_stream(stream)
        result = stream.result
        first = True
        for token, time, length in zip(result.tokens, result.timestamps, result.durations):
            start = a / RATE + time
            end = min(start + length, len(audio) / RATE)
            if first or token.startswith(" "):
                words.append({"text": token.strip(), "start": start, "end": end})
            else:
                words[-1]["text"] += token
                words[-1]["end"] = end
            first = False
    words = [{"text": w["text"], "start": round(w["start"], 3), "end": round(w["end"], 3)}
             for w in words if w["text"]]
    Path(out).write_text(json.dumps(words, indent=1, ensure_ascii=False))
    print(" ".join(w["text"] for w in words))


def tts(script, out, voice="3", speed="1.0"):
    m = model("tts-models", "kokoro-int8-multi-lang-v1_0")
    engine = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(
            kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(
                model=str(m / "model.int8.onnx"), voices=str(m / "voices.bin"),
                tokens=str(m / "tokens.txt"), data_dir=str(m / "espeak-ng-data"),
                lexicon=str(m / "lexicon-us-en.txt")),
            num_threads=4)))
    audio = engine.generate(Path(script).read_text(), sid=int(voice), speed=float(speed))
    if not len(audio.samples):
        sys.exit("no speech was generated")
    sf.write(out, audio.samples, audio.sample_rate)
    print(f"{out}: {len(audio.samples) / audio.sample_rate:.2f} s, voice {voice} of 0-{engine.num_speakers - 1}")


if __name__ == "__main__":
    commands = {"transcribe": (transcribe, 2, 2), "tts": (tts, 2, 4)}
    command, args = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    if command not in commands or not commands[command][1] <= len(args) <= commands[command][2]:
        sys.exit(__doc__)
    commands[command][0](*args)
