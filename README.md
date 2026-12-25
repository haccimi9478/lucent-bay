# 琉光湾 · Lucent Bay

一个可以在浏览器里自由探索的 WebGL 2 海岸。沿着潮线走、朝水面打水漂，或潜入浅湾观察阳光穿过起伏的波面。

![琉光湾晴日的海岸和浪花](WebGL实机.png)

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

按一次 **L** 切到正午，再按 **1** 和 **U**，可以看到沙床上的动态焦散。完整操作和渲染细节见[使用说明](使用说明.md)。

| 日落 | 水下 |
| --- | --- |
| ![日落下的逆光浪峰](日落海岸.png) | ![水下光纹](水下焦散.png) |

## 工程

WebGL 代码在 [src/web](src/web)，Blender 源工程 [Lucent_Bay.blend](Lucent_Bay.blend) 使用 Git LFS 存储。需要编辑源工程时，安装 Git LFS 后在仓库目录执行 `git lfs pull`。直接游玩或重新打包 HTML 无需 Blender。

在仓库根目录执行以下命令重新生成离线文件。

```sh
npm ci --prefix src/web
node src/web/build.cjs
```

安装了 Edge 的环境可执行 `node src/web/offline.cjs` 检查单文件离线运行。测试输出保存在 `work`。

查看 [Blender 工程说明与素材来源](src/blender/Blender.md) 和 [Three.js 许可](src/web/THREE-LICENSE.txt)。
