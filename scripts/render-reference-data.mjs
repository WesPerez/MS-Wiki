// Render searchable Markdown from versioned research snapshots; do not invent missing values.
import {readFile,writeFile} from "node:fs/promises";
import {createRequire} from "node:module";
const C=createRequire(import.meta.url)("../docs/assets/calculator-core.js");
const root=new URL("../",import.meta.url);
const read=async path=>JSON.parse(await readFile(new URL(path,root),"utf8"));
const fmt=n=>Number(n).toLocaleString("zh-CN",{maximumFractionDigits:1});
const unit=n=>n>=1e12?`${Number((n/1e12).toPrecision(3))} 兆`:n>=1e8?`${Number((n/1e8).toPrecision(3))} 亿`:fmt(n);
const levels=await read("docs/assets/data/levels.json");
const counts=levels.coverage.nameCounts;
const evidenceLabel=kind=>({'historical-TMS-community':'台服社区历史资料','historical-TMS-client':'旧台服客户端'}[kind]||kind);
const nameLabel=m=>m.nameStatus==='provisional-zh'?'〔台服名称待核实〕':m.nameStatus==='TMS-community-correlated'?'〔台服社区名〕':'〔旧台服同ID名〕';
let monsters=`# 260+ 怪物

适用：台服选图参考 · 名称核对 ${levels.nameCheckedAt||levels.verifiedAt}，数值快照 ${levels.verifiedAt}。数值为 **GMS270 海外快照**，不是台服 V284 官方现行表。已枚举 ${levels.monsters.length} 种普通练级怪、${levels.coverage.mapCount} 张关联地图；包含格兰蒂斯${levels.coverage.grandisSpecies}种与利曼${levels.coverage.liminaSpecies}种。

## 查询

<div data-ms-tool="monsters"></div>

在[经验与枫币计算器](exp-meso.md)点“选择怪物”，可同时填入基础经验与平均每袋金币。这里的金币是海外公式估算：**每袋6L～9L，均值7.5L；基础60%掉袋时，每只怪期望4.5L**，不代表每只保证掉该金额。未含枫币加成、等级差与漏捡。完整逐级表见[每级金币参考](exp-meso.md#每级基础金币参考)。

## 范围与台服名称

从全量${fmt(levels.coverage.totalMobsInApi)}条怪物记录筛出${levels.coverage.nonBoss260PlusCandidates}个260+非BOSS候选，逐条核对经验及普通地图，排除${levels.coverage.excludedCount}条剧情、活动、召唤、无练级地图或零经验变体。原表34种已全部保留，新增37种。此范围不等于台服现行完整客户端；地图地形和怪物配置仍须在台服确认。

- **${counts['TWMS256-client']}种旧台服同ID名称**：TWMS256客户端名，仅证明历史名称。
- **${counts['TMS-community-correlated']}种台服社区名称**：按等级、HP、EXP及区域对应来源；其中3种为较旧客户端名更新，33种替换原英文直译。保留繁体原名和旧称供检索，社区来源不等于现行官方客户端确认。
- **${counts['provisional-zh']}种待核实**：两只Lv299克罗诺斯怪的社区资料同名冲突，保留暂译、英文和ID，不强行指定正式名称。地图名称另有自己的证据状态，暂译地图逐项标明。

## 怪物与金币文字表

`;
for(const region of [...new Set(levels.monsters.map(m=>m.region))]){
  monsters+=`### ${region}\n\n| 等级／怪物 | HP | 基础经验 | 基础每袋枫币：范围／均值 |\n|---|---:|---:|---:|\n`;
  for(const m of levels.monsters.filter(m=>m.region===region))monsters+=`| Lv.${m.level} [${m.name}](https://maplestory.io/api/GMS/270/mob/${m.id})${nameLabel(m)} | ${fmt(m.hp)} | ${fmt(m.exp)} | ${fmt(m.baseMesoMin)}～${fmt(m.baseMesoMax)}／${fmt(m.baseMesoAverage)} |\n`;
  monsters+="\n";
  monsters+=`???+ note "${region}地图、检索名与名称依据"\n`;
  for(const m of levels.monsters.filter(m=>m.region===region)){
    const native=m.traditionalName&&m.traditionalName!==m.name?`；繁体：${m.traditionalName}`:'';
    const aliases=m.aliases?.length?`；旧称：${m.aliases.join('、')}`:'';
    const source=m.nameSource?`；[名称依据](${m.nameSource})${m.nameSourceCell?`（${m.nameSourceCell}）`:''}`:'';
    monsters+=`    - ${m.name}（${m.english}，ID ${m.id}${native}${aliases}）${source}：${m.mapNames.map(map=>`[${map.name}${map.nameStatus==='provisional-zh'?'〔暂译〕':''}](https://maplestory.io/api/GMS/270/map/${map.id})`).join('、')}。\n`;
    if(m.nameEvidence?.caveat)monsters+=`      来源警告：${m.nameEvidence.caveat}\n`;
  }
  monsters+="\n";
}
monsters+=`## 来源与维护

- [GMS270 全量怪物](https://maplestory.io/api/GMS/270/mob) · [地图列表](https://maplestory.io/api/GMS/270/map) · [版本列表](https://maplestory.io/api/wz)。
- [台服社区名称表](${levels.sources.tmsCommunityNames}) · [原讨论](${levels.sources.tmsCommunityContext})。表中名称以等级、HP、EXP及地区对应，不导入该表公式；Lv298强化型兵器机器人一行的公式等级误写293，本站仍按GMS同ID的298保留。
- 独立台服资料：[V280冰雷攻略](https://forum.gamer.com.tw/C.php?bsn=7650&snA=946674) · [怪物收藏整理](https://forum.gamer.com.tw/C.php?bsn=7650&snA=986191) · [剧情研究](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1037981)。各文能核对的范围不同，不能将单篇当全表现行客户端证据。
- [金币基础公式](https://strategywiki.org/wiki/MapleStory/Formulas#Meso_Drop)：91级以上、非Reboot、未套用枫币加成的海外社区模型；台服标准袋额仍待实测。
- [台服 V284 官方改版](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389) · [完整数据、排除记录与逐项来源](../assets/data/levels.json) · [资料检索指引](../reference/research-guide.md)。
`;
await writeFile(new URL("docs/grinding/monsters-260-plus.md",root),monsters);
const expPath=new URL("docs/grinding/exp-meso.md",root);
const expPage=await readFile(expPath,"utf8");
const expText=`<!-- exp-reference-start -->\n\n???+ note "260–299 升级经验文字表（海外 New Age 参考，可搜索）"\n    | 当前等级 | 升到下一级所需经验 |\n    |---|---:|\n${levels.experience.map(row=>`    | ${row.level} → ${row.level+1} | ${fmt(row.next)} |`).join("\n")}\n\n<!-- exp-reference-end -->`;
const mesoText=`<!-- meso-reference-start -->

以下为 **海外社区公式估算，不是已核实台服标准掉落表**。91级以上、非Reboot，未含金币加成、等级差与漏捡。「每袋」指掉袋后的金额；「每怪期望」另外计入基础60%钱袋率。

<div class="ms-reference" markdown="1" tabindex="0" aria-label="每级基础金币参考表">

| 怪物等级 | 每袋最少 | 每袋最多 | 每袋均值 | 基础60%时每怪期望 |
|---:|---:|---:|---:|---:|
${levels.mesosReference.byLevel.map(row=>`| ${row.level} | ${fmt(row.minPerBag)} | ${fmt(row.maxPerBag)} | ${fmt(row.averagePerBag)} | ${fmt(row.expectedPerKillAt60Percent)} |`).join("\n")}

</div>

同级怪物在这个模型中使用相同袋额；每种怪物的等级和对应金额也列在[怪物表](monsters-260-plus.md)。台服怪物特例、袋额分布与加成分组尚未取得现行完整官方表，实测时用无加成状态核对，计算器允许覆盖袋额。

<!-- meso-reference-end -->`;
let expOutput=expPage.replace(/<!-- exp-reference-start -->[\s\S]*?<!-- exp-reference-end -->/,expText);
if(expOutput.includes('<!-- meso-reference-start -->'))expOutput=expOutput.replace(/<!-- meso-reference-start -->[\s\S]*?<!-- meso-reference-end -->/,mesoText);
else expOutput=expOutput.replace('## V284 已确认的练级改动',`## 每级基础金币参考\n\n${mesoText}\n\n## V284 已确认的练级改动`);
await writeFile(expPath,expOutput);
const bosses=await read("docs/assets/data/bosses.json");
let doc=`# BOSS 图鉴

适用：台服电脑版 · V284 · ${bosses.checkedAt} 核验。按难度列主要奖励和血量口径；可搜索 BOSS、难度、道具。

## 先看结论

- **V284 大量 BOSS 降血并改为20分钟限时。** 下列“约”是历史基准乘官方近似降幅；没有当前客户端精确值的条目显示待核实，旧值只作参考。
- “进度分”取 S4 官方单人任务点数，作为由低到高的阶段参考。同分不分绝对先后，职业、机制、装备、AUT和组队会改变实际难度。没有S4分数的每日／新王单独列出。
- 奖励已补入原资料的消耗品、名誉、药水、卷轴和箱子分类。**尚无完整现行逐难度官方清单**；2024记录与海外资料保留标记，个人／共享、直掉／兑换及概率不得混同。带「系列」的图标是来源使用的代表部件。
- 图标可悬停查看、点击固定详情，显示说明、基础属性与限制；[道具图鉴](items.md)可按名称查找。追加经验值50%券是经验加成，不是 BUFF 持续时间加成。
- 简单西格诺斯已删除；困难希拉、混沌粉豆、普通西格诺斯调整为每日王。结晶新价自2026-12-03起，黑魔法师延至2027-01-01。
- **培罗德列为历史、现行状态未核实**，从默认现行查询中排除；旧台服客户端写「培羅德」，另保留培洛德／裴洛德／贝洛德／Gollux检索别名。未找到直接移除公告，不能宣称已核实停开日期。**贝萝娜有12/31相关击破活动预告**，与培罗德为不同首领。

## 查询

<div data-ms-tool="bosses"></div>

## 新版方块奖励

<div data-ms-items="记忆白银方块|记忆黄金方块|记忆青铜附加方块"></div>

[台服官方改版](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=17655)确认新增银色、黄金及铜附加方块，并将BOSS可疑附加方块奖励改为记忆青铜附加方块。使用记忆强化道具后，装备锁定交易30天；详细限制点图标查看。

[2026年台服玩家掉落实录](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1037604)列出记忆白银／黄金／青铜附加方块，图片采用该文真实库存裁图。逐难度种类和数量尚未核全，**不能把2024年的可疑方块数量直接替换为新方块数量**。另有[低阶王不再掉可疑主潜方块的玩家记录](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1037414)，本页不把旧主潜方块列为现行奖励。

## 数值与奖励文字表

浏览器工具之外保留可被全站搜索命中的文字。阶段HP与备注见每王展开；“历史”不代表现版HP。历史条目单独置于末尾。

`;
const groupOf=b=>b.availability==='historical-unverified'?4:C.bossGroup(b);
const rows=[...bosses.rows].sort((a,b)=>groupOf(a)-groupOf(b)||C.bossOrder(a,b));
let previousGroup;
for(const b of rows){
  const group=groupOf(b);
  if(group!==previousGroup){doc+=`## ${["每日起步","S4 单人进度（官方任务分从低到高）","其他周／月与高阶王（历史血量参考顺序）","已预告（尚未开放）","历史条目（现行可挑战状态未核实）"][group]}\n\n`;previousGroup=group;}
  const label=`${b.boss} · ${b.difficulty}`;
  const hp=b.availability==='historical-unverified'?`历史 HP **${unit(b.historicalHp)}**；现行可挑战状态与HP均待核实`:b.currentHpEstimate?`现版研究估算约 **${unit(b.currentHpEstimate)}**（历史基准 ${unit(b.historicalHp)}；官方降幅 ${b.currentHpReductionPercent}%）`:`现版 **待核实**${b.historicalHp?`；历史参考 ${unit(b.historicalHp)}`:""}`;
  doc+=`### ${label}\n\n${b.s4?`**进度分 ${b.s4.points}** · `:""}${b.period||"重置待核实"}${b.timeLimitMinutes?` · 限时 ${b.timeLimitMinutes} 分钟`:""}。${hp}。\n\n主要奖励${b.availability==='historical-unverified'?'（历史资料）':''}：${b.representativeDrops?.join("、")||"待核实"}。\n\n`;
  if(b.publishedRewards?.length)doc+=`公告战利品（难度分配见说明）：${b.publishedRewards.join("、")}。\n\n${b.publishedRewardScope}\n\n`;
  if(b.additionalDrops?.length)doc+=`补充奖励（2024记录，现行待核实）：${b.additionalDrops.join("、")}。\n\n`;
  if(b.dropScope&&b.dropScope!==b.publishedRewardScope)doc+=`${b.dropScope}\n\n`;
  if(b.historicalRewardCounts?.values.hexa)doc+=`艾尔达气息：2024旧表记录 ${b.historicalRewardCounts.values.hexa}，现行数量待核实。\n\n`;
  if(b.availabilityStatus)doc+=`状态：${b.availabilityStatus}\n\n`;
  if(b.traditionalName)doc+=`台服历史名称（繁体检索）：${b.traditionalName}。\n\n`;
  if(b.aliases?.length)doc+=`旧资料／检索别名：${b.aliases.join("、")}。\n\n`;
  if(b.crystalMeso)doc+=`结晶价格参考：**${fmt(b.crystalMeso)} 枫币**（生效 ${b.crystalEffectiveFrom}；个人实际收入另看队伍分摊／当期规则）。\n\n`;
  if(b.phaseReference?.length||b.caveats?.length){doc+=`???+ note "阶段与口径"\n`;
    for(const p of b.phaseReference||[])doc+=`    - ${p.name||"阶段"}：历史 HP ${p.hpText||fmt(p.hp)}${p.level?`，Lv.${p.level}`:""}${p.defense?`，防御 ${p.defense}`:""}。\n`;
    for(const note of b.caveats||[])doc+=`    - ${note}\n`;doc+="\n";}
  if(b.dropNameEvidence)doc+=`名称依据：${b.dropNameEvidence.scope} ${b.dropNameEvidence.sources.map((s,i)=>`[旧台服同ID${i+1}](${s})`).join(' · ')}\n\n`;
  if(b.sourceEvidence)doc+=b.sourceEvidence.map(s=>`- [${evidenceLabel(s.kind)}](${s.url})：${s.scope}`).join('\n')+'\n\n';
  doc+=`${(b.sources||[]).map((s,i)=>`[来源${i+1}](${s})`).join(" · ")}\n\n`;
}
doc+=`## 新版血量缺口

咖凌阶段／共享血量口径、普通赛莲历史基准冲突均未强行估算。官方台服写“简单拉图斯降低31.3%”，韩服对应更新写混沌，保留矛盾，等待台服更正／客户端证据。已预告新王与海外新难度不当作台服今天已开放；历史首领旧掉落不能证明当前入场或取得方式。

[台服 V284 官方降血／结晶表](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389) · [S4 官方任务顺序](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20382) · [原始数据与完整版本说明](../assets/data/bosses.json) · [待核实清单](../reference/pending-verification.md)。
`;
const mark="## 数值与奖励文字表";doc=doc.replace(mark,'<div class="ms-reference" markdown="1" tabindex="0" aria-label="BOSS文字参考">\n\n'+mark)+"\n</div>\n";
await writeFile(new URL("docs/combat/bosses.md",root),doc);
console.log(`Rendered ${levels.monsters.length} monsters, ${levels.mesosReference.byLevel.length} meso levels and ${bosses.rows.length} boss difficulties`);
