// Render searchable Markdown from versioned research snapshots; do not invent missing values.
import {readFile,writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
const C=createRequire(import.meta.url)("../docs/assets/calculator-core.js");
const root=new URL("../",import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root),"utf8"));
const fmt=n=>Number(n).toLocaleString("zh-CN",{maximumFractionDigits:1});
const unit=n=>n>=1e12?`${Number((n/1e12).toPrecision(3))} 兆`:n>=1e8?`${Number((n/1e8).toPrecision(3))} 亿`:fmt(n);
const levels=await read("docs/assets/data/levels.json");
let monsters=`# 260+ 怪物\n\n适用：台服选图参考 · 2026-12-05。数值为 **GMS270 海外快照**，不是台服 V284 官方现行表。已枚举 ${levels.monsters.length} 种普通练级怪、${levels.coverage.mapCount} 张关联地图；包含格兰蒂斯63种与利曼8种。\n\n## 查询\n\n<div data-ms-tool="monsters"></div>\n\n在[经验与枫币计算器](exp-meso.md)点“选择怪物”，可同时填入基础经验与平均每袋金币。这里的金币是海外公式估算：**每袋6L～9L，均值7.5L；基础60%掉袋时，每只怪期望4.5L**，不代表每只保证掉该金额。未含枫币加成、等级差与漏捡。\n\n## 范围与中文名称\n\n从全量12,160条怪物记录筛出277个260+非BOSS候选，逐条核对经验及普通地图，排除206条剧情、活动、召唤、无练级地图或零经验变体。原表34种已全部保留，新增37种。此范围不等于台服现行完整客户端；地图地形和怪物配置仍须在台服确认。\n\n36种名称有旧台服 TWMS256 同ID依据；其余35种使用**中文暂译**并保留英文检索名。暂译不是台服正式名称。\n\n## 怪物与金币文字表\n\n`;
for(const region of [...new Set(levels.monsters.map(m=>m.region))]){
  monsters+=`### ${region}\n\n| 等级／怪物 | HP | 基础经验 | 基础每袋枫币：范围／均值 |\n|---|---:|---:|---:|\n`;
  for(const m of levels.monsters.filter(m=>m.region===region))monsters+=`| Lv.${m.level} [${m.name}](https://maplestory.io/api/GMS/270/mob/${m.id})${m.nameStatus==='provisional-zh'?'〔暂译〕':''} | ${fmt(m.hp)} | ${fmt(m.exp)} | ${fmt(m.baseMesoMin)}～${fmt(m.baseMesoMax)}／${fmt(m.baseMesoAverage)} |\n`;
  monsters+="\n";
  monsters+=`???+ note "${region}地图与检索名"\n`;
  for(const m of levels.monsters.filter(m=>m.region===region))monsters+=`    - ${m.name}（${m.english}，ID ${m.id}）：${m.mapNames.map(map=>`[${map.name}${map.nameStatus==='provisional-zh'?'〔暂译〕':''}](https://maplestory.io/api/GMS/270/map/${map.id})`).join('、')}。\n`;
  monsters+="\n";
}
monsters+=`## 来源与维护\n\n- [GMS270 全量怪物](https://maplestory.io/api/GMS/270/mob) · [地图列表](https://maplestory.io/api/GMS/270/map) · [版本列表](https://maplestory.io/api/wz)。\n- [金币基础公式](https://strategywiki.org/wiki/MapleStory/Formulas#Meso_Drop)：91级以上、非Reboot、未套用枫币加成的海外社区模型。\n- [台服 V284 官方改版](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389) · [完整数据、排除记录与来源](../assets/data/levels.json) · [资料检索指引](../reference/research-guide.md)。\n`;
await writeFile(new URL("docs/grinding/monsters-260-plus.md",root),monsters);
const expPath=new URL("docs/grinding/exp-meso.md",root);
const expPage=await readFile(expPath,"utf8");
const expText=`<!-- exp-reference-start -->\n\n???+ note "260–299 升级经验文字表（海外 New Age 参考，可搜索）"\n    | 当前等级 | 升到下一级所需经验 |\n    |---|---:|\n${levels.experience.map(row=>`    | ${row.level} → ${row.level+1} | ${fmt(row.next)} |`).join("\n")}\n\n<!-- exp-reference-end -->`;
await writeFile(expPath,expPage.replace(/<!-- exp-reference-start -->[\s\S]*?<!-- exp-reference-end -->/,expText));
const bosses=await read("docs/assets/data/bosses.json");
let doc=`# BOSS 图鉴\n\n适用：台服电脑版 · V284 · 2026-12-05 核验。按难度列主要奖励和血量口径；可搜索 BOSS、难度、道具。\n\n## 先看结论\n\n- **V284 大量 BOSS 降血并改为20分钟限时。** 下列“约”是历史基准乘官方近似降幅；没有当前客户端精确值的条目显示待核实，旧值只作参考。\n- “进度分”取 S4 官方单人任务点数，作为由低到高的阶段参考。同分不分绝对先后，职业、机制、装备、AUT和组队会改变实际难度。没有S4分数的每日／新王单独列出。\n- 奖励是代表性装备／兑换材料，**并非完整掉落清单或必掉承诺**；个人／队伍共享、箱子／直掉、碎片兑换与概率尚未逐件核实。旧掉落来源为2024台服资料，新王另标海外版本。\n- 简单西格诺斯已删除；困难希拉、混沌粉豆、普通西格诺斯调整为每日王。结晶新价自2026-12-03起，黑魔法师延至2027-01-01。\n\n## 查询\n\n<div data-ms-tool="bosses"></div>\n\n## 数值与奖励文字表\n\n浏览器工具之外保留可被全站搜索命中的文字。阶段HP与备注见每王展开；“历史”不代表现版HP。\n\n`;
const rows=[...bosses.rows].sort(C.bossOrder);
let previousGroup;
for(const b of rows){
  const group=C.bossGroup(b);
  if(group!==previousGroup){doc+=`## ${["每日起步","S4 单人进度（官方任务分从低到高）","其他周／月与高阶王（历史血量参考顺序）","已预告（尚未开放）"][group]}\n\n`;previousGroup=group;}
  const label=`${b.boss} · ${b.difficulty}`;
  const hp=b.currentHpEstimate?`现版研究估算约 **${unit(b.currentHpEstimate)}**（历史基准 ${unit(b.historicalHp)}；官方降幅 ${b.currentHpReductionPercent}%）`:`现版 **待核实**${b.historicalHp?`；历史参考 ${unit(b.historicalHp)}`:""}`;
  doc+=`### ${label}\n\n${b.s4?`**进度分 ${b.s4.points}** · `:""}${b.period||"重置待核实"}${b.timeLimitMinutes?` · 限时 ${b.timeLimitMinutes} 分钟`:""}。${hp}。\n\n主要奖励：${b.representativeDrops?.join("、")||"待核实"}。\n\n`;
  if(b.aliases?.length)doc+=`旧资料／检索别名：${b.aliases.join("、")}。\n\n`;
  if(b.crystalMeso)doc+=`结晶价格参考：**${fmt(b.crystalMeso)} 枫币**（生效 ${b.crystalEffectiveFrom}；个人实际收入另看队伍分摊／当期规则）。\n\n`;
  if(b.phaseReference?.length||b.caveats?.length){doc+=`???+ note "阶段与口径"\n`;
    for(const p of b.phaseReference||[])doc+=`    - ${p.name||"阶段"}：历史 HP ${p.hpText||fmt(p.hp)}${p.level?`，Lv.${p.level}`:""}${p.defense?`，防御 ${p.defense}`:""}。\n`;
    for(const note of b.caveats||[])doc+=`    - ${note}\n`;doc+="\n";}
  doc+=`${(b.sources||[]).map((s,i)=>`[来源${i+1}](${s})`).join(" · ")}\n\n`;
}
doc+=`## 新版血量缺口\n\n咖凌阶段／共享血量口径、普通赛莲历史基准冲突均未强行估算。官方台服写“简单拉图斯降低31.3%”，韩服对应更新写混沌，保留矛盾，等待台服更正／客户端证据。已预告新王与海外新难度不当作台服今天已开放。\n\n[台服 V284 官方降血／结晶表](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389) · [S4 官方任务顺序](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20382) · [原始数据与完整版本说明](../assets/data/bosses.json) · [待核实清单](../reference/pending-verification.md)。\n`;
const mark="## 数值与奖励文字表";doc=doc.replace(mark,'<div class="ms-reference" markdown="1" tabindex="0" aria-label="BOSS文字参考">\n\n'+mark)+"\n</div>\n";
await writeFile(new URL("docs/combat/bosses.md",root),doc);
console.log(`Rendered ${levels.monsters.length} monsters and ${bosses.rows.length} boss difficulties`);
