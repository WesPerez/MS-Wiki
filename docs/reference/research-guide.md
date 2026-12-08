# 检索与来源

适用：本仓库后续维护 · 2026-12-06。先查现有专题与[待核实](pending-verification.md)，再按下列入口核验，不必每次从零建立资料清单。

## 先从哪里找

| 要查什么 | 优先入口 | 核验方式 |
|---|---|---|
| 台服当前规则／改版 | [官网公告](https://maplestory.beanfun.com/main) · [V284](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389) | 保存公告ID、发布日期、区服与原句；活动页不是通用规则 |
| S4／奖励／商店／连接 | [S4 官方](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20382) · [加速成长](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20383) | 逐项核对账号／世界／角色限制与截止日 |
| 角色能力值与装备 | [Nexon TMS Open API](https://openapi.nexon.com/game/maplestorytw) | 确认当前支持字段与更新延迟；API key不要写前端／仓库 |
| 怪物／地图／道具ID | [maplestory.io 版本列表](https://maplestory.io/api/wz) | URL明确区服版本；TWMS256很旧，名称与数值分别取证 |
| 地图怪数与AUT | [MapleMargin](https://maplemargin.com/hunt) | 韩服参考；与台服地形改版和实际击杀互证 |
| 伤害公式／边际收益 | [Grandis Library](https://grandislibrary.com/content/stat-terms) · [MathBro 源码](https://github.com/brendonmay/brendonmay.github.io) | 公式看源码与独立来源；不能把海外默认值当台服 |
| 升级／怪物金币公式 | [StrategyWiki](https://strategywiki.org/wiki/MapleStory/Formulas) | 页面403时用其公开 `w/api.php?action=parse`；保存表版本 |
| 台服经验／职业实测 | [巴哈精华区](https://forum.gamer.com.tw/listG.php?bsn=7650) · [台服星火整理](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1033141&page=1) | 看更新日期、作者修正、楼层与单变量证据 |
| 站位／持续刷图 | [已有实测视频](../pets/grinding-videos.md) · [地图摆球](../grinding/maps-285-plus.md) | 记录区服、职业、地图ID、时间戳、战斗分析；截图不能证明长期无人操作 |
| 物品与Boss交叉资料 | [MapleStory Wiki](https://maplestorywiki.net/) | 海外名称／阶段／难度可能不同，页面受阻就明确未读到 |

## 当前来源的使用边界

- [TMS284 第三方资料库](https://mxd.dvg.cn/)请求必须带 `region=TMS&v=284`。只采用实际核对的字段；道具提示图可能来自 CMS，掉落工具仍标 TMS260，现代 BOSS HP 有占位值，页面版本标签不能认证这些字段。
- [2026台服 BOSS 总表](https://docs.google.com/spreadsheets/d/10uivwMBqQac4koV5_Ub9OHBEMZIW2fgOhbkdp89os_s/edit)记录具体分页及单元格。表内含历史／未来首领与尚未生效的结晶价，逐字段对照官方生效日。
- [公开台服 API 代理](https://msapi.misaka-site.co/)为第三方转发；本人技能和传授技能分开，缓存日期不能当改版日期。
- 名称、基础值、效果描述、掉落关系和图片各自记录来源；旧图片可证明外观，不能证明现行效果。完整核查范围见[本轮记录](current-audit.md)。

## 可复用的精确入口

```text
maplestory.io/api/{区服}/{版本}/mob/{ID}
maplestory.io/api/{区服}/{版本}/map/{ID}
例：api/GMS/270/mob/8645123（Lv260 黑色太阳步兵）
例：api/GMS/270/map/410013711（机器人仓库2）

strategywiki.org/w/api.php?action=parse&page=MapleStory/Formulas&prop=wikitext&format=json
strategywiki.org/w/api.php?action=parse&page=MapleStory/EXP_and_Pet_Closeness&prop=wikitext&format=json

open.api.nexon.com/maplestorytw/v1/id?character_name=...
open.api.nexon.com/maplestorytw/v1/character/stat?ocid=...
open.api.nexon.com/maplestorytw/v1/character/item-equipment?ocid=...
```

官方 API 须用 `x-nxopen-api-key`，先读官方文档；以上路径由 [TMS SDK](https://github.com/SpiralMoon/maplestory.openapi)交叉核验，当前 Wiki 尚未用真实角色密钥验收导入。`item_total_option`不能假定已包含所有潜能百分比。

## 历史会话的使用方式

本轮回看了归档会话「枫之谷资料」（`01a223c1-973f-7c82-bac3-4fb0aa0640f8`）和「查找五只P宠刷图视频」（`01a2372d-eb35-7da2-a527-5c0759121b41`），以及建库会话。已存在的宠物、里程、星火、Link、S4与285+地图专题继续复用，不把聊天原文整批当事实导入。

历史答复中有过已被后续纠正的结论，例如宠物共享不必每次搬商城、共享栏与永久登记不同、死亡不应沿用旧版清Buff说法。**优先看用户纠正后的最终结论，再回到对应一手来源**。已归档不代表都核实正确。

## 新增数值的最低记录

每一组数据注明：区服、版本或日期、来源URL、单位、统计口径、是否官方／客户端档／社区／实测。BOSS血量要写阶段合计还是单条血，掉落要区分直掉、碎片换装、随机箱、个人／队伍共用。经验表要区分「升下一级」与「累计」。

有当前台服原文时优先裁决，并同步移除已解决的正文与待核实冲突；确实无法裁决才保留差异与证据缺口；受阻页面不得只引用搜索摘要装作读过。优先找官方＋可读取数据／源码＋独立实测三类证据，来源不限于本页。

截图资产保留作者标记并只引用必要范围；重要图中文字同步写入正文。数据 JSON供工具读取，Markdown保留搜索可命中的表与关键条件。OCR在浏览器本地运行，模型与第三方许可证见 `docs/assets/vendor/paddle/sources.json`。


## 普通练级怪枚举与截图维护

260+怪物使用 `mob` 全量列表筛选 `level >= 260 && !isBoss`，逐个读取详情的 HP、EXP、`foundAt`，再和正常野外地图交叉。保留所有怪物ID、地图数组及排除原因；用TWMS同ID对照中文名，缺现行证据时明确标中文暂译。当前GMS270快照为277候选、71纳入、206排除、187张关联地图；更新时重新枚举，不把旧34种代表怪当完整清单。

2026-12-06名称复核后，33种保留旧台服同ID名、36种采用台服社区对应名、2种Lv299克罗诺斯名仍待核实。社区[公开表格](https://docs.google.com/spreadsheets/d/11PZPI3yqieRJJum_-h9l3a4RujxcmJhpyc1bNJreuy8/edit)需逐行核对等级、HP、EXP和地图组，记录单元格与[原帖](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1037900)；不同格式的同作者表格只算一个来源。该表Lv298强化型兵器机器人行的公式等级误写293，故只取可对应名称，不导入数值和计算公式。繁体原名、旧名和证据级别写入JSON，暂译地图不能由「春天1」「下层1」等简称猜定ID。

每怪金币独立记录 `6L/9L/7.5L` 袋额范围与均值，基础60%下每怪期望为`4.5L`，全部标海外公式估算。`mesosReference.byLevel`保留260–299逐级金额；数据与可搜索文字表用 `node scripts/render-reference-data.mjs` 同步，均值保留小数，不能把每袋均值当每只保证获得。

BOSS另核「是否现行可挑战」，不能从历史HP、还在流通的装备或缺席单份更新公告推定。<span data-ms-boss="培罗德"></span>培罗德保留TWMS256同ID写法「培羅德」及别名，四难度单列历史；停开日期已由[官方V278](https://maplestory.beanfun.com/bulletin?bid=78775)确认是2026-04-08。希拉奖励按旧台服同ID改回「附魔」系列，不能套GMS的Necromancer中文直译。角色／BOSS改名时不批量改同字道具，例如BOSS现名「<span data-ms-boss="粉豆"></span>粉豆」不表示旧物品「<span data-ms-item="混沌皮卡啾帽"></span>混沌皮卡啾帽」也要改。

识图验证分别覆盖准确转写、实际OCR、界面确认回填。台服「套用中的数值」是汇总块；下方来源不重复相加。装备括号是分项，潜能和附潜另加；套装侧栏需要排除。照片平均置信度不能充当字段准确率。用户截图只做本地验收，不将账号画面作为公开站点资产提交。
