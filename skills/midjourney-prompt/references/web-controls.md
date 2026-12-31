# Midjourney 网页操作与排查

下列是网页 V9 为主的速查，核对日期 2026-12-31。先看用户版本和平台，旧教程、Discord 与新版网页的入口可能不同。问最新状态或遇到冲突时打开相应官方链接核实。这里的设置名用来解释控制项，生成提示词仍遵循项目的三个尾参限制。

## 一张图应该放在哪里

[新版网页](https://docs.midjourney.com/hc/en-us/articles/33390732264589-Creating-on-Web)底部 Image 管生成类型、比例和分辨率。旧名称 Image Prompts 已改为 Inspiration Images，入口在 Attachments。拖入图片后检查所选用途，V9 默认可能选中编辑。使用附件时实时预览会停用。

| 目标 | 操作与参考范围 | 强度和限制 |
|---|---|---|
| 借布局、内容、配色 | Attachments → [Use for inspiration](https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images)。单张配完整文字，多图可直接混合 | Image weight 仅影响灵感图，V8.X/V9 为 0–3，默认 1。比例裁到与目标相近。姿势、主体和颜色可能一起带入 |
| 借线条、质感、媒介、光色 | Styles → Uploads 添加 [Style Reference](https://docs.midjourney.com/hc/en-us/articles/32180011136653-Style-Reference)，可混用图片和风格码。配文字说明新画面的内容 | 每项滑块调相对占比，Style weight 调总体影响，0–1000，默认 100。不能保证某张只管脸、另一张只管武器 |
| 让不同角色像同一款游戏 | Moodboards → New Moodboard 收图，再从 Styles 选择[情绪板](https://docs.midjourney.com/hc/en-us/articles/39193335040013-Moodboards) | 用 Personalization → [Stylize](https://docs.midjourney.com/hc/en-us/articles/32196176868109-Stylize) 调影响，0–1000，默认 100。启用情绪板时不能另指定 Style Weight 或 Style Reference Version |
| 沿用已定稿的角色、物品或改原图 | V8.X/V9 Attachments → [Edit with prompt](https://docs.midjourney.com/hc/en-us/articles/48495453462797-Edit-Model)。换视角、改衣服、合成时说明要保留什么和具体改动 | 编辑图最多 4 张，含待改原图，沿用第一张编辑图比例，必要时主动改比例。Image weight 不控制编辑图。V9 的编辑走 V8.2 Edit Model |
| V7 保留主体 | Attachments → [Use subject / Omni Reference](https://docs.midjourney.com/hc/en-us/articles/36285124473997-Omni-Reference) | 一张主体图加文字。不要套用 V9 的四张编辑图限制 |

- **只想借风格**。先用一张最接近的图配简短主体描述。冲突画风先删，风格不够再加一两个同向特征。编辑图换风格时，用具体媒介或笔触点明目标。已有结果也可查 [Change Style](https://docs.midjourney.com/hc/en-us/articles/33329329805581-Modifying-Your-Creations)。
- **换人但保留四栏排版**。干净的同构图模板做灵感图，成稿做风格参考，新人设写进正文。若沿用旧角色面孔或服装，先移除多余编辑图，再尝试降低灵感图影响。旧角色画面越复杂，越难单独借布局。
- **同人换景**。定稿做编辑图，第二张画风图进 Styles。多张编辑图时明确每张的角色、道具和位置。例句 `The woman from the first image holds the folded fan from the second image in her left hand. Preserve her hairstyle, expression and coat. --no watermark`
- **项目统一**。挑线条、阴影和材质相近，发色、体型、服饰和主体多样的图入板。保留已满意作业中的历史 code 以便复用旧版，板 ID 会随内容更新。需要固定角色时另加编辑图。风格参考、灵感图、情绪板和编辑图可按需组合，先用最少的组合，再逐一增加，避免同时调多个滑块。
- **个人审美**。[Personalization Profiles](https://docs.midjourney.com/hc/en-us/articles/32433330574221-Personalization) 来自偏好选择，Moodboard 由一组主动挑选的图片构成。对照时记录所用配置和板版本。只建议设置时不修改账户默认值。

## 参数与常见误解

- [比例](https://docs.midjourney.com/hc/en-us/articles/31894244298125-Aspect-Ratio)决定画布宽高关系。指定像素尺寸时化成整数比，另说明导出后可能需要缩放或裁切。极端长宽、高清模式和旧版的限制先核对[版本表](https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version)。
- [Raw](https://docs.midjourney.com/hc/en-us/articles/32634113811853-Raw) 减弱自动风格干预。Stylize 越高，审美倾向一般越明显，精确构图需留意偏离。使用风格参考时可先从默认值试，不把经验数值写成保证。
- [Weird](https://docs.midjourney.com/hc/en-us/articles/32390120435085-Weird)（`--w`，0–3000，默认 0）影响非常规设计倾向。[Chaos](https://docs.midjourney.com/hc/en-us/articles/32099348346765-Chaos)（`--c`，0–100，默认 0）影响同一批候选图之间的差异。两者都不能控制一张图内部的分栏数或锁定人物。需探索时在 Settings 调整，常规设定图先保持默认值。
- 提示词过长时对照实际提交记录，确认是否被改写。不要从一张图推断具体使用了哪种模型、笔刷或权重。无法只凭图片精确还原 prompt。

## 怎样判断改动是否有效

同角色对照时沿用模型、比例、Raw、个性化、风格板版本、附件和相应强度，每轮只变一项。测试画风时固定同一组 `--no` 排除项，避免排除待测风格。单独测试负面词时只增减目标词，保留其余排除项。比较多组结果的分栏、正脸、同一人物辨识度、轮廓、颜色和材质。没有实际结果时只说预期差异。

- **大头照变成侧脸**。检查是否混入侧转、遮眼或三分之四侧面的词。明确正面、眼平、双眼可见，并让姿势词仅修饰对应栏。
- **完整人物被裁脚**。分开全身与肖像的作用范围，补出鞋底下的留白，减少无关特写。
- **三渲二像平涂**。恢复发束转向、硬边主影、衣料厚度和金属窄亮边。像塑料时减少均匀高光，先区分布、皮、金属的反射形状。
- **画风参考改了新角色配色**。明确新角色各部位的颜色，再减少不必要的色彩参考。风格图也会传递颜色。

## 找回作品

网页 Create 或 Organize → Filters → [Trash](https://docs.midjourney.com/hc/en-us/articles/33329462451469-Organizing-Your-Creations)，右键 Remove from trash，或多选后用三点菜单批量恢复。[文件夹回收站](https://docs.midjourney.com/hc/en-us/articles/34580542725645-Using-Folders)与主回收站分开。移入回收站不会变私密或永久清除作品。不要套用于删除了本地文件或原始上传素材的情况。

[Discord 的红叉](https://docs.midjourney.com/hc/en-us/articles/33330535666445-Discord-Overview)在生成中会取消任务，已完成的作品可到网页查回收站。2025 年 10 月前用红叉处理的旧作无法移出回收站。
