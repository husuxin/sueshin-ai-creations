# 同济大学双校区 · Three.js 建筑模型

Three.js 校园建筑模型 / 互动沙盘与实机片

从四平路的樱花大道走到大礼堂，在嘉定从济海水边看图书馆，再到中央大道仰望环形天井。

[打开双校区模型](同济双校区·离线查看.html) · [横版实机片 · 24 秒](双校区实机漫游.mp4) · [小红书竖屏实机片 · 53 秒](../小红书发布/同济/走进同济·竖屏实机.mp4) · [查看模型预览](预览/双校区实机预览.jpg) · [模型工程包](https://github.com/husuxin/sueshin-ai-creations/releases/download/campus-models-20261202/tongji-campus.zip)

## 体验入口

双击 [同济双校区·离线查看.html](同济双校区·离线查看.html) 即可进入四平路校区。右上切换嘉定，底部的 15 个取景缩略图来自这两个模型的实际渲染。地图、机位、纹理和 Three.js 均已嵌入 HTML。桌面使用支持 WebGL 和 DecompressionStream 的新版浏览器，手机需在可执行本地 HTML 的浏览器环境打开。

横版保留 24 秒剪辑，共八个移动镜头。四平路取景老校门、樱花大道和大礼堂，嘉定从全校鸟瞰切到济海、图书馆与「仰望星空」天井，含地标字幕与自制器乐配乐。53 秒竖版按 9∶16 单独取景，在四平路老校门和嘉定圆形天井各停留一次近看构件。

## 在校园里移动

| 想做什么 | 操作 |
| --- | --- |
| 观察建筑另一面 | 在主画面按住拖动，触屏单指拖动 |
| 拉近看细节 | 使用 ＋／−、鼠标滚轮或鸟瞰模式的双指捏合 |
| 平移 | 右键拖动，或直接拖左上角小地图 |
| 看全校或换地标 | 点击底部实机缩略图，窄屏横向滑动图带 |
| 对照当前位置 | 小地图朝上为北，色点标出鸟瞰的观察中心或步行者的位置，扇形表示朝向。地图右下角可扩大或收起地图 |
| 到地面走走 | 点「进入步行」，从当前关注点附近的已绘道路开始。WASD 或方向键移动，按住画面拖动转头，手机可按方向键移动 |
| 检查体量或留出干净画面 | 点「白模」或「净景」。点「复位」回到当前机位 |

## 模型范围

| 校区 | 建筑对象 | 单独造型的建筑或构筑物 | 主要景观 |
| --- | ---: | --- | --- |
| 四平路 | 131 | 老校门、图书馆、教学南楼、教学北楼、大礼堂、文远楼、西南一楼 | 入口轴线与塑像、爱校路樱花、运动场和校内河道 |
| 嘉定 | 98 | 嘉定图书馆、仰望星空、惟新馆、风洞中心、体育中心、同心楼、同德楼、济人楼、济事楼、承前门、启后门 | 济海、同舟河、中央大道、滨水与运动区 |

[四平路 GLB](模型/四平路校区.glb) 和 [嘉定 GLB](模型/嘉定校区.glb) 各自带完整纹理、校区分组和中文建筑名。导入 Blender 或 Three.js 可分别选取建筑、地面、水体、树木、运动场地和生活设施。GLB 的一个长度单位为一米，正 X 为东，负 Z 为北。坐标原点及其经纬度保存在场景根节点。浏览器机位保存在 [场景.js](查看器/场景.js)，便于后续按同一机位取景。

建筑轮廓、道路中心线和有记录的水岸取自 OpenStreetMap。建筑数量统计本次纳入的地图对象。已记录的楼高、层数优先用于普通建筑，缺项按用途估算。地标按公开资料校形，地形按平地简化。低机位的背景来自校界外最多约 1.25 公里内有记录的建筑轮廓、道路、河道和绿地。四平路校外纳入 2,579 个建筑轮廓片段，嘉定校外纳入 264 个。它们独立于上表的校内建筑数。普通楼宇缺高度时按楼层和用途估算，背景立面为简化造型。全校鸟瞰或白模模式隐藏外部街区，保留校界轮廓。嘉定图书馆按馆方公布的 65.1 米建模，基建处另记 67.3 米。窗轴、侧后立面、花坛、树木、行人和车辆停放位置是视觉近似。沙盘行人和自行车为静态配景，步行范围为已建室外道路。

## 制作参考

- 四平路与嘉定的校园平面、各组团和水岸关系可对照同济基建处两张校区图。[四平路总图](https://jjc.tongji.edu.cn/xqpmt/splxq.htm) · [嘉定总图](https://jjc.tongji.edu.cn/xqpmt/jdxq.htm)
- 四平路老校门的横梁、中央车道和两侧通道参考校方照片。双塔的悬挑、裙楼和五层连桥参考校园建筑图文。南北楼依红砖、平顶和局部挑檐处理。[校门照片](https://ggw.tongji.edu.cn/themes/59/userfiles/images/2018/1/27/650/bfrlewfxhkn6i8f.jpg) · [图书馆](https://photo.tongji.edu.cn/zt/jzkyd/tsg.htm) · [教学南北楼](https://photo.tongji.edu.cn/zt/jzkyd/nbl.htm)
- 大礼堂的弧顶和玻璃侧廊、文远楼的现代主义体量分别对照基建处图档。樱花大道取景参考校园摄影里的花树、教学楼与行人。[大礼堂](https://jjc.tongji.edu.cn/tsjz/splxq/tjdlt.htm) · [文远楼](https://jjc.tongji.edu.cn/tsjz/splxq/wyl.htm) · [校园摄影](https://ltb.tongji.edu.cn/b0/ac/c3635a176300/page.htm)
- 嘉定图书馆的竖向幕墙分段、东侧入口和临水视角参考基建处，楼高取图书馆介绍。惟新馆与风洞中心分别参考对应图档。[建筑外观](https://jjc.tongji.edu.cn/tsjz/jdxq/jdxqtsg.htm) · [图书馆简介](https://www.lib.tongji.edu.cn/index.php?classid=12028) · [惟新馆](https://jjc.tongji.edu.cn/tsjz/jdxq/jdxqcbyysxydl.htm) · [风洞中心](https://jjc.tongji.edu.cn/tsjz/jdxq/jdxqfdzxyjdl.htm)
- 嘉定校前区的楼宇、水域和道路使用校方定名。仰望星空的圆孔、内壁与底部空间结合学生参访照片和地图洞口轮廓建立。[校方定名](https://www.tongji.edu.cn/info/1031/2512.htm) · [天井下的实景照片](https://cdh.tongji.edu.cn/_upload/article/images/75/b1/d348aeca4b5f9b518ddbd8b13d1c/888a0a9f-1f90-4aa4-8fdc-c869da8bec74.jpg)
- 取景参考同济研究生会公开的《瑞安映樱》《花间西南楼》等摄影作品。该页另载小红书 Plog 活动消息。交互设计还参考了用户提供的 BCV Worlds 案例文字和 CloudAI-X 的 Three.js 交互技能说明。[校园摄影作品](https://www.sohu.com/a/772447962_712343) · [BCV Worlds](https://www.bcv.one/) · [Three.js 交互技能](https://github.com/CloudAI-X/threejs-skills/tree/main/skills/threejs-interaction)

## 来源与重建

地图数据 © OpenStreetMap contributors。制作目录内的地理数据裁剪文件随附，按 ODbL 1.0 提供。天空沿用项目已有的 Kloofendal 48d Partly Cloudy (Pure Sky)，作者 Greg Zaal 和 Jarod Guest，授权 CC0。校园摄影用于造型参考。GLB 内的植物、学生、自行车和设施由程序建模。草地贴图取自 Charlotte Baglioni 在 Poly Haven 发布的 CC0 实测材质 Leafy Grass，保留颜色、OpenGL 法线和粗糙度等通道，并按绿化分区调色。[地图署名与许可](https://www.openstreetmap.org/copyright) · [天空素材](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) · [草地材质](https://polyhaven.com/a/leafy_grass) · [Three.js 许可](查看器/THREE-LICENSE.txt)

两个校区可直接从随附的 sp-map.json 和 jd-map.json 重建。使用 Python、NumPy、Pillow、Shapely 2.1 或以上版本，运行 [生成模型.py](制作/生成模型.py)。牌匾制作使用 macOS 系统中文字体。更新查看器时用 Three.js 0.160.1 和 esbuild 将 [场景.js](查看器/场景.js) 打包为同目录的 three-viewer.min.js。更新模型或机位后从浏览器生成对应预览，再运行 [打包.py](制作/打包.py) 生成离线入口。


## 入镜地标的材质

四平路校门的石材拼缝沿门墩转面延伸，大礼堂的斜扶壁、红色高侧窗和百叶分别建模。嘉定图书馆四面幕墙分为内层楼板、深浅不一的遮阳构件、外层玻璃和金属竖梃，湖畔机位可以透过玻璃看见楼层。玻璃色调和遮阳状态按实景照片估形。

旧砖、浅色石材、赭红粗砂板和拉丝金属源自内置图像工具生成的四种样张。工具没有返回可核验的模型版本。建筑贴图的凹凸与粗糙度取样张明暗、砖缝形状及材质类别作近似。[材质原图](制作/表面样张/校园材质原图.png)

云层背景和用于玻璃、金属反射的线性 HDR 环境图来自同一幅天空全景。接近水岸时，支持浮点渲染的 WebGL 2 浏览器用镜像机位绘制湖边建筑和树木，再以波纹扰动倒影。远景和低配置回退使用平面湖材质。光照、风向与水色为场景设定，地表保留平地近似。

八种行人以站立、迈步、背包、持书等姿势提供比例参照。樱花和常绿树以分叉枝干承接弯曲的花叶片，树位、树种和花量属于景观布置。[实景与模型局部对照](../小红书发布/建模细节对照.html)
