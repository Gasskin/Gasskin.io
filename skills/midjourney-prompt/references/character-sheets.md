# 游戏角色设定图与母版

## 选用哪种画面

- **按母版、继续这个系列、三渲二格斗游戏人设**。以本页完整英文案例为底稿。蓝白女剑士是原始参照，下方的白蛾刺客是用户实际比较后认可的局部替换版。它保留了开场和技法，同时适合 4096 字符内交付。用户贴出新的满意原文时以新原文优先。
- **只要人物设计**。仅写人物、服装和指定装备。若要求去掉原图的摄影风格，沿用人物要素即可。只要画风时提取可迁移的技法，去掉人名、身份、年龄、专属配色、武器和构图。要求“画面设定”时可保留布局与渲染。要求原文摘录时不要悄悄改写。
- **手绘厚涂感三渲二**。本系列默认沿用白蛾刺客的布局与段落顺序，按文末 V4 替换画法。霜蓝剑士用作发束、衣料和材质参考，五官采用简洁的日式动漫画法。用户指定其他画法时以当次要求为准。
- **普通立绘、单张头像、风景、商品或其他画风**。按要求组织，不自动带入格斗游戏风、白底、多视图或下例的角色细节。

## 局部替换方法

复制下方英文，依次替换，保留仍然适用的句子和段落顺序。画面类型与风格在开头，视图布局紧跟其后，人物与装备居中，具体渲染方法收尾。用户反馈这一整套组合更好，不能据此推断首句有固定权重、标题会降低质量或某个排除词必然有害。

1. **先确定交付物**。首句替换身份。第二段同步替换每个视图真正能看到的东西。正背等高，脚底对齐，双脚入画。写清武器数量、朝向、开合、是否出鞘与左右关系。动作不能遮挡要展示的部位。
2. **给角色可辨认的脸**。用脸型长短、眼形、上眼睑角度、眉眼间距、嘴角和姿态区分年龄与性格。成熟角色可以用修长脸型、微垂眼睑和沉稳目光。正面肖像与全身沿用同一组五官比例和简化程度。额发让开双眼，镜片保持通透，反光收在镜框边缘。
3. **区分发型、体积与上色**。先写发长、分缝和发饰位置，再写发束厚度、走向与收尖，最后保留分段高光和阴影形状。三个层次分别控制不同细节。
4. **设计剪影**。先定大轮廓与剪裁，再选一项标志图案，重复在发饰、衣装或武器上。白蛾的翅脉同时出现在披风和双刃。改成翠绿铁扇时可让鹤翼横跨扇面，并在和服袖缘复现。不要默认所有角色都有长刀、长外套或盔甲。
5. **保留适用的绘制方法**。先选定画法，再按材质替换对应分句，例如丝绸用宽亮面，金属用窄亮棱。保留线条粗细、遮挡、色阶、发束和衣料厚度的画法。结尾主色与衣服、头发、武器逐一对应。
6. **清掉旧设定残留**。从首句、背面、武器栏、人设到末段配色通读。改年龄、性别、种族、发长或武器时，代词、轮廓、附属物及配色一起检查。不能留下编辑占位符。复用时把最终英文单独交付。

### 视图变体

- 本系列完整武装版默认 `正面全身｜背面全身｜武器｜严格正面大头照`。横向白底，常用结尾为 `--ar 16:9 --no text, watermark`。每条成稿保留一组 `--no`，按当前人设调整排除项。
- 本项目说“三视图”且延续此前习惯时，使用 `正面全身｜背面全身｜严格正面大头照`。整段删除武器栏，修正总数、序号和道具残留。若用户指定正侧背，以其指定顺序为准。例句如下。

```text
Three views of the same character arranged left to right on seamless white. A full-length front view and a straight rear view at the same scale, feet aligned and entirely visible. On the right, a large strictly frontal head-and-shoulders portrait at eye level, head upright, both eyes equally visible, direct gaze, nose and chin centered, full crown and shoulders in frame. --ar 16:9 --no text, watermark
```

- 只要大头照时，首句改为单幅肖像，删掉所有其他视图、全身裁切和画外服饰。保留五官、头发、领肩与适用的光影。耳朵、帽子等需要完整露出时写清最高点。若用户强调“最右边那张要正面”则只改第四栏，不丢整张设定图。
- 多栏持续错位时，用干净的同构图参考。若人物已经定稿，可另用编辑图分别生成背面和正面头像，再排版。不要保证一次成图绝对同脸或精确分栏。

## 可直接复用的完整示例 · 白蛾刺客

按 LF 换行计 4065 字符，含末尾参数，不含代码围栏与末尾空行。替换后重新计数。三视图和画风片段嵌入母版时，统一把参数移至全文末尾并合并排除项。

```text
A professional anime fighting game character design sheet featuring an original young female assassin, Guilty Gear Strive inspired 3D cel-shaded anime game CG, Arc System Works visual aesthetics, substantial three-dimensional sculptural forms with the precision and expressive beauty of meticulously hand-drawn Japanese animation.

Four distinct views arranged horizontally from left to right on a seamless pure white background. First section, a full-body straight-on front view, standing in a poised neutral stance, arms relaxed at her sides, entire figure visible from head to boots. Second section, a full-body straight-on rear view of the same character at matching scale, clearly displaying her side braid, wing-shaped cape and twin dagger sheaths. Third section, an isolated weapon display showing two crescent daggers side by side, tips up, blades curving outward in mirror symmetry to form the silhouette of a white moth. Fourth section, a large strictly frontal head and shoulders portrait, perfectly centered symmetrical facial composition, both eyes equally visible, direct eye contact, head held upright, nose and chin aligned with the central vertical axis, eye-level camera, entire head visible from the crown to the shoulders.

A 19-year-old East Asian female assassin with a deceptively gentle expression and a watchful gaze. Petite athletic build, narrow waist, graceful limbs and relaxed shoulders. A delicate heart-shaped face, softly tapered jawline, almond-shaped rose eyes, slightly lowered upper eyelids, fine arched brows, a small straight nose, soft pink lips curved into a faint smile and a tiny beauty mark beneath her right eye.

A chin-length cherry blossom pink bob with deeper rose tips, long curved side locks, wispy parted bangs and a single thin braid falling to her left collarbone. A white moth hairpin with rose gold filigree above her left temple. Thick sculpted hair sections with clean directional flow, sharp tapered ends and restrained segmented pink highlights.

An ivory-white assassin uniform combining traditional Japanese shinobi attire with elegant military tailoring. A fitted crossover jacket with a high folded collar, pale pink lining, detached sleeves tapering into black leather wrist wraps, a wide white obi fastened with a rose gold moth clasp. A short shoulder cape splitting into two translucent wing-shaped panels with fine silver veins. Layered white skirt panels over charcoal combat shorts, slim dagger sheaths strapped to her outer thighs and white split-toe boots with dark soles. A light, tapered silhouette, controlled asymmetry, sharp tailoring and restrained ornamental details.

Twin crescent daggers with polished silver blades, narrow blush-pink cutting edges, sculpted rose gold wing guards, white lacquered grips and small rose quartz pommels. Fine engraved veins echo the pattern of her cape.

Sophisticated hand-authored anime cel shading, strong dimensional anatomy, clearly constructed volumes, crisp angular transitions, powerful silhouette design. Refined variable-weight outlines, precise thin internal structural lines, heavier accents at overlapping forms, delicate contours along illuminated edges.

Broad solid base colors, one dominant hard-edged shadow layer and selective deep shadow accents. Carefully designed geometric shadow shapes, angular wedges and irregular polygonal shadow planes. Precise facial shadows beneath the bangs, upper eyelids, nose, jawline and neck. Sculptural hair masses with broad segmented highlights and sharply defined shadow shapes.

Powerful angular fabric folds, visible garment thickness, broad clean textile color planes, controlled leather highlights, sharply faceted metallic surfaces with narrow bright edges. Predominantly ivory white with cherry blossom pink, charcoal black and rose gold accents, cool blue-violet shadows, selective reflected light, exceptional material separation, high-end Japanese fighting game character production artwork, consistent facial identity and costume design across all views --ar 16:9 --no text, watermark
```

## 手绘厚涂感三渲二

**简洁日式动漫五官，发束与服装保留手绘厚涂感**。用扎实的三维结构和大块明暗撑起体积，靠局部叠色、断笔与边缘虚实保留手绘感，减弱光滑的建模感。写给 Midjourney 时将风格名展开为下方英文技法。角色、服饰、配色和版式可自由替换。

调用示例：「用手绘厚涂感三渲二重做哥特修女审讯官，保留金丝单片眼镜、双色头纱、巨剑和四视图。」

### 画法检查

- **面部**。上眼线清晰，虹膜分色块，留小块高光。鼻子用一个小三角阴影或短线，闭口用一条细线。面颊平整，脸上用大块硬边明暗。放大头像时细化眼神和发束，避免增加写实眼窝、鼻翼、湿润厚唇或皮肤纹理。
- **头发与线条**。用厚发束建立体积，亮面拆成断续的笔刷色块。发尾和外轮廓加入少量细线与飞发。结构交界加重，局部线稿被叠色盖住，保留短排线。
- **衣褶与投影**。肩部留大面，肘弯和袖口集中挤压褶，腰带处画受力折痕，下摆用长切面。把三角、楔形的次级灰面切进大片主阴影，叠少量笔触，最深色留在布层接触处。用亮边和内侧暗缝交代翻折厚度。
- **材质**。布料用宽整的明暗面，皮革用有方向的反光，金属在少数棱角上紧邻深灰点亮。让锐边、软边、断边和融入暗部的边缘同时存在，避免全身同样光滑或同样粗糙。

### 参考图特征

看图时先缩小看轮廓、明暗与画面面积，再放大看眼唇、发际线、袖口和扣件。分别记录画面能看到的特征和你推测的绘制方法。原图的个人服饰、肤色和道具不必传给新角色。

白发红瞳参考图提供眼部色块、极简鼻口与面部分光的画法，发色、瞳色、年龄与发饰按当前角色设计。霜蓝剑士图的黑发冷色反射呈断笔，白袖呈暖白与灰橄榄色楔形，金属只点亮少数棱角。复刻原图构图时用浅冷灰蓝渐白背景，双脚带向右投影，右侧大肖像约占四成宽，肩略侧、脸朝观者、额发遮一眼。用户要求严格正脸时，以双眼可见、头部摆正取代该姿态。

### 完整风格原文 · V4

首句保留作品类型和角色身份，接下方第一段，再写视图和人设。把第二、三段融入人物面部描写，最后四段替换原渲染段。同步清理旧稿开场和人设里的 `semi-realistic`、`painterly modeling around the eyes and lips` 等冲突描述。保留目标配色与视图一致性要求。合并后检查 4096 字符上限。

```text
Guilty Gear Strive inspired Japanese anime fighting game aesthetics, Arc System Works visual influence, highly stylized Japanese anime character art combining simplified anime facial design with dimensional cel shading and expressive hand-painted craftsmanship.

Distinctively Japanese anime facial proportions, clean simplified facial anatomy, smooth cheeks, delicate jawline and clearly defined facial silhouettes. Expressive stylized anime eyes with strong upper eyelid lines, graphic eyelashes, layered iris color shapes and small controlled catchlights. A minimalist nose indicated by a tiny angular shadow, a small mouth drawn with a single delicate line and a subtle shadow beneath it.

Broad clean facial color planes, simple graphic cel-shaded facial shadows, carefully designed angular light and shadow separation, minimal facial surface details, consistent stylized anime facial features across all views.

Strong dimensional body structure, clearly constructed volumes and powerful silhouettes. Expressive variable-weight ink contours, fine tapered structural lines, subtle overlapping sketch strokes, sparse directional hatching and selectively painted-over edges.

Thick directional hair clusters with sharp tapered ends, broad sculptural hair planes, irregular broken brush-shaped highlights, layered reflected colors and delicate individual flyaway strands.

Expressive hand-painted fabric rendering, powerful angular folds, triangular shadow wedges, carefully designed tension wrinkles, broad faceted textile planes, visible garment thickness and layered overlapping edges. Broad hard-edged shadow masses enriched with secondary painted planes, intermediate color patches and subtle ink hatching inside compressed folds.

Controlled leather reflections, sharply faceted metallic surfaces with concentrated bright edges, sophisticated warm and cool color relationships, selective rim lighting and carefully balanced detail density. Premium Japanese anime game character artwork with simplified graphic faces, richly painted hair, clothing and accessories.
```

### 精简版

人设较长时用下段代替完整风格。首句放开头，第二句融入面部描写，其余放在结尾。配色与光向按当前角色调整。

```text
Stylized Japanese anime game character art with consistent simplified facial features in full-length views and close-ups. Crisp upper eyelid lines, layered iris shapes, a tiny angular nose shadow, a single fine line for the mouth, smooth cheeks and broad flat cel shadows. Dimensional anatomy, tapered ink contours and richly hand-painted hair and clothing. Thick hair locks with broken brush highlights, angular fabric folds with layered shadow wedges, sparse hatching in deep creases, controlled leather reflections and sharp silver glints on metal edges.
```
