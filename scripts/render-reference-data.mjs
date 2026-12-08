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
const nameLabel=m=>m.currentEvidence?'〔TMS284基础字段对照〕':m.nameStatus==='provisional-zh'?'〔台服名称待核实〕':m.nameStatus==='TMS-community-correlated'?'〔台服社区名〕':'〔旧台服同ID名〕';
let monsters=`# 260+ 怪物

适用：台服选图参考 · 名称核对 ${levels.nameCheckedAt||levels.verifiedAt}，数值快照 ${levels.verifiedAt}。数值为 **GMS270 海外快照**，不是台服 V284 官方现行表。已枚举 ${levels.monsters.length} 种普通练级怪、${levels.coverage.mapCount} 张关联地图；包含格兰蒂斯${levels.coverage.grandisSpecies}种与利曼${levels.coverage.liminaSpecies}种。

## 查询

<div data-ms-tool="monsters"></div>

在[经验与枫币计算器](exp-meso.md)点“选择怪物”，可同时填入基础经验与平均每袋金币。这里的金币是海外公式估算：**每袋6L～9L，均值7.5L；基础60%掉袋时，每只怪期望4.5L**，不代表每只保证掉该金额。未含枫币加成、等级差与漏捡。完整逐级表见[每级金币参考](exp-meso.md#每级基础金币参考)。

## 当前交叉核查

2026-12-06已逐字段核对 ${levels.currentAudit.clientCorroboratedMonsters} 种怪物的TMS284第三方页面，HP／EXP与原记录一致。仅认证实际读取的基础字段；页面掉落仍来自旧表，地图配置不在本次确认范围。

## 范围与台服名称

从全量${fmt(levels.coverage.totalMobsInApi)}条怪物记录筛出${levels.coverage.nonBoss260PlusCandidates}个260+非BOSS候选，逐条核对经验及普通地图，排除${levels.coverage.excludedCount}条剧情、活动、召唤、无练级地图或零经验变体。原表34种已全部保留，新增37种。此范围不等于台服现行完整客户端；地图地形和怪物配置仍须在台服确认。

- **${counts['TWMS256-client']}种旧台服同ID名称**：TWMS256客户端名，仅证明历史名称。
- **${counts['TMS-community-correlated']}种台服社区名称**：按等级、HP、EXP及区域对应来源；其中3种为较旧客户端名更新，33种替换原英文直译。保留繁体原名和旧称供检索，社区来源不等于现行官方客户端确认。
- **${counts['provisional-zh']}种待核实**：两只Lv299克罗诺斯怪的社区资料同名冲突，保留暂译、英文和ID，不强行指定正式名称。地图名称另有自己的证据状态，暂译地图逐项标明。

## 怪物与金币文字表

`;
for(const region of [...new Set(levels.monsters.map(m=>m.region))]){
  monsters+=`### ${region}\n\n| 等级／怪物 | HP | 基础经验 | 基础每袋枫币：范围／均值 |\n|---|---:|---:|---:|\n`;
  for(const m of levels.monsters.filter(m=>m.region===region))monsters+=`| Lv.${m.level} <span data-ms-monster="${m.id}"></span>[${m.name}](${m.currentEvidence?.source||`https://maplestory.io/api/GMS/270/mob/${m.id}`})${nameLabel(m)} | ${fmt(m.hp)} | ${fmt(m.exp)} | ${fmt(m.baseMesoMin)}～${fmt(m.baseMesoMax)}／${fmt(m.baseMesoAverage)} |\n`;
  monsters+="\n";
  monsters+=`???+ note "${region}地图、检索名与名称依据"\n`;
  for(const m of levels.monsters.filter(m=>m.region===region)){
    const native=m.traditionalName&&m.traditionalName!==m.name?`；繁体：${m.traditionalName}`:'';
    const aliases=m.aliases?.length?`；旧称：${m.aliases.join('、')}`:'';
    const source=m.nameSource?`；[名称依据](${m.nameSource})${m.nameSourceCell?`（${m.nameSourceCell}）`:''}`:'';
    monsters+=`    - <span data-ms-monster="${m.id}"></span>${m.name}（${m.english}，ID ${m.id}${native}${aliases}）${source}：${m.mapNames.map(map=>`[${map.name}${map.nameStatus==='provisional-zh'?'〔暂译〕':''}](https://maplestory.io/api/GMS/270/map/${map.id})`).join('、')}。\n`;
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

**台服 V284.2 · 核查日期 ${bosses.checkedAt}。** 当前表优先采用 2026 年台服社区整理，并逐项对照官方改动。图标支持悬停查看、点击固定说明。

## 先看结论

- **血量标为“社区参考”**：数值取自今年维护的台服表，记录分页与单元格；不把旧血量乘官方近似降幅当成精确现版 HP。回血、护盾、召唤物与共享血量另看口径。
- **奖励分三类**：官方明确的本难度奖励、2026 社区记录、尚未分配难度的公告战利品。社区表并非官方完整掉落表，未列出不代表绝不掉落；概率和个人／共享归属不作推定。
- S4 分数是官方单人任务分，用于进度参考；同分不代表职业和组队条件下难度完全相同。
- 简单西格诺斯已删除；困难希拉、混沌粉豆、普通西格诺斯改为每日。结晶新价自2026-12-03起，黑魔法师延至2027-01-01，下面保留生效日期。
- 梅琳属于本期S4。贝萝娜有12/31击破活动预告；培罗德按[官方V278公告](https://maplestory.beanfun.com/bulletin?bid=78775)于2026-04-08关闭，凯伊保留S3赛季记录，均不混入默认当前查询。S4官方积分表仍列普通凯伊，但当前可挑战状态尚未取得直接证据，积分路线改用普通戴斯克。

## 查询

<div data-ms-tool="bosses"></div>

## 新版消耗品

<div data-ms-items="记忆白银方块|记忆黄金方块|记忆青铜附加方块|玲珑月光药水|追加经验值50%券"></div>

[2026台服官方系统改善](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=17655)将BOSS可疑附加方块改为记忆青铜附加方块；记忆强化道具会使装备30天不可交易。新版数量取自当前社区表的对应难度，未沿用2024旧方块数量。

同一公告确认终极受选的赛莲、监视者卡洛斯、咖凌、最初的敌对者可获得玲珑月光药水；封印箱不再产出。追加经验值50%券是经验加成。

## 数值与奖励文字表

`;
const rows=[...bosses.rows].sort(C.bossOrder);let previousGroup;
for(const b of rows){
 const group=C.bossGroup(b);
 if(group!==previousGroup){doc+=`## ${["每日起步","S4 单人进度","其他高阶王","已预告","历史与旧赛季"][group]}\n\n`;previousGroup=group;}
 const historical=group===4,announced=group===3,current=b.currentCommunitySource;
 doc+=`### ${b.boss} · ${b.difficulty}\n\n<span data-ms-boss="${b.boss}"></span>\n\n${b.s4?`**S4 ${b.s4.points} 分** · `:""}${b.period||"重置待核实"}${b.timeLimitMinutes?` · 限时 ${b.timeLimitMinutes} 分钟`:""}。\n\n`;
 if(b.currentCommunityHp&&!historical&&!announced)doc+=`2026 台服社区 HP 参考：**约 ${unit(b.currentCommunityHp)}**。${b.hpEvidence.scope}\n\n`;
 else doc+=`${historical?'历史条目':announced?'尚未开放':'当前HP尚未裁定'}；详见来源口径。\n\n`;
 for(const note of b.currentCommunityCaveats||[])doc+=`${note}\n\n`;
 if(b.availabilityStatus)doc+=`${b.availabilityStatus}\n\n`;
 if(b.entryLevel||b.partySize)doc+=`${[b.serverScope,b.entryLevel?`入场等级 ${b.entryLevel}`:'',b.partySize].filter(Boolean).join(' · ')}。\n\n`;
 if(b.aliases?.length)doc+=`检索别名：${b.aliases.join('、')}。\n\n`;
 if(b.officialCurrentRewards?.length)doc+=`官方明确本难度奖励：${b.officialCurrentRewards.map(r=>`[${r.name}](${r.source})`).join('、')}（数量／概率未公开）。\n\n`;
 if(!historical&&!announced&&b.currentCommunityRewards?.length)doc+=`2026 社区奖励记录：${b.currentCommunityRewards.map(r=>`${r.name}${r.quantity?` ×${r.quantity}`:''}`).join('、')}。\n\n`;
 if(b.publishedRewards?.length)doc+=`公告公开战利品：${b.publishedRewards.join('、')}。${b.publishedRewardScope||'公告未分配难度。'}\n\n`;
 if(current){
  doc+=`[2026台服社区来源](${current.url})：分页「${current.sheet}」、区块 ${current.block}，读取 ${current.retrievedAt}。社区表未逐字段注明更新日。\n\n`;
  if(b.currentCommunityPhases?.length){doc+=`???+ note "社区阶段值与单元格"\n`;for(const p of b.currentCommunityPhases)doc+=`    - ${p.name}：${fmt(p.hp)}（${p.cell}）。\n`;doc+='\n';}
  if(b.currentCommunityRewardGaps?.length)doc+=`来源还有 ${b.currentCommunityRewardGaps.length} 个简称／道具对应缺口，未猜测种类；原单元格保留在[逐条数据](../assets/data/bosses.json)。\n\n`;
 }
 if(b.crystalMeso)doc+=`官方结晶价格：**${fmt(b.crystalMeso)} 枫币**，生效 **${b.crystalEffectiveFrom}**；个人收入还须按队伍分摊。\n\n`;
 doc+=`???+ note "历史参考与原始依据"\n`;
 if(b.historicalHp)doc+=`    - 旧表 HP：${fmt(b.historicalHp)}。不作为当前HP。\n`;
 if(b.representativeDrops?.length)doc+=`    - 原主要奖励记录：${b.representativeDrops.join('、')}。现行对应以本条上方记录为准。\n`;
 if(b.additionalDrops?.length)doc+=`    - 2024补充记录：${b.additionalDrops.join('、')}。未据此保证当前掉落。\n`;
 for(const s of b.sources||[])doc+=`    - [原始来源](${s})\n`;
 doc+='\n';
}
doc+=`## 来源范围\n\n[2026台服总表及作者说明](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1025329) · [20分钟版本交叉表](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1026092) · [台服V284官方调整](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389) · [S4官方](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20382)。两份社区表相互引用，不视为完全独立证据。\n\n终极赛莲、终极黑魔法师、浓姬、梅琳仍有数值冲突；共享HP、完整逐难度掉落及概率还有缺口。详见[核查记录](../reference/current-audit.md)与[待核实](../reference/pending-verification.md)。\n`;
await writeFile(new URL("docs/combat/bosses.md",root),doc);
console.log(`Rendered ${levels.monsters.length} monsters and ${bosses.rows.length} boss difficulties`);
