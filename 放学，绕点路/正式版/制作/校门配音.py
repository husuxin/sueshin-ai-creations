"""旧版校门与教室配音的制作记录。当前发布版七位角色均使用同目录的全篇配音.py。

用法：python 校门配音.py CustomVoice目录 VoiceDesign目录 输出目录 [台词编号 ...]
制作使用 mlx-audio 0.6.9、NumPy、lameenc、Node.js，以及 mlx-community 发布的
Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit 和 Qwen3-TTS-12Hz-1.7B-VoiceDesign-4bit。
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import lameenc
import mlx.core as mx
import numpy as np
from mlx_audio.tts.utils import load_model

BASE = Path(__file__).resolve().parents[2]
CAST = {
    "peng": (None, "年轻女生，普通话，明亮偏圆润的中音，有点鼻音，笑起来会把两个字连在一起。跟朋友说话，很放松。"),
    "kang": (None, "年轻女生，普通话，偏低的清冷直声，咬字清楚，音量不高，短句收得利落。很聪明但没有老师腔。"),
    "yan": (None, "年轻女生，普通话，略沙的中低女声，气息松弛。开玩笑时声音很平，到最后几个字才带笑。"),
    "xin": (None, "年轻女生，普通话，清透扎实的中高音，声音向前，说话很直接，字头干脆，不撒娇。"),
    "yi": (None, "运动型年轻女生，普通话，声音有颗粒感，明快偏中低音，爽朗自然，一口气说得快，短句像和队友接话。"),
    "gu": ("Dylan", "年轻男生，普通话，声线清亮，自然随口。"),
    "zeng": ("Serena", "年轻女生，普通话，声音温和清晰，说话有自己的主意。"),
}
DIRECTION = {
    "start-1": "低头对一只爬得很慢的蜗牛说悄悄话。认真催它走，想到蜗牛迟到没人管，自己觉得好笑。最后是真问它。",
    "start-3": "在一个老朋友身边蹲下，看到他还在干当年的傻事。就像昨天还见过似的，轻轻说出那个小细节。",
    "start-4": "接得顺口，带一点笑，拿自己的考试开玩笑。这时还没抬头看清她。",
    "start-6": "抬头突然认出好久没见的朋友。先轻声叫她名字确认一下，再脱口问后半句，带惊喜。",
    "start-7": "脸不红地逗一个认真问你怎么转学来的朋友。第一句一本正经，书包也是接得快，到转学手续也是才露出一点笑意，收住。",
    "mud-0": "发现自己胸前沾了泥，有点窘，假装很正式地自我介绍来解围。最后三个字低下来，自嘲。",
    "mud-1": "听懂了他的装模作样，也假装今天才认识。很轻地接住玩笑，边说边给他递纸巾。",
    "mud-2": "立刻接茬，先随口问成绩。真正想听的是帅不帅，小声追问一句。",
    "mud-3": "眼睛看着泥印，故意绕开他问帅不帅的问题。语气笃定，最后一点笑意。",
    "blue-0": "手指摸到了熟悉的伞柄，有点得意地认领以前修过的东西。第二句给她看收尾，声音靠近。",
    "blue-1": "老朋友猜错了，忍笑纠正他，说到最后才交代其实是自己特地留的。",
    "blue-2": "就两个人在伞下，真心好奇。轻轻问一个短问题，别拖长。",
    "blue-3": "慢一点，手把手指给他看哪边的伞骨会夹手。最后那句是心疼里夹一点揶揄，轻轻落下。",
    "homeroom-1": "一边掰开饼干一边招呼没吃早饭的新同学。饿吗是真关心，自我介绍反而是顺带。",
    "homeroom-2": "前座刚有人自称苏信的前桌。立刻轻声纠正她的时间，然后指给新同学看自己名字最后一个字。",
    "homeroom-3": "被死党拆台，接梗很快。说到左前桌，自己都觉得这亲戚关系绕得离谱。",
    "homeroom-5": "在人堆里第一次正式开口。把昨晚的糗事一口气讲完，然后故作正经地补今天我长这样。",
    "homeroom-6": "一看到邻居就想起她昨晚穿的滑稽拖鞋，笑着说给她听。是两个人才懂的趣事。",
    "homeroom-7": "两只拖鞋被说成鹅头，认真替它们争辩，顺手约新朋友来家里玩。",
    "homeroom-8": "先对新同学认真介绍名字。眼睛看到老朋友就马上转过去，熟练地开口借作业，不见外。",
    "homeroom-9": "对着认识很多年的老同学，回想她每次借作业的样子，有一点无奈地笑。",
    "homeroom-10": "心里清楚他又在损自己，顺口回一句。理直气壮，到要早练才露一点笑。",
    "homeroom-12": "刚放下排球，看到认识很久但第一次见面的朋友，很开心。最后脱口喊嫂，突然被饼干堵住，停在嫂字。",
    "hername-0": "教室里几个人在起哄。先很无辜地讨喜糖，再自然转向曾欣，小声问她自己的意思。",
    "hername-1": "同学们都看着你，轻快地说自己的名字。最后三个字，带一点很淡的笑。",
    "hername-2": "直呼新同学的名字，然后自己接个退休的笑话化解尴尬。认真的时候很干脆。",
    "hername-3": "顺着对方刚说的退休梗装作来替一个字讨工资，很淡定。糖才是笑点。",
    "hername-4": "先跟损友斗一句嘴，再转向刚认识的同学，直接邀请她来球场。后半句很真诚。",
    "herintro-0": "同学们正听你们说话。打趣队友介绍别人太起劲，给她留个台阶介绍自己。",
    "herintro-1": "被点名就站起来自报家门，一串报完还像模像样地说谢谢。想到刚叫人嫂子，又很爽快地撤回。",
    "herintro-2": "好友吹嘘游戏成绩，插一句把她唬人的数字拆穿，不给她反应的时间。",
    "herintro-3": "队友纠正你，顺手拿她的九个人开个玩笑。向新同学发出入队邀请时自然热情。",
    "herintro-4": "大家以为你不爱打游戏，安静地反问一句，故意让她们猜你的真实水平。",
    "blue-5": "两人肩并肩走，认真欢迎她回来。下半句借大太阳作个很蹩脚的借口，笑自己一下。",
}


SELECTED_TAKES = {
    "start-3": 2, "blue-5": 2, "homeroom-6": 2, "hername-0": 2, "herintro-0": 2,
    "blue-3": 3, "herintro-4": 3, "homeroom-9": 3, "hername-1": 3,
}


def read_scenes():
    js = "global.window={};require(process.argv[1]);console.log(JSON.stringify(window.STORY))"
    return json.loads(subprocess.check_output(["node", "-e", js, str(BASE / "story.js")]))


def render(model, clip, role, text, path, seed):
    speaker, character = CAST[role]
    mx.random.seed(seed)
    generate = model.generate_custom_voice if speaker else model.generate_voice_design
    script = text.replace("曾欣", "增欣").replace("QQ", "扣扣").replace("『", "").replace("』", "")
    result, = generate(
        text=script, language="Chinese", **({"speaker": speaker} if speaker else {}),
        instruct=character + DIRECTION[clip], temperature=0.70,
        max_tokens=max(90, len(text) * 10),
    )
    signal = np.array(result.audio, dtype=np.float32).reshape(-1)
    if not np.isfinite(signal).all() or not np.any(np.abs(signal) > .02):
        raise ValueError(f"{clip} 生成空白或无效录音")
    # Apply one gain to the entire take, preserving the actor's changes in emphasis.
    active = signal[np.abs(signal) > .015]
    gain = min(.14 / np.sqrt(np.mean(active ** 2)), .90 / np.max(np.abs(signal)), 2.)
    pcm = np.rint(signal * gain * 32767).astype("<i2")
    encoder = lameenc.Encoder()
    encoder.set_in_sample_rate(result.sample_rate)
    encoder.set_channels(1)
    encoder.set_bit_rate(96)
    encoder.set_quality(2)
    temp = path.with_suffix(".part")
    temp.write_bytes(encoder.encode(pcm.tobytes()) + encoder.flush())
    temp.replace(path)
    print(clip, round(signal.size / result.sample_rate, 2), text, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("custom_model", type=Path)
    parser.add_argument("design_model", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("clips", nargs="*")
    parser.add_argument("--take", type=int, help="指定备选表演编号，默认使用发行版所选编号")
    args = parser.parse_args()
    scenes = read_scenes()
    models = {}
    args.out.mkdir(parents=True, exist_ok=True)
    for clip in args.clips or DIRECTION:
        scene, idx = clip.split("-")
        role, text, *_ = scenes[scene]["lines"][int(idx)]
        take = args.take if args.take is not None else SELECTED_TAKES.get(clip, 1)
        seed = int(hashlib.sha256(f"{clip}/{take}".encode()).hexdigest()[:8], 16)
        path = args.custom_model if CAST[role][0] else args.design_model
        if path not in models:
            models[path] = load_model(str(path))
        render(models[path], clip, role, text, args.out / f"{clip}.mp3", seed)
