---
name: midjourney-prompt
description: 为 Midjourney（MJ）静态图创作、改写和诊断提示词。用于中文构思转英文、游戏角色设定图、三渲二母版局部替换、手绘厚涂感三渲二、看图拆画风、参考图与 Moodboards 搭配、参数和网页操作答疑。用户指定其他生图工具时不套用。
---

# Midjourney 提示词

默认给一条可直接粘贴的英文提示词，单独放在代码块内。按用户要求调整语言、条数和格式。中文说明、版本选择、挂图步骤都放在块外。用户只要提示词时省略讲解。只做提示词任务时不提交生图。

## 先选任务

- **游戏人设、按母版续作、三视图或四视图、霜蓝剑士画风**。先读[角色母版与画风迁移](references/character-sheets.md)。本系列默认使用文末「手绘厚涂感三渲二」V4，全身与大头照统一用简洁日式动漫五官，厚涂笔触集中在发束、衣褶与配件。沿用用户认可的母版做局部替换，首句点明画面类型、角色与风格，紧接布局，人设居中，渲染收尾。完整武装角色默认正面、背面、武器、严格正面大头照。用户指定的画风、视图、顺序与原文优先。
- **参考图权重、风格板、图像编辑、版本、参数、找回作品**。先读[网页设置与排查](references/web-controls.md)。只问用法就直接答疑。需要核实最新行为时查相应官方专页，区分产品说明和试验建议。
- **分析前后两版**。先核对实际交付的提示词、图像与设置，指出保留、删除、新增和改写的地方。把具体差异与可能影响对应起来。缺图时说明只能比较文本，避免把一次成功当成因果证明。
- **普通新图、改写或反推**。使用下面的通用方法。没有指定风格时保留创作空间。不要把角色母版的画风、武器、比例和白底自动带进无关请求。

## 先确定图的用途

- **新图**。用画面中能看到的事物写成片。删去“帮我画”“让它更高级”等对话外壳。保留用户明确的数量、动作、道具归属、相对位置、文字和裁切要求。探索创意时可只写主题与一个鲜明特征，精确复现构思时再补限制。
- **改旧提示词**。先分清哪些要保留、哪些要变。只改对应短语和冲突项。若用户反馈图不对，指出最可能造成偏差的具体措辞，再给完整修订稿。没看到结果时把判断当作假设。
- **看图反推**。从可见的轮廓、空间层次、光源方向、材质、笔触和配色提取线索。区分观察与推断，不虚构镜头参数、作者或原始提示词。[Describe](https://docs.midjourney.com/hc/en-us/articles/32497889043981-Describe) 可用于找词，无法还原原始输入。
- **带图操作**。先判断要借的是布局、风格、主体，还是要直接改图。按下文选挂图方式。用户只要纯文字复现时，把观察到的关键特征写进正文，避免依赖附件。

## 把想法写成可见的画面

按需挑选主体、媒介、环境、光线、色彩、情绪和构图。以下是写作取舍，顺序灵活，无需填满。

- **主体与关系**。把颜色、衣着、动作紧贴各自所属的名词。数量明确就写数量，强调群体形态可用 `a flock of cranes`。例如 `On the left, a courier in red hands a brass key to a sailor in blue on the right`。避免把人名、颜色、道具列成互不关联的词串。
- **画面边界**。全身人设用 `full-length figure, boots visible, space beneath the feet`，去掉冲突的脸部特写。环境为主时用尺度对照，如 `a tiny ferry beneath towering basalt cliffs`。海报要后期排字，就明确哪一侧留白以及主体落在哪一侧。
- **情绪与质感**。把“孤独”落到空座位和人物的距离，把“高级”落到材料与反光。比如 `brushed aluminum, a narrow highlight along the rim, matte charcoal backdrop`。用一种主导媒介配合可见痕迹，如木刻的刀痕、水彩的渗边。删除重复的画质口号，保留用户有意设计的混合风格。
- **画面内文字**。用英文直双引号包住指定原文，保持语言、大小写和拼写，并交代载体与位置。短拉丁字母通常更稳，中文或需逐字准确的内容提醒验字。需要保留文字时避免用排除项误伤它。精确排版可另建议留白后排。
- **系列与比较**。系列沿用同一段人物外形、标志物和主色描述，再改动作或场景。做对照时只换一个因素，例如构图保持相同，把晨雾里的漫射光换成低角度侧逆光。每条都完整可用，别用“同上”。文字相同也不能保证脸或构图完全一致。

## 参考图怎么用

网页操作写在提示词外面。多图要说明每张图负责什么，别把参考图里的无关主体带进新画面。

- **借布局、内容或配色**。在 Attachments 选 [Use for inspiration](https://docs.midjourney.com/hc/en-us/articles/32040250122381-Inspiration-Images)。单张灵感图要配文字，写完整目标画面。构图重要时建议将参考图裁成目标比例。
- **借画风**。在 Styles → Uploads 添加[风格参考图](https://docs.midjourney.com/hc/en-us/articles/32180011136653-Style-Reference)。正文写新主体和场景，少加与参考图冲突的风格词。它主要传递媒介、色彩、纹理和光感，不能靠它固定角色。
- **保留人物、物品或直接改原图**。V8.X 和 V9 用 Attachments → [Edit with prompt](https://docs.midjourney.com/hc/en-us/articles/48495453462797-Edit-Model)，最多四张，默认沿用首张编辑图比例。局部改图直接写改动和关键保留项，如 `Replace the umbrella with a folded paper fan. Keep the pose and framing intact. --no umbrella` 用参考人物做新场景时交代该人物在新场景里的位置和动作。V7 借用主体选 [Use subject](https://docs.midjourney.com/hc/en-us/articles/36285124473997-Omni-Reference)，用一张图配文字。

## 交付前检查

每条可直接使用的 Midjourney 提示词都必须以一组非空的 `--no` 负面词结尾，包括简版、底图、改稿和多方案中的每一条。`--ar` 和 `--raw` 按需放在 `--no` 前。清理旧稿中的其他参数及其值，把能表达的视觉意图改为自然语言。需要额外功能时在块外说明网页设置。V7、V8.X、V9 不沿用旧式 `::` 多重提示词权重，改写为主体大小、前后层次或视觉重心。

- [`--ar`](https://docs.midjourney.com/hc/en-us/articles/31894244298125-Aspect-Ratio) 后写正整数宽高比。将 1080×1920 约成 `--ar 9:16`，不承诺像素尺寸。正文不写比例。只想改变人物在画面里的大小时调景别。
- [`--raw`](https://docs.midjourney.com/hc/en-us/articles/32634113811853-Raw) 不带值。写实或需减弱默认风格干预时考虑使用。柔美人设、开放探索可省略。它不保证提升清晰度。
- [`--no`](https://docs.midjourney.com/hc/en-us/articles/32173351982093-No) 优先列出用户明确排除的元素，用英文逗号分隔。未指定时选少量与目标相容的词，如普通无字人设图可用 `--no text, watermark`。正文只写正面描述。合并重复的 `--no`，逐词检查，避免误伤主体、道具、指定文字或待测画风。压缩篇幅时保留 `--no` 和必要排除项。
- 全部参数放在正文后，每项最多一次，双半角连字符前留空格。可按 `--ar 3:2 --raw --no cars, billboards` 排列。参数后不续写正文或句号。最后核对用户要求是否有遗漏，特别是数字、左右、归属和原文。

### 长度与压缩

- 每条最终提示词上限 **4096 字符**。指定更短预算时服从更短者。按[官方说明](https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics)，V8.X 文字提示超过 1024 字符会被缩写，V9 阈值为 4096。明确使用 V8.X 就按 1024 控制。不要为凑长度扩写。
- 长提示词交付前用实际文本计数，包括标点、空格、换行、用户要求的英文标题和参数，不含 Markdown 围栏及块外说明。例：把单条正文作为 Python 字符串 `s`，检查 `len(s)` 和 Windows 换行下的 `len(s.replace("\r\n", "\n").replace("\n", "\r\n"))`，以较大值留余量。没计数时别报精确值。
- 超长先删无关修饰、冗余排除项、重复标题和次要饰物，再合并重复句。保留可见差异、视图数量与边界、正脸约束、身体与发束结构、剪影、材质反光和关键上色句。核对角色名称、左右、数量、配色、道具与尾参后重计。标题如 `[Visual Style]` 仅在要求时加。

## 示例

**清秀女剑客全身设定，竖版，避免文字和水印。** 用发饰和佩剑位置固定人物特征，给脚下留空间。

```text
Full-length character illustration of a young swordswoman with delicate features, black hair tied with a jade pin, pale celadon robes, a sheathed sword at her left hip, relaxed stance, both boots visible with space below, fine ink contours and translucent watercolor washes on warm ivory paper --ar 2:3 --no text, watermark
```

**雨夜咖啡店实拍感，招牌写 MOSS，横版，无路人。** 把文字放在招牌上，只排除行人。

```text
Street photograph of a corner cafe after rain at night, a small green neon sign reading "MOSS" above the entrance, warm window light reflected in wet cobblestones, eye-level view from across the street --ar 16:9 --raw --no pedestrians
```

进一步核对官方指南可查 [Prompt Basics](https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics)、[Art of Prompting](https://docs.midjourney.com/hc/en-us/articles/32835253061645-Art-of-Prompting)、[Text Generation](https://docs.midjourney.com/hc/en-us/articles/32502277092109-Text-Generation) 和 [Parameter List](https://docs.midjourney.com/hc/en-us/articles/32859204029709-Parameter-List)。遇到新版本、特殊比例或功能兼容性问题，先查 [Version](https://docs.midjourney.com/hc/en-us/articles/32199405667853-Version)。
