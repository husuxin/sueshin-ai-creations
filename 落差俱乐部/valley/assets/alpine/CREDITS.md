# 雪冠峰与旧厂街

2026 年 12 月 12 日核对。游戏内使用模型文件与 PBR 纹理，均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布。网站预览图未打包。

| 原始素材 | 本作处理 |
| --- | --- |
| Mint 的 [Mountain Chalet](https://mint.gg/free-3d-models/mountain-chalet) · [GLB 文件](https://mint.gg/free-3d-models/download/mountain-chalet) | 保留生成模型的 19,268 个三角形和三张材质图，按米缩放。另加地基、积雪、夜间窗光与建筑碰撞范围 |
| James Ray Cock 的 [Modular Factory Facade](https://polyhaven.com/a/modular_factory_facade) | 选取双窗、高窗、门廊、车库四类模块，按街区地块宽度重复拼装。使用原砖墙、窗框、包边、房门和车库门贴图，玻璃使用游戏天空着色 |
| Poly Haven 的 [Weathered Plank Siding](https://polyhaven.com/a/weathered_plank_siding)、[Grey Roof Tiles](https://polyhaven.com/a/grey_roof_tiles)、[Concrete Wall 004](https://polyhaven.com/a/concrete_wall_004) | 木板、瓦片与混凝土的颜色、OpenGL 法线、遮蔽度/粗糙度/金属度图。纹理按局部轴的实际物理尺寸平铺。详见 [Poly Haven 许可](https://polyhaven.com/license) |

## 构建记录

原始文件的 SHA-256 值如下。

```
40cf942dfc1d4aa4cc82eaeb119793122628934fb4cc6b024ca5fb6de9ca2bdf  chalet.glb
41ff58b722f9cb3e9db8bcacae3163946603ae99a1d42bb6f9045d7c4ec0f179  modular_factory_facade.gltf
12702fb065a838695e0621e1aac3947af92d32c439fb965c8b0563ad691fed70  modular_factory_facade.bin
```

[打包脚本](../../tools/pack-assets.cjs)使用 Node.js、@gltf-transform/core、meshoptimizer 和 sharp。将以上三个源文件、厂房的 1K JPG 与三组独立 JPG 放在同一目录。厂房贴图名沿用 modular_factory_facade_材质名_通道名_1k.jpg，独立图命名为素材名加下划线和 Diffuse.jpg、nor_gl.jpg、arm.jpg。设置环境变量 V 为 valley 目录的绝对路径，从素材目录执行 `node "$V/tools/pack-assets.cjs"`。游戏直接读取压缩后的索引网格与 WebP 材质，无需安装构建依赖。
