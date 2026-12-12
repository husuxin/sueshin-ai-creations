# 雪谷林地模型与纹理

2026 年 12 月 12 日核对。以下两项模型由 Rob Tuytel 拍摄、Rico Cilliers 建模，均以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。[Poly Haven 的资产许可](https://polyhaven.com/license)允许改制与再分发。未采用网站预览图。

| 来源 | 使用范围 |
| --- | --- |
| [Fir Tree 01](https://polyhaven.com/a/fir_tree_01) · [下载清单](https://api.polyhaven.com/files/fir_tree_01) | 三株冷杉的主干网格、大枝和枯枝形状、针叶簇网格与颜色、透明遮罩、树皮颜色和法线 |
| [Pine Sapling Small](https://polyhaven.com/a/pine_sapling_small) · [下载清单](https://api.polyhaven.com/files/pine_sapling_small) | 林下幼松 A 株的干、枝中心线，使用冷杉针叶图集重新布叶 |

## 浏览器版处理

- 读取标准 glTF 的局部坐标，去除展示用的多株平移，统一以基部为原点并按树高归一。三株冷杉各保留 90、43、41 条主枝的中心线和弯曲方向。第四种树形在第一株上向下增生枝层。
- 使用 meshoptimizer 0.25 在离线处理阶段归并重复顶点、简化主干网格。各主干近景约 840 个三角形，中景为 84–86 个三角形。材质和形状在本地打包，游戏运行时不加载原始的数百兆 glTF 或第三方优化程序。
- 从 B 株与 C 株的细枝网格选取枝簇，沿主轴正交投影，依据原图的 UV 坐标、颜色和透明遮罩离线烘焙。游戏沿各中心线布置交错弯曲的枝簇，在近景额外保留木质分枝、针叶边梢和树皮法线。远景用相同模型的冠形投影。
- 数据打包在 [forest-atlas.js](../../forest-atlas.js)，渲染代码见 [ecology.js](../../ecology.js)。近中远三档各四组实例，林下幼松单独一组。视距切换时，颜色与阴影使用互补的屏幕覆盖率。树干位置、坡度约束和翼装的树冠距离仍由同一份原始种植数据决定。
