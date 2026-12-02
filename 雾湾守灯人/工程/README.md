# 雾湾守灯人 · Stormward

Sueshin × Codex 制作的中文单人浏览器游戏。风暴熄灭了雾湾的三座航标，守灯人要救下渡口、接回灯芯、校准风铃，再领最后一班渡船回家。

## 打开游戏

在[作品目录](../README.md)下载单文件版，即可离线游玩。从本目录运行源码需要 Node.js 22.12 或更新版本。依次运行 `npm ci`、`npm run build` 和 `python3 启动游戏.py`。

## 玩法

- **开始守灯**进入单人任务。霜流能灭火，新芽能修复灯架，风息需在金色刻度内释放。三灯亮起后，在石岬施放引渡术，等待渡船停靠。浏览器会保存已经修复的航标，使用同一浏览器和同一地址可续玩。
- **自由试法**直接进入草甸探索，保留原作九种法术。任务模式和自由模式都可使用本作的潮桥术。潮桥朝前方展开，能承托玩家，16 秒后消散。再次施法可改变位置。
- **WASD** 移动，**空格**跳跃，**Shift** 疾行。鼠标控制视野，也可用 **J/L** 左右看、**I/K** 上下看。数字 **1–9** 或点击底部纹章换法术，左键或 **E** 施法。斩切先点一次，再按住划线。
- **Q** 到当前航标前，**B** 织潮桥，**F** 在任务最后召船，**P** 打开手记，**R** 重开确认，**M** 切换声音。
- 触屏可使用圆盘移动、拖动画面转向、轻点纹章换法、按住施法键，并使用屏幕上的循灯、潮桥与引渡按钮。
- 标准画质适合大多数设备。高画质增加草叶密度，并在支持 WebGPU 的浏览器里加载原版可破坏建筑。画质在封面设置中切换。

## 源码与改编

原作是 Blendi / Patch 的 [Small Magic](https://patch.gg/games/blendi/small-magic)。本作以作者发布的 MIT 标签 v2.2.1 为基线，官方 Git 提交为 `5a8fc4bbdfa75313a2bbb36ab4ffc66a2df4c1a7`。原作许可与第三方素材说明见 LICENSE、LICENCE-NOTES.md、public/CREDITS.md、vendor/three-avbd 和 dist 内的许可。

雾湾的新增代码集中在 src/harbour.js（航标、渡船与村屋）、src/tide-bridge.js（可行走的潮桥）、src/voyage-data.js（任务与存档）、src/voyage-ui.js（交互）、src/arrival.js 和 src/stormward.css。主循环 src/main.js 接入原作法术系统。封面 public/ui/harbour.webp 为本次改编生成的插画。

使用 Node.js 22.12+ 或更新版本，执行 `npm ci` 后执行 `npm run build` 重新生成 dist。原作的说明保存在 docs/Small-Magic-2.2.1.md。

要重新生成单文件版，先构建 dist，再执行 `node tools/portable.mjs 雾湾守灯人.html`。
