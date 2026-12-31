# 装备、词条与配装查询

按需读取「识别实物」「选择部位」「读取动态词缀表」「词条如何生效」「获取和交易」。

## 识别实物

- 从截图或复制文本分出稀有度、物品类别、基底名、专名、品质类型、物等、需求、插槽和特殊状态。黄装随机名字通常不能用于定位底材。辨认不清的数值标为未知。要区分复合或合并显示时，优先用玩家给的高级说明，缺失时再请玩家在 PC 悬停按 Alt 截图或 Ctrl+C 复制。
- 用[物品目录](https://poe2db.tw/cn/Items)进入具体底材页，核对基础武器伤害、攻击频率、基础暴击、护甲/闪避/能盾、精魂、穿戴需求、固有技能与基底词缀。分开记录装备顶端面板、基底、显式前后缀、涂油/附魔、镶嵌与腐化效果。先还原未加成值再对照档位，无法唯一反解时给可能组合。
- 参照[稀有度](https://poe2db.tw/cn/Item_Rarity)和[允许数量改动](https://poe2db.tw/cn/Changes_to_Allowed_Modifier_Count)。普通蓝装通常一前一后、黄装三前三后。核对具体物品例外，珠宝、药剂、咒符、遗物、传奇分别查。工艺、分裂、渎灵等描述某条词缀的来源或状态，不能额外再计一次。按组拆分复合词缀，一条可有多个效果，多条也可合成一行。
- [物品等级](https://poe2db.tw/cn/Item_Level)影响可生成档位。分清物等、穿戴等级、区域或掉落等级、词缀等级、T 级、未鉴定掉落阶级、档内掷值。常规 T1 为同系列最高档，对照完整系列确认序号，不能只给当前物等可见的行重新排序。

## 选择部位

以[词缀索引](https://poe2db.tw/cn/Modifiers)实链为准。以下快速入口也给出脚本的 Page，取网址最后一段并去掉锚点。数据库中有栏目不代表当季开放。

| 部位 | 常用入口与选择方法 |
| --- | --- |
| 武器 | [弓](https://poe2db.tw/cn/Bows#ModifiersCalc)、[战弩](https://poe2db.tw/cn/Crossbows#ModifiersCalc)、[法杖](https://poe2db.tw/cn/Wands#ModifiersCalc)、[长杖](https://poe2db.tw/cn/Staves#ModifiersCalc)、[权杖](https://poe2db.tw/cn/Sceptres#ModifiersCalc)、[节杖](https://poe2db.tw/cn/Quarterstaves#ModifiersCalc)、[战矛](https://poe2db.tw/cn/Spears#ModifiersCalc)、[魔符](https://poe2db.tw/cn/Talismans#ModifiersCalc)。剑、斧、锤等从索引按单双手和具体类别选。 |
| 副手 | [箭袋](https://poe2db.tw/cn/Quivers#ModifiersCalc)、[法器](https://poe2db.tw/cn/Foci#ModifiersCalc)、[塔盾](https://poe2db.tw/cn/Tower_Shields#ModifiersCalc)、[圆盾](https://poe2db.tw/cn/Targes#ModifiersCalc)、[轻盾](https://poe2db.tw/cn/Bucklers#ModifiersCalc)、[纹章盾](https://poe2db.tw/cn/Crest_Shields#ModifiersCalc)。 |
| 防具 | [力量鞋](https://poe2db.tw/cn/Boots_str#ModifiersCalc)、[敏捷手套](https://poe2db.tw/cn/Gloves_dex#ModifiersCalc)、[智慧头盔](https://poe2db.tw/cn/Helmets_int#ModifiersCalc)、[力敏胸甲](https://poe2db.tw/cn/Body_Armours_str_dex#ModifiersCalc)仅为路径示例。根据基底原生属性要求和防御类型选 str、dex、int 或混合页，不能按职业或装备附加属性选。 |
| 饰品 | [戒指](https://poe2db.tw/cn/Rings#ModifiersCalc)、[项链](https://poe2db.tw/cn/Amulets#ModifiersCalc)、[腰带](https://poe2db.tw/cn/Belts#ModifiersCalc)。基底和显式同名加成分开核算，注意催化剂。 |
| 其他 | [珠宝](https://poe2db.tw/cn/Jewels)按颜色、失落变体选池，检查半径、限量与分配条件。[生命药剂](https://poe2db.tw/cn/Life_Flasks#ModifiersCalc)、[魔力药剂](https://poe2db.tw/cn/Mana_Flasks#ModifiersCalc)、[咒符](https://poe2db.tw/cn/Charms#ModifiersCalc)查充能、触发、持续与消耗。遗物、引路石和石板另走索引内对应的物品域。 |

## 读取动态词缀表

网页提取器有时仅显示传奇清单、腐化表或空表头。先核对 Modifiers Calc 的类别、来源池、等级筛选与具体行。Windows 可用下方 PowerShell 直接请求一个公开页面，解析内嵌 ModsView JSON，输出对象，不写缓存。用本技能实际目录替换示例的 $skillRoot，勿使用当前项目目录猜路径。

```powershell
$tool = Join-Path $skillRoot 'scripts/query-mods.ps1'
$result = & $tool -Page Boots_str -Search '移动速度' -Pool '*'
$result.Url
$result.Pools
$result.Rows | Format-Table Pool,Side,Level,Name,Effect,Families,Weight -AutoSize -Wrap
$bow = & $tool -Page Bows -Locale us
$bow.Rows | Where-Object { $_.Families -eq 'LocalPhysicalDamagePercent' } | Sort-Object Level
```

- Page 从站内链接取，Locale 用 cn、tw 或 us。默认单查 normal。未知来源先用 -Pool '*' 和短语查看候选，再分池查询。Search 匹配名称、效果、分组和内部标签的连续子串。没有匹配时去掉数字与标点，检查部位和语种。计算分母需取整池，省略 Search。
- Rows 中 Level 为原始词缀等级，Side 使用页面语言，缺失时回查原始说明。Families 是 ModFamilyList，多个组用逗号分隔，逐一精确求交。Tags 来自 fossil_no，是查找线索，定向工艺须核验物品描述和实际可用标签。Weight 来自 DropChance，不能直接当成百分比或物品掉率。尤其要查证 0、1 和缺失值。
- SpawnTags 来自 spawn_no，保留生成条件标签顺序。它同时可能包含允许和排除条件，不能直接当作允许列表。将目标行与具体底材页的 Tags 对照。例如[凋零法杖](https://poe2db.tw/cn/Withered_Wand)与[灼热法杖](https://poe2db.tw/cn/Searing_Wand)的排除标签不同。查火焰法术等级时核对该词缀行和底材上的 `no_fire_spell_mods`，不能因为法杖总表中出现就断言任意法杖都能出，也不要把限制推到所有火焰词。
- 脚本只列站点记录，不判断当前可掉落性、T 序、装备状态和工艺可用性。若站点结构改变或无脚本环境，用正常浏览器打开对应表，展开条目或只读解析页面中 new ModsView 的 JSON，保留 type 与 Type 两个键，勿执行抓到的代码。受访问限制时只报告能够核实的部分。

## 词条如何生效

1. **先读限定语**。抓主体（你、持有者、盟友、[召唤生物](https://poe2db.tw/cn/Minions)、敌人），再读来源、对象、距离、武器组、触发事件、阈值、持续、内置冷却、上限与叠层。区分攻击和法术、[击中](https://poe2db.tw/cn/Hit)和持续伤害、击中和击杀、造成和承受、[暴击](https://poe2db.tw/cn/Critical_hit)与[异常状态](https://poe2db.tw/cn/Ailment)。遇到“视为”“改为”“无法”先检查覆盖关系。
2. **再看适用范围**。本地词缀先改变这件物品的面板。对照基底与实物面板验证，不能仅靠词条所在部位判定。全局效果仍受条件限制。装备提供的固有技能与同名宝石分别核对等级、标签和可用辅助，查[技能宝石](https://poe2db.tw/cn/Skill_Gems)、[辅助](https://poe2db.tw/cn/Support_Gems)、[天赋树](https://poe2db.tw/cn/passive-skill-tree/)及[升华](https://poe2db.tw/cn/Ascendancy_class)。
3. **按实际计算层比较**。同一基数上适用的提高/降低先加减，独立总增/总降通常相乘。区分基础值、额外点数、百分点、相对增幅、[伤害转换](https://poe2db.tw/cn/Damage_conversion)和额外获得。不要重复乘进面板已有的局部属性与品质。武器物理面板 DPS 可算 (最小物伤 + 最大物伤) ÷ 2 × 每秒攻击次数，区分单击、每秒与实际技能循环。防御核对[护甲](https://poe2db.tw/cn/Armour)、[抗性](https://poe2db.tw/cn/Resistance)、[能量护盾](https://poe2db.tw/cn/Energy_shield)等机制，标明伤害类型和假设击中量。比较换装时同时检查属性需求、抗性缺口、资源维持和条件覆盖率。
4. **分清额外来源**。查[品质](https://poe2db.tw/cn/Quality)、[催化剂](https://poe2db.tw/cn/Catalysts)、[增幅器](https://poe2db.tw/cn/Augment)、[符文](https://poe2db.tw/cn/Rune)、[灵核](https://poe2db.tw/cn/Soul_Core)。按插入部位匹配效果，核实普通/羁绊、插槽限制、替换代价。项链涂油由[核心天赋](https://poe2db.tw/cn/Notable)回查[液化情感](https://poe2db.tw/cn/Liquid_Emotions)材料顺序与重复项。

## 获取和交易

- 传奇或特殊基底从[传奇总表](https://poe2db.tw/cn/Unique_item)或具体底材详情核对变量、变体、获取限制、专属机制与版本。沿 Dropped by 和首领战利品双向查证，例如[信念的棱镜](https://poe2db.tw/cn/Prism_of_Belief)与[灰烬仲裁官](https://poe2db.tw/cn/The_Arbiter_of_Ash)。有配方时对照[重铸台](https://poe2db.tw/cn/Reforging_Bench)及底材备注。没列专属来源不能推断全域掉落、掉率或能用机会石。
- 估价时将确认过的物品名、底材、关键数值和状态转换成[市集筛选条件](trade.md)，核对实时挂单。区分总属性与显式词缀，避免把符文、品质加成重复计价。
