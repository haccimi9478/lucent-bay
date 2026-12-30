# 琉光湾 · Lucent Bay

一个可以在浏览器里自由探索的 WebGL 2 海岸。沿着潮线走、朝水面打水漂，在岸边钓尖吻鲈，或潜入浅湾观察阳光穿过起伏的波面。

![琉光湾晴日的海岸和浪花](岸浪上涌.png)

## 实机演示与创作过程

[下载演示视频](media/lucent-bay-1080p60.mp4) · [中文字幕](media/lucent-bay.zh-Hans.srt) · [视频封面](media/lucent-bay-cover.jpg)

全片 2 分 52 秒，1920 × 1080，60 FPS，画面已带中文字幕。打开视频文件页后点击 **Download raw file** 即可下载。

| 时间 | 画面 |
| --- | --- |
| 00:13 | 三层海浪、风速对照与立体白沫 |
| 00:56 | 倒影、日落和水下焦散 |
| 01:35 | 打水漂、抛竿、遛鱼和放流 |
| 02:12 | 创作过程与强风白条修正前后对比 |
| 02:31 | 算法与代码分工、实测帧率 |

## 直接游玩

打开 [琉光湾.html](琉光湾.html) 的文件页，点击 **Download raw file**，下载后用开启硬件加速的 Edge 或 Chrome 打开。这个文件已包含全部运行资源，可以离线游玩。

| 操作 | 按键 |
| --- | --- |
| 移动与环顾 | WASD 与鼠标拖动 |
| 微风、和风、强风 | 1、2、3 |
| 晴日、正午、日落 | L |
| 潜水与返回 | U |
| 切换机位、回岸 | C、R |
| 打水漂 | 空格或鼠标右键 |
| 海钓、收竿 | G |
| 蓄力抛竿、扬竿、收线 | 海钓中使用左键、空格或触屏 |

按一次 **L** 切到正午，再按 **1** 和 **U**，可以看到沙床上的动态焦散。完整操作和渲染细节见[使用说明](使用说明.md)。

| 日落 | 水下 |
| --- | --- |
| ![日落下的逆光浪峰](日落海岸.png) | ![水下光纹](水下焦散.png) |

按 **R** 回到岸边，按 **H** 隐藏界面。可以看浪头沿着沙滩推进，退水时留下一层碎沫和逐渐变干的湿沙。也可以[查看退水时的实机画面](岸浪退水.png)。

从岸边连按两次 **C**，能贴着水面看到浪尖隆起的白沫和飞溅的水珠。[强风下的贴浪视角](强风低机位.png)使用 18 m/s 风速和 1.65 倍涌浪。

## 海钓

按 **G**，按住左键蓄力，松开抛出。浮漂轻颤时先等，完全下沉时单击扬竿。按住收线，遇到冲刺就松手卸力。鱼靠岸后可查看个人纪录并放流。

![尖吻鲈遛鱼实机](海钓实机.png)

[概念设计与提示词](concepts/海钓概念.md) · [尖吻鲈模型与许可](src/assets/BarramundiFish.md)

## 工程

WebGL 代码在 [src/web](src/web)。[Blender 源工程](Lucent_Bay.blend) 和演示视频使用 Git LFS 存储。安装 Git LFS 后，可用 `git lfs pull --include="Lucent_Bay.blend"` 单独获取源工程，或用 `git lfs pull --include="media/*.mp4"` 单独获取视频。直接游玩或重新打包 HTML 无需下载这两个文件。

在仓库根目录执行以下命令重新生成离线文件。

```sh
npm ci --prefix src/web
node src/web/build.cjs
```

安装了 Edge 的环境可执行 `node src/web/offline.cjs` 检查单文件离线运行。执行 `node src/web/angling-test.cjs` 可检查海钓流程和触屏操作。执行 `node src/web/shore-test.cjs shore --all` 可按固定时间步对比不同风速和浪位的岸边泡沫。执行 `node src/web/shore-test.cjs storm --storm` 可检查最大风速和涌浪下的岸边、贴浪和俯视画面，最后两帧还会拉高风浪和细浪。测试输出保存在 `work`。

查看 [Blender 工程说明与素材来源](src/blender/Blender.md) 和 [Three.js 许可](src/web/THREE-LICENSE.txt)。
