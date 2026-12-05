// Render searchable Markdown from versioned research snapshots; do not invent missing values.
import {readFile,writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
const C=createRequire(import.meta.url)("../docs/assets/calculator-core.js");
const root=new URL("../",import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root),"utf8"));
const fmt=n=>Number(n).toLocaleString("zh-CN",{maximumFractionDigits:0});
const unit=n=>n>=1e12?`${Number((n/1e12).toPrecision(3))} 兆`:n>=1e8?`${Number((n/1e8).toPrecision(3))} 亿`:fmt(n);
const levels=await read("docs/assets/data/levels.json");
let monsters=`# 260+ 怪物\n\n适用：台服练级选图参考 · 2026-12-05 核验。**数值来自 GMS270，旧台服 TWMS256 仅用于可核实名称；不是台服 V284 官方现行数值表。** 未取得台服新名称的条目保留英文，避免编造译名。\n\n## 先看结论\n\n先确认 AUT 和能否秒怪，再用实际击杀／小时比较。地图ID是定位线索；台服 V284 调整过地形和怪物配置，不保证与外服一致。基础经验可填进[经验与枫币计算器](exp-meso.md)，升级经验表也在该页。\n\n## 常用怪物\n\n`;
for(const region of [...new Set(levels.monsters.map(m=>m.region))]){
  monsters+=`### ${region}\n\n| 等级／怪物 | HP | 基础经验 | 数据／地图 |\n|---|---:|---:|---|\n`;
  for(const m of levels.monsters.filter(m=>m.region===region))monsters+=`| Lv.${m.level} ${m.name} | ${fmt(m.hp)} | ${fmt(m.exp)} | [怪物 ${m.id}](https://maplestory.io/api/GMS/270/mob/${m.id}) · [地图 ${m.map}](https://maplestory.io/api/GMS/270/map/${m.map}) |\n`;
  monsters+="\n";
}
monsters+=`## 版本与交叉核验\n\n- [客户端版本列表](https://maplestory.io/api/wz)：本轮可查 TWMS256、GMS270、KMS389；旧台服部分 HP／EXP 与 GMS270不同，未混合覆盖。\n- [海边岩石1](https://maplemargin.com/hunt/410000520)、[夜之路1](https://maplemargin.com/hunt/410013660)、[机器人仓库2](https://maplemargin.com/hunt/410013711)：韩服独立表的部分经验与 GMS270一致，仍不替代台服验证。\n- [台服 V284 官方改版](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389) · [完整数据与来源](../assets/data/levels.json) · [资料检索指引](../reference/research-guide.md)。\n`;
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
await writeFile(new URL("docs/combat/bosses.md",root),doc);
console.log(`Rendered ${levels.monsters.length} monsters and ${bosses.rows.length} boss difficulties`);
