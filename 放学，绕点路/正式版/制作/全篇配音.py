"""以每位角色的原创合成试音为参考，生成全篇普通话对白。

用法：python 全篇配音.py Qwen3-TTS-12Hz-1.7B-Base-4bit目录 暂存目录
依赖 Node.js、mlx-audio 0.6.9、NumPy、miniaudio、lameenc 及 FFmpeg（PATH 或 DETOUR_FFMPEG）。
默认续作缺失录音，可在末尾指定相对文件名并用 --take 切换表演版本。
随后运行 python 对白表演.py 暂存目录 发行目录 生成带情绪处理的终版。
"""
import argparse
import hashlib
import json
import os
import shutil
from pathlib import Path
import subprocess

import lameenc
import miniaudio
import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model
from 对白表演 import speaking_text

HERE = Path(__file__).resolve().parent
REF_TEXT = "增欣？你怎么穿着我们学校的衣服？那个人成绩怎么样？帅不帅？"
# The approved C audition contains these two takes separated by a 600 ms beat.
ORIGINALS = {"audio/start-6.mp3": (0, 76032), "audio/mud-2.mp3": (90432, None)}


APPROVED_RETAKES = {
    "正式版/audio/a601929867d6526e61.mp3": 3,
    "正式版/audio/7786db500e3d6fc6e4.mp3": 2,
}


def encode(path, samples, rate):
    x = np.asarray(samples, dtype=np.float32).reshape(-1)
    if not np.isfinite(x).all() or len(x) < rate / 5 or not np.any(np.abs(x) > .02):
        raise ValueError(f"无效语音 {path}")
    active = x[np.abs(x) > .015]
    gain = min(.14 / np.sqrt(np.mean(active ** 2)), .9 / np.max(np.abs(x)), 2.)
    enc = lameenc.Encoder()
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_bit_rate(96)
    enc.set_quality(2)
    path.parent.mkdir(exist_ok=True, parents=True)
    temp = path.with_suffix(".part")
    temp.write_bytes(enc.encode(np.rint(x * gain * 32767).astype("<i2").tobytes()) + enc.flush())
    temp.replace(path)


def spoken(text):
    return (text.replace("曾欣", "增欣").replace("曾同学", "增同学")
            .replace("QQ", "扣扣").replace("『", "").replace("』", ""))


# Reference clip and conversational pace (Chinese syllables per second).
VOICES = {
    "zeng": ("曾欣", "audio/blue-1.mp3", 3.65),
    "yi": ("易黛", "audio/herintro-3.mp3", 5.25),
    "peng": ("彭慧珺", "audio/homeroom-3.mp3", 4.70),
    "kang": ("康慧晗", "audio/homeroom-2.mp3", 4.10),
    "xin": ("徐昕", "audio/homeroom-8.mp3", 4.85),
    "yan": ("徐焱", "audio/homeroom-7.mp3", 3.90),
}


def pace(samples, text, rate, target):
    # Retain the performance's timing; gently steer outliers without shifting pitch.
    letters = sum(char.isalnum() for char in text)
    natural = letters * rate / len(samples)
    factor = float(np.clip((target / max(natural, .1)) ** .65, .89, 1.14))
    if abs(factor - 1) < .025:
        return samples
    exe = os.environ.get("DETOUR_FFMPEG") or shutil.which("ffmpeg")
    if not exe:
        raise RuntimeError("调节女声语速需要 ffmpeg，请设置 DETOUR_FFMPEG。")
    fmt = ["-f", "f32le", "-ar", str(rate), "-ac", "1"]
    result = subprocess.run([exe, "-loglevel", "error", *fmt, "-i", "pipe:0",
                             "-af", f"atempo={factor:.4f}", *fmt, "pipe:1"],
                            input=np.asarray(samples, dtype="<f4").tobytes(),
                            stdout=subprocess.PIPE, check=True)
    return np.frombuffer(result.stdout, dtype="<f4")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("files", nargs="*")
    parser.add_argument("--take", type=int)
    parser.add_argument("--batch", type=int, default=12)
    parser.add_argument("--roles", default="gu,zeng,yi,peng,kang,xin,yan")
    parser.add_argument("--manifest", type=Path, help="补充尚未编译进场景表的剧本对白")
    args = parser.parse_args()
    lines = json.loads(subprocess.check_output(["node", str(HERE / "全篇台词.cjs")]))
    if args.manifest:
        lines.update(json.loads(args.manifest.read_text(encoding="utf-8")))
    selected = args.files or [key for key in lines if not (args.out / key).exists()]
    by_role = {}
    for key in selected:
        who = lines[key]["role"]
        if who in args.roles.split(","):
            by_role.setdefault(who, []).append(key)
    model = None
    for who, keys in by_role.items():
        if who == "gu":
            reference = HERE / "男主试音" / "C.mp3"
            ref_text = REF_TEXT
            originals = ORIGINALS
        else:
            name, key, target = VOICES[who]
            reference = HERE / "女主试音" / (name + ".mp3")
            ref_text = spoken(lines[key]["text"])
            originals = {key: (0, None)}
        samples = np.asarray(miniaudio.decode_file(str(reference), output_format=miniaudio.SampleFormat.FLOAT32,
                                                   nchannels=1, sample_rate=24000).samples)
        for key, (begin, end) in originals.items():
            if key in keys:
                if who == "gu":
                    encode(args.out / key, samples[begin:end], 24000)
                else:
                    dest = args.out / key
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    temp = dest.with_suffix(".part")
                    shutil.copyfile(reference, temp)
                    temp.replace(dest)
        pending = sorted((key for key in keys if key not in originals), key=lambda key: len(lines[key]["text"]))
        if not pending:
            continue
        if model is None:
            model = load_model(str(args.model))
        ref = mx.array(samples)
        batches = [(pending[i:i + args.batch], args.take if args.take is not None else 1)
                   for i in range(0, len(pending), args.batch)]
        if args.take is None:
            batches.extend(([key], take) for key, take in APPROVED_RETAKES.items() if key in pending)
        for i, (batch, take) in enumerate(batches, start=1):
            seed = hashlib.sha256((str(take) + "/".join(batch)).encode()).digest()[:4]
            mx.random.seed(int.from_bytes(seed, "big"))
            texts = [spoken(speaking_text(key, lines[key]["text"])) for key in batch]
            results = model.batch_generate(texts=texts, ref_audio=ref, ref_text=ref_text,
                                           lang_code="Chinese", temperature=.72,
                                           max_tokens=max(80, max(map(len, texts)) * 8))
            rendered = set()
            for result in results:
                key = batch[result.sequence_idx]
                wave = np.array(result.audio)
                if who != "gu":
                    wave = pace(wave, texts[result.sequence_idx], result.sample_rate, target)
                encode(args.out / key, wave, result.sample_rate)
                rendered.add(key)
            if rendered != set(batch):
                raise ValueError(f"缺少生成文件 {set(batch) - rendered}")
            print(f"{who} 批次 {i}/{len(batches)}", flush=True)


if __name__ == "__main__":
    main()
