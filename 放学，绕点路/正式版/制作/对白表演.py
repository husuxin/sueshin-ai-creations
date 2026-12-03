"""角色表情来自 club.js 的 CAST_NOTES。重点对白可指定情绪和一个原句中的停顿位置。"""
from pathlib import Path
import re
import shutil

# a–f correspond to six different expressions for *each* character.
EXPRESSIONS = {
    "gu":   ("natural", "tease", "flustered", "focused", "hesitate", "delighted"),
    "zeng": ("natural", "warm", "focused", "hurt", "steady", "delighted"),
    "yi":   ("upbeat", "hesitate", "focused", "frustrated", "surprised", "delighted"),
    "peng": ("warm", "flustered", "focused", "hurt", "surprised", "delighted"),
    "kang": ("natural", "relieved", "focused", "hesitate", "hurt", "delighted"),
    "xin":  ("natural", "upbeat", "focused", "steady", "surprised", "delighted"),
    "yan":  ("tease", "hesitate", "surprised", "deadpan", "steady", "delighted"),
}
# Performance, followed by the words immediately after an intended beat.
DIRECTIONS = {
    "audio/start-1.mp3": ("tease", "你迟到谁管"),
    "audio/start-3.mp3": ("warm", "上次"),
    "audio/start-4.mp3": ("tease", "对我的期末考试"),
    "audio/start-7.mp3": ("deadpan", "转学手续也是"),
    "audio/blue-5.mp3": ("tender", "我陪你"),
    "audio/peng_game-23.mp3": ("flustered", "别笑了"),
    "audio/herintro-2.mp3": ("tease", "我们公会"),
    "audio/homeroom-12.mp3": ("surprised", "嫂"),
    "audio/extra_zeng-12.mp3": ("surprised", "原来我也在"),
    "audio/extra_yi-8.mp3": ("frustrated", "姓易的"),
    "audio/yan_coin-1.mp3": ("deadpan", "你平时那样"),
    "audio/extra_xin_breakfast-4.mp3": ("steady", "早饭是"),
    "audio/pocket-gu-real.mp3": ("tender", "结果问出口"),
    "正式版/audio/cb39fb3940f13ceed2.mp3": ("deadpan", "还传你"),
    "正式版/audio/99e14037a91476908a.mp3": ("remorse", "让你一个人"),
    "正式版/audio/680fd0d9a1e228019d.mp3": ("tender", "我也想要"),
    "正式版/audio/1eafac6ae85cf829bd.mp3": ("hesitate", "可是我怕"),
    "正式版/audio/6182b3eadf18cbde1c.mp3": ("tender", "现在想想"),
    "正式版/audio/0843e0f52466e8f28a.mp3": ("tender", "是我怕"),
    "正式版/audio/971e666755b4b14eb6.mp3": ("steady", "你坐我后面之前"),
    "正式版/audio/7b9a09e0c0d4195281.mp3": ("hesitate", "尤其跟你在一起"),
    "正式版/audio/365c79cb4ec278f124.mp3": ("tender", "下星期"),
    "正式版/audio/e2f70597a557f1d824.mp3": ("tender", "你许不许"),
    "正式版/audio/6e5c01b3671f860fbe.mp3": ("tease", "右边会比左边"),
}
# Duration, pitch-range multiplier, end-of-line gain, extra beat in milliseconds.
DELIVERY = {
    "natural": (1, 1, 1, 0), "tease": (.99, 1.07, .98, 70),
    "deadpan": (1.01, .97, .92, 115), "warm": (1.02, 1.03, .90, 30),
    "upbeat": (.98, 1.05, 1.02, 0), "delighted": (.97, 1.08, 1.03, 0),
    "hesitate": (1.04, .99, .87, 105), "surprised": (.98, 1.07, .97, 65),
    "focused": (1, .98, 1, 0), "steady": (1.015, .97, .97, 45),
    "frustrated": (.98, 1.04, 1.03, 40), "hurt": (1.045, .96, .84, 85),
    "flustered": (.965, 1.09, .91, 60), "relieved": (1.025, 1.01, .88, 45),
    "tender": (1.045, .98, .83, 90), "remorse": (1.05, .95, .86, 105),
}
PINNED = {"audio/start-6.mp3", "audio/mud-2.mp3", "audio/blue-1.mp3", "audio/herintro-3.mp3",
          "audio/homeroom-3.mp3", "audio/homeroom-2.mp3", "audio/homeroom-8.mp3", "audio/homeroom-7.mp3"}


def direction(key, row):
    if key in DIRECTIONS:
        return DIRECTIONS[key]
    text = row["text"]
    if re.search("我喜欢你|我想你|我很想你|舍不得|只告诉你一个人", text):
        return "tender", ""
    if "pocket-" in key and ("-inner." in key or "-real." in key):
        return "tender", ""
    face = row.get("face") or "a"
    return EXPRESSIONS[row["role"]]["abcdef".index(face)], ""


def speaking_text(key, text):
    # Only adjust punctuation for selected performances; subtitles and words are preserved.
    beat = DIRECTIONS.get(key, ("", ""))[1]
    if not beat or beat not in text:
        return text
    index = text.index(beat)
    return text[:index].rstrip("。，、？！；") + "……" + text[index:]


def finish_take(source, target, key, row):
    import lameenc
    import miniaudio
    import numpy as np
    import parselmouth
    from parselmouth.praat import call

    target.parent.mkdir(parents=True, exist_ok=True)
    temp = target.with_suffix(".part")
    mood, anchor = direction(key, row)
    if key in PINNED or mood == "natural":
        shutil.copyfile(source, temp)
        temp.replace(target)
        return
    rate = 24000
    x = np.asarray(miniaudio.decode_file(str(source), output_format=miniaudio.SampleFormat.FLOAT32,
                                         nchannels=1, sample_rate=rate).samples)
    duration, pitch_range, tail_gain, beat = DELIVERY[mood]
    # Formant ratio 1 and target median 0 preserve the reference voice and its median pitch.
    sound = call(parselmouth.Sound(x, rate), "Change gender", 65., 560., 1., 0., pitch_range, duration)
    signal = sound.values[0].copy()
    t = np.linspace(0., 1., len(signal))
    signal *= np.interp(t, [0., .64, .92, 1.], [1., 1., tail_gain, tail_gain])
    text = row["text"]
    mark = text.find(anchor) if anchor else next((m.end() for m in re.finditer("[。！？；，]", text)
                                                 if .15 < m.end()/len(text) < .79), -1)
    # Add time only inside an existing quiet gap near the written clause boundary.
    if beat and 0 < mark < len(text) and len(signal) > rate:
        frame = 240
        frames = signal[:len(signal)//frame*frame].reshape(-1, frame)
        rms = np.sqrt(np.mean(frames*frames, axis=1))
        expected = int(mark/len(text)*len(frames))
        radius = min(30, max(12, len(frames)//14))
        lo, hi = max(2, expected-radius), min(len(frames)-2, expected+radius)
        quiet = np.flatnonzero((rms[lo:hi] < .006) & (rms[lo-1:hi-1] < .006))
        if quiet.size:
            index = int(lo + quiet[np.argmin(np.abs(lo + quiet - expected))]) * frame
            n = int(beat * rate / 1000)
            signal = np.r_[signal[:index], np.linspace(signal[index-1], 0., 48), np.zeros(n-96),
                           np.linspace(0., signal[index], 48), signal[index:]]
    peak = np.max(np.abs(signal))
    if not np.isfinite(peak) or peak < .015:
        raise ValueError(key)
    signal *= min(1., .94/peak)
    enc = lameenc.Encoder()
    enc.set_channels(1)
    enc.set_in_sample_rate(rate)
    enc.set_bit_rate(96)
    enc.set_quality(2)
    temp.write_bytes(enc.encode(np.rint(signal*32767).astype("<i2").tobytes()) + enc.flush())
    temp.replace(target)


if __name__ == "__main__":
    import argparse
    import json
    import subprocess

    parser = argparse.ArgumentParser(description="将原录音按剧本表情和重点台词的表演指示制成发行音轨。")
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    parser.add_argument("files", nargs="*")
    parser.add_argument("--manifest", type=Path)
    args = parser.parse_args()
    if args.source.resolve() == args.target.resolve():
        parser.error("原录音和完成音轨使用两个目录，以便重复制作。")
    lines = json.loads(subprocess.check_output(["node", str(Path(__file__).with_name("全篇台词.cjs"))]))
    if args.manifest:
        lines.update(json.loads(args.manifest.read_text()))
    for key in args.files or lines:
        finish_take(args.source / key, args.target / key, key, lines[key])
