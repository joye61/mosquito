"""生成本机试听页，使用 manifest.json 中的当前游戏素材。

用法：python tools\\build-audition.py
访问：http://127.0.0.1:5173/tools/audio/audition.html（先 npm run dev）。
"""

import html
import json
from pathlib import Path
from urllib.parse import quote

AUDIO = Path(__file__).resolve().parent / "audio"


def build():
    manifest = json.loads((AUDIO / "manifest.json").read_text(encoding="utf-8"))
    rows = []
    for clip in manifest["clips"]:
        name = f"{clip['output'][:-4]} · {clip['title']}"
        file = AUDIO / "prepared" / clip["output"]
        if not file.exists():
            raise FileNotFoundError(f"请先执行 prepare-audio.py：{file}")
        if "mixkitId" in clip:
            link = (f'<a href="https://mixkit.co/free-sound-effects/download/{clip["mixkitId"]}/" '
                    f'target="_blank" rel="noopener">Mixkit #{clip["mixkitId"]}</a>')
        else:
            link = (f'<a href="{html.escape(clip["url"], quote=True)}" '
                    f'target="_blank" rel="noopener">{html.escape(clip["provider"])}</a>')
        rows.append(
            f'<tr data-name="{html.escape(name.lower(), quote=True)}">'
            f'<td>{html.escape(name)}</td>'
            f'<td><audio controls preload="none" src="./prepared/{quote(clip["output"])}"></audio></td>'
            f'<td>{link}</td></tr>'
        )
    page = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>游戏音效试听</title>
<style>
body{font:15px sans-serif;background:#1b1230;color:#eee;margin:24px}
h1,a{color:#ffd35a}input{padding:10px;width:min(90%,360px)}
table{width:100%;margin-top:20px;border-collapse:collapse}td{padding:8px;border-bottom:1px solid #44375b}
audio{height:32px;max-width:100%}[hidden]{display:none}
@media(max-width:700px){td{display:block}audio{width:100%}}
</style></head><body>
<h1>游戏音效试听</h1>
<p>当前游戏使用的裁切、响度处理后素材；游戏内还会按事件调音量。仅本机使用，不要作为音效素材包发布。</p>
<p><a href="https://mixkit.co/license/#sfxFree">Mixkit Sound Effects Free License</a> · <a href="https://shapeforms.itch.io/shapeforms-audio-free-sfx">Shapeforms Audio 免费音效库</a></p>
<label>筛选 <input id="filter" placeholder="如 kill / fire / pickup / thunder"></label>
<p id="status" role="status"></p>
<table><tbody>""" + "\n".join(rows) + """</tbody></table>
<script>
document.getElementById('filter').addEventListener('input',event=>{
  const text=event.target.value.toLowerCase();
  document.querySelectorAll('tr').forEach(row=>{row.hidden=!row.dataset.name.includes(text);});
});
document.addEventListener('play',event=>{
  document.querySelectorAll('audio').forEach(audio=>{if(audio!==event.target)audio.pause();});
},true);
document.addEventListener('error',event=>{
  if(event.target.tagName==='AUDIO'){
    document.getElementById('status').textContent='音效加载失败：'+event.target.closest('tr').dataset.name;
    console.error('Audio preview failed',event.target.src,event.target.error);
  }
},true);
</script></body></html>
"""
    (AUDIO / "audition.html").write_text(page, encoding="utf-8")
    print(f"已生成试听页：{len(rows)} 条")


if __name__ == "__main__":
    build()
