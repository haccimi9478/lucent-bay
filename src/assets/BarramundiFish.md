# BarramundiFish

- 尖吻鲈采用 Microsoft 的 [BarramundiFish](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BarramundiFish)，由 Khronos 收录，使用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 许可。保留原始网格，缩小并重新编码三张纹理，运行时由顶点着色器实现鱼体摆动。钓竿、纺车轮、浮漂和鱼线由 Three.js 动态生成。

- 原文件为 [BarramundiFish.glb](https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/BarramundiFish/glTF-Binary/BarramundiFish.glb)，许可见 [Khronos 模型说明](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/BarramundiFish/README.md)。
- 本地文件保留原始 2,188 个网格顶点、三角形索引、法线、切线和 UV。底色、遮蔽与粗糙度金属度合图、法线图分别压缩为 1536、768 和 1024 像素见方的 JPEG。打包时由 `build.cjs` 直接嵌入 HTML。
- 源模型沿本地负 Z 轴朝前，长度 0.6431 米。运行时以嘴部作为鱼线锚点，尾部摆幅随冲刺增强。水下观察与上岸展示复用该网格和贴图。
