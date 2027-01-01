# 按参考图匹配颜色

由助手在 Windows PowerShell 5.1 中调用 [Match-Color.ps1](../scripts/Match-Color.ps1)。脚本依赖同目录的 [ColorMatch.cs](../scripts/ColorMatch.cs) 和系统自带的 .NET Framework，离线运行，无需用户双击、安装应用或手工选点。

## 处理顺序

1. 确认哪张是色彩参考、哪些是待处理原图。先看图，使用原文件，避免把界面截图、拼图边框或缩略图当成原图。若只有拼图，先分出对应画面，并说明分辨率限制。顺序确实无法判断时再问用户。
2. 适用于静态 sRGB PNG、JPEG。读取时按 EXIF 方向转正，保留画面像素尺寸与透明度。输出为 8 位 PNG，不保留原文件元数据。宽色域、HDR、Log 素材先确认色彩空间，避免当作 sRGB 直接套用。
3. 优先在临时目录试跑并查看对照图。默认先做整图匹配。若局部偏色、背景占比悬殊或需要统一某种材质，改用成对取样。无需把技术参数交给用户填写。
4. 核对参考图、原图和结果，检查肤色、高光、阴影及指定物件，结合 `Patches`、`Warnings` 判断是否需要重选区域或降低强度。只把选定的成图和用户需要的附加文件交付到项目或本次工作目录。原图不动，项目素材、取样坐标和试跑文件不放入共享库。

## 整图或批量匹配

以下命令从本技能根目录运行。示例路径替换为实际文件路径。保持一个 PowerShell 会话，用数组传入一批源图，每张独立分析。

```powershell
$tool = (Resolve-Path -LiteralPath '.\scripts\Match-Color.ps1').ProviderPath
$work = Join-Path ([IO.Path]::GetTempPath()) ('mj-match-' + [guid]::NewGuid().ToString('N'))
$ref = 'D:\Images\reference.png'
$images = @('D:\Images\first.png', 'D:\Images\second.jpg')
$result = & $tool -Reference $ref -Source $images -OutDir $work -Preview
$result | ConvertTo-Json -Depth 4
```

- `-Strength` 总强度，默认 0.9。0 保持原色，1 使用完整校正。
- `-Tone` 明暗匹配，默认 0.4。只需校正色偏、保留原有光比时用 0。两图曝光不同时逐步调高。
- `-SkinProtection` 默认 0.35。提高可减少自动匹配对暖色肤色范围的影响，也可能保护木材等近似色。它不识别人脸，显式取样仍可改变该范围。
- 上述三个数值范围均为 0 到 1。要统一一批图，先用一两张代表图验证，再检查每张结果。

## 按对应区域取样

```powershell
$pairs = '0.10,0.25,0.16,0.32=0.42,0.36,0.49,0.41;0.58,0.60,0.66,0.67=0.17,0.70,0.25,0.78'
$matched = & $tool -Reference $ref -Source $images[0] -OutDir $work -Pairs $pairs -Tone 0 -Preview
$matched | ConvertTo-Json -Depth 4
```

- 每对写成 `源图矩形=参考图矩形`，多对用英文分号连接，整段置于单引号内。矩形为 `左,上,右,下`，原点在左上角，横坐标除以本图宽，纵坐标除以本图高，范围 0 到 1。两图无需同尺寸或同构图。批量传入时所有源图共用同一组坐标，构图变化时逐张选点。
- 在两图上选取同一材质、相近受光程度的小块，避开边缘、反光和混色。必要时分别选取亮部、暗部，再补一个希望保持稳定的中性色或肤色。读回 `Patches` 中每对区域的校正前、校正后和参考色，三者均为 OKLab 分量中位数换算的近似 HEX。
- 取样框用于指导全图的颜色映射。相同输入色在全图一起变化，不能靠取样框隔离物件。若近似颜色需要变成明显不同的颜色，检查冲突警告，说明需要分区蒙版。不要保证精确复刻色码或只改一个物体。

## 输出和复用

每张源图返回 `Output`，默认在源图旁写入 `原名_matched.png`。指定 `-OutDir` 可集中输出。已有同名文件时自动追加编号。可选 `-Preview` 返回 `Preview` 三幅对照图，按参考、原图、结果排列。需要可复用的调色文件时加 `-Lut`，返回 `Lut` 路径。每张源图各有一份 33×33×33 的 sRGB `.cube`，用在相同输入色彩空间和相近照明的素材上。同一视频镜头使用同一份 LUT，逐帧重新计算可能导致闪烁。

脚本在 OKLab 中比较颜色分布和明度分位数，叠加可选的区域取样约束，将变换写入三维查找表，按原像素位置应用。它不生成画面、不重绘五官或更换材质。修改脚本后在新的 Windows PowerShell 进程运行 [回归测试](../scripts/tests/Test-ColorMatch.ps1)，避免沿用旧会话已加载的类型。
