"""离线音频预处理：tools/audio/sources 里的原始 WAV（Mixkit 与 Shapeforms） -> 预处理 wav -> 运行时数据仓库 bank.js。
游戏本身运行时不需要 Python 或 FFmpeg。

用法：python tools\\prepare-audio.py [--ffmpeg <ffmpeg.exe>]
未指定 --ffmpeg 时依次尝试 PATH 与 imageio-ffmpeg（pip install imageio-ffmpeg）。
"""

import argparse
import array
import base64
import json
import math
from pathlib import Path
import shutil
import subprocess
import sys

TOOLS = Path(__file__).resolve().parent
AUDIO = TOOLS / "audio"
BANK = TOOLS.parent / "assets" / "audio" / "combat" / "bank.js"
TARGET_RMS_DB = -17.0
KNEE = 0.6
SOURCE_FILTER = "highpass=f=30"


def find_ffmpeg(explicit):
    if explicit:
        return explicit
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        sys.exit("找不到 FFmpeg：请用 --ffmpeg 指定，或执行 pip install imageio-ffmpeg")


def run(command, data=None):
    result = subprocess.run(command, input=data, capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr.decode("utf-8", errors="replace"))
    return result.stdout


def leading_silence(samples, rate):
    """返回第一个 10 ms 能量达到最大能量 10% 的位置（预留 15 ms 起音），避免音效前面带一截静音。"""
    window = max(1, int(rate * 0.01))
    energies = []
    for i in range(0, len(samples) - window + 1, window):
        chunk = samples[i:i + window]
        energies.append(sum(v * v for v in chunk) / window)
    if not energies:
        return 0
    limit = max(energies) * 0.1
    first = next(i for i, e in enumerate(energies) if e >= limit)
    return max(0, first * window - int(rate * 0.015))


CREDITS_HEAD = """音频素材来源与授权
==================
游戏音效除“敌人受击”一条外全部来自 Mixkit：https://mixkit.co/free-sound-effects/
适用 Mixkit Sound Effects Free License：
https://mixkit.co/license/#sfxFree
许可允许免费用于商业与非商业游戏，可修改并结合进最终作品；
不得把音效本身作为素材、工具、模板或源文件单独再分发，不得声称原创或注册权利管理服务。
Mixkit 为来源平台，素材页未标注个人作者；以完整许可正文为准。

敌人受击（enemy-hit）来自 Shapeforms Audio 的免费音效库（Hit and Punch Preview），
适用其 Free Sounds Sample Library License Agreement：允许商业游戏使用并可修改处理，无需署名；
不得单独再分发或售卖音效、不得制作音效库 / 采样包、不得用于训练生成式 AI。

本项目对原始素材做了裁切、响度统一与淡入淡出，并与其他素材一起内联进 combat/bank.js，
属于二次创作后的游戏内使用，而不是原样单独分发：
- 原始音频与预处理 wav 只保存在 tools/audio/（sources/、prepared/），不放进 assets/，
  因此不会被构建复制进 dist/ 对外分发；对外分享仓库时请不要带上这两个目录。
- 预处理流程：tools/audio/manifest.json 描述每条素材的来源、授权、裁切与循环，
  tools/prepare-audio.py 负责生成 bank.js 与本文件（单声道 44.1 kHz 16 位 PCM，仅去 30 Hz 以下直流 / 次声，
  保留原素材音色，不做统一低频增厚；按 RMS 统一响度，
  瞬态类素材受峰值上限约束并软限幅，短音效 3 ms 起音 / 最长 75 ms 释放，循环音效 40 ms 交叉淡化接缝）。
- 复现：pip install imageio-ffmpeg 后执行 python tools\\prepare-audio.py。游戏运行时不需要 Python 或 FFmpeg。
本文件由脚本生成，请改 manifest.json 而不是手改这里。

"""


def credit_line(manifest, c):
    name = c["output"][:-4]
    if "mixkitId" not in c:
        return f"{name} <- {c['provider']} | {c['license']} | {c['title']} | {c['author']}\n    {c['url']}"
    return (
        f"{name} <- {manifest['provider']} #{c['mixkitId']} | {manifest['licenses'][0]} | {c['title']} | {manifest['author']}\n"
        f"    {c['url']}\n"
        f"    https://mixkit.co/free-sound-effects/download/{c['mixkitId']}/"
    )


def write_credits(manifest):
    lines = [credit_line(manifest, c) for c in manifest["clips"]]
    (BANK.parents[1] / "CREDITS.txt").write_text(
        CREDITS_HEAD
        + "素材名 <- 平台 | 许可 | 原标题 | 作者 / 链接\n"
        + "--------------------------------------------------\n"
        + "\n".join(lines) + "\n", encoding="utf-8", newline="\n")

def prepare(ffmpeg):
    manifest = json.loads((AUDIO / "manifest.json").read_text(encoding="utf-8"))
    rate = manifest["sampleRate"]
    prepared = AUDIO / "prepared"
    prepared.mkdir(exist_ok=True)
    bank = {}
    for clip in manifest["clips"]:
        pcm = run([
            ffmpeg, "-v", "error", "-i", str(AUDIO / "sources" / clip["source"]),
            "-af", SOURCE_FILTER, "-ac", "1", "-ar", str(rate), "-f", "f32le", "pipe:1",
        ])
        samples = array.array("f")
        samples.frombytes(pcm)
        if sys.byteorder != "little":
            samples.byteswap()
        loop = clip.get("loop")
        first = int(clip.get("start", 0) * rate)
        if not loop:
            first += leading_silence(samples[first:], rate)
        samples = samples[first:]
        if "seconds" in clip:
            samples = samples[:int(clip["seconds"] * rate)]
        if not samples:
            raise ValueError(f"音频为空：{clip['source']}")
        peak = max(abs(value) for value in samples)
        raw_rms = math.sqrt(sum(v * v for v in samples) / len(samples))
        if peak < 0.0001:
            raise ValueError(f"音频静音：{clip['source']}")
        # 按响度（RMS）统一音量，避免持续噪声类素材天然比瞬态类大 20 dB；
        # 瞬态类放大受 2 倍峰值上限约束，再用软限幅压到 0.95 以内，代价是尖峰略带饱和。
        scale = min(10 ** (clip.get("rms", TARGET_RMS_DB) / 20) / raw_rms, 2.0 / peak)
        for i in range(len(samples)):
            v = samples[i] * scale
            magnitude = abs(v)
            if magnitude > KNEE:
                v = math.copysign(KNEE + (0.95 - KNEE) * math.tanh((magnitude - KNEE) / (0.95 - KNEE)), v)
            samples[i] = v
        if loop:
            # 首尾交叉淡化，循环接缝处听不到起音瞬态。
            seam = min(int(rate * 0.04), len(samples) // 4)
            for i in range(seam):
                blend = i / seam
                samples[-seam + i] = (
                    samples[-seam + i] * (1 - blend) + samples[i] * blend
                )
            samples = samples[seam:]
        else:
            attack = min(int(rate * 0.003), len(samples) // 4)
            release = min(int(rate * 0.075), len(samples) // 4)
            for i in range(attack):
                samples[i] *= i / attack
            for i in range(release):
                samples[-release + i] *= (release - i - 1) / release
        rms = math.sqrt(sum(v * v for v in samples) / len(samples))
        if sys.byteorder != "little":
            samples.byteswap()
        target = prepared / clip["output"]
        run([
            ffmpeg, "-v", "error", "-y", "-f", "f32le", "-ar", str(rate),
            "-ac", "1", "-i", "pipe:0", "-c:a", "pcm_s16le", str(target),
        ], samples.tobytes())
        encoded = base64.b64encode(target.read_bytes()).decode("ascii")
        bank["combat/" + clip["output"]] = f"data:audio/wav;base64,{encoded}"
        print(f"{clip['output']}: {len(samples) / rate:.3f}s rms={20 * math.log10(rms):.1f}dB")
    write_credits(manifest)
    BANK.write_text(
        "'use strict';\n"
        "// 生成文件，请勿手改：由 tools/prepare-audio.py 根据 tools/audio/manifest.json 生成。\n"
        "const COMBAT_AUDIO=Object.freeze("
        + json.dumps(bank, separators=(",", ":"))
        + ");\n", encoding="utf-8"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ffmpeg", help="FFmpeg 可执行文件路径（可选）")
    prepare(find_ffmpeg(parser.parse_args().ffmpeg))
