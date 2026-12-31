# Midjourney 网页操作与排查

下列是网页 V9 为主的速查，核对日期 2026-12-31。先看用户版本和平台，旧教程、Discord 与新版网页的入口可能不同。问最新状态或遇到冲突时打开相应官方链接核实。

## 一张图应该放在哪里

[新版网页](https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web)底部 Image 管生成类型、比例和分辨率。旧名称 Image Prompts 已改为 Inspiration Images，入口在 Attachments。拖入图片后检查所选用途，V9 默认可能选中编辑。使用附件时实时预览会停用。

| 目标 | 操作与参考范围 | 强度和限制 |
|---|---|---|
| 借布局、内容、配色 | Attachments → [Use for inspiration](https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images)。单张配完整文字，多图可直接混合 | Image weight 仅影响灵感图，V8.X/V9 为 0–3，默认 1。比例裁到与目标相近。姿势、主体和颜色可能一起带入 |
| 沿用已定稿的角色、物品或改原图 | V8.X/V9 Attachments → [Edit with prompt](https://docs.midjourney.com/hc/en-us/articles/48495453462797-Edit-Model)。换视角、改衣服、合成时说明要保留什么和具体改动 | 编辑图最多 4 张，含待改原图，沿用第一张编辑图比例，必要时主动改比例。Image weight 不控制编辑图。V9 的编辑走 V8.2 Edit Model |
| V7 保留主体 | Attachments → [Use subject / Omni Reference](https://docs.midjourney.com/hc/en-us/articles/36285124473997-Omni-Reference) | 一张主体图加文字。不要套用 V9 的四张编辑图限制 |

- **换人但保留四栏排版**。干净的同构图模板做灵感图，新人设写进正文。若沿用旧角色面孔或服装，先移除多余编辑图，再尝试降低灵感图影响。旧角色画面越复杂，越难单独借布局。
- **多图合成**。定稿做编辑图，明确每张图提供的角色、道具和位置。例句 `第一张图中的女人左手握着第二张图中的折扇。保留她的发型、表情和大衣。 --no 水印`

## 参数与常见误解

- [比例](https://docs.midjourney.com/hc/en-us/articles/31894244298125-Aspect-Ratio)决定画布宽高关系。指定像素尺寸时化成整数比，另说明导出后可能需要缩放或裁切。极端长宽、高清模式和旧版的限制先核对[版本表](https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version)。
- [Chaos](https://docs.midjourney.com/hc/en-us/articles/32099348346765-Chaos)（`--c`，0–100，默认 0）影响同一批候选图之间的差异。分栏数量和角色特征需要在正文中写清楚。
- 提示词过长时对照实际提交记录，确认是否被改写。仅凭成图无法确定原始提示词、模型或参数。

## 怎样判断改动是否有效

同角色对照时沿用模型、比例、附件和生成参数，每轮只变一项。单独测试负面词时只增减目标词，保留其余排除项。比较多组结果的分栏、正脸、同一人物辨识度、轮廓、颜色和材质。没有实际结果时只说预期差异。

- **大头照变成侧脸**。检查是否混入侧转、遮眼或三分之四侧面的词。明确正面、眼平、双眼可见，并让姿势词仅修饰对应栏。
- **完整人物被裁脚**。分开全身与肖像的作用范围，补出鞋底下的留白，减少无关特写。

## 找回作品

网页 Create 或 Organize → Filters → [Trash](https://docs.midjourney.com/hc/en-us/articles/33329462451469-Organizing-Your-Creations)，右键 Remove from trash，或多选后用三点菜单批量恢复。[文件夹回收站](https://docs.midjourney.com/hc/en-us/articles/34580542725645-Using-Folders)与主回收站分开。移入回收站不会变私密或永久清除作品。不要套用于删除了本地文件或原始上传素材的情况。

[Discord 的红叉](https://docs.midjourney.com/hc/en-us/articles/33330535666445-Discord-Overview)在生成中会取消任务，已完成的作品可到网页查回收站。2025 年 10 月前用红叉处理的旧作无法移出回收站。
