# 西麓牧场 · 骝马

- 原始资产为 Mint 制作的 [Bay Horse](https://mint.gg/free-3d-models/bay-horse)，经 Mint Modeler 生成。作者在模型页声明三维网格与内嵌三张材质图均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，可修改与再分发。本作使用模型文件，未使用网站预览图。
- [原始 GLB 下载](https://mint.gg/free-3d-models/download/bay-horse)于 2026-12-12 核验。文件共 1,264,592 字节，SHA-256 为 `47cc6fa8c44b2949723bb55b2fadb984a2b3848167ce32f85b349cfd496c2335`。
- 原模型为静态单网格，共 19,526 个三角形，带底色、法线与遮蔽度/粗糙度/金属度纹理。为了兼容离线 HTML，`bay.js` 完整封装原始 GLB。运行 `python3 pack.py /path/to/bay.glb` 可按 SHA-256 校验并重建。
- 游戏在 `horse-rig.js` 内将尺寸与朝向规范化，添加蒙皮权重、骨骼、蹄位约束、骑具和动作。马与骑具共享一次蒙皮绘制，骑手使用已有的独立人物骨架。
