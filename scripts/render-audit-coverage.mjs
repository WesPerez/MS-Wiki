// Record the scope of this audit without turning a retrieval date into a data version.
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const bosses=await read('docs/assets/data/bosses.json'),levels=await read('docs/assets/data/levels.json'),visuals=await read('docs/assets/data/visuals.json');
const pages=await read('content/page-reviews.json');
const inventory={checkedAt:'2026-12-09',target:'TMS V284.2',scope:'来源及冲突审计；不是全部字段已取得现行原始证据',pages:Object.entries(pages).map(([path,[topic,result]])=>({path,topic,result})),
 bosses:bosses.rows.map(b=>({boss:b.boss,difficulty:b.difficulty,availability:b.availability||'listed-current',hpStatus:b.hpEvidence?.status||'unresolved',source:b.currentCommunitySource||null,rewards:(b.currentCommunityRewards||[]).length,unresolvedRewards:(b.currentCommunityRewardGaps||[]).length})),
 monsters:levels.monsters.map(m=>({id:m.id,nameStatus:m.nameStatus,currentFields:m.currentEvidence||null,maps:'current-configuration-unverified',mesos:'overseas-formula'})),
 experience:levels.experience.map(r=>({level:r.level,status:levels.currentAudit.expConflicts.includes(r.level)?'conflicting-tail-digits':'matches-2026-republished-table',originalTmsConstants:false})),
 items:Object.entries(visuals.items).map(([name,r])=>({name,id:r.id||null,descriptionKind:r.descriptionKind||'unclassified',detailStatus:r.detailStatus||null,fieldSources:r.fieldSources||{},fullyCurrent:false}))};
await writeFile(new URL('docs/assets/data/audit-coverage.json',root),JSON.stringify(inventory,null,2)+'\n');
const current=bosses.rows.filter(b=>b.currentCommunitySource).length,hp=bosses.rows.filter(b=>b.currentCommunityHp).length,rewards=bosses.rows.reduce((n,b)=>n+(b.currentCommunityRewards||[]).length,0);
let page=`# 资料核查记录

**核查基准：台服PC V284.2，2026-12-06；公会城、内潜、神器、冠军、消耗品、电浆、神秘气息与S4补核于12-07；专业技术补核于12-08；拼图补核于12-09。** 已按下列范围重新审查来源、版本和冲突，并修正得到证据支持的结论。**这不表示每个字段都已取得现行台服原始资料。** 剩余缺口在原页和[待核实清单](pending-verification.md)同步列出。

## 数据覆盖

| 数据 | 本次处理 | 仍未取得的证据 |
|---|---|---|
| ${bosses.rows.length}个BOSS难度 | ${current}个对应2026社区分页，${hp}个有可按所列阶段使用的社区HP；${rewards}条社区奖励关系 | 精确服务器HP、完整掉落／概率／归属；冲突项没有选取任意数字 |
| ${levels.monsters.length}种怪物 | ${levels.currentAudit.clientCorroboratedMonsters}种TMS284基础字段一致；其余保持实际来源标记 | 其余现行客户端字段、两个299级标准名 |
| ${levels.coverage.mapCount}张关联地图 | 保留ID及原始对应；核对V284地图改动范围 | 全部当前怪数、地形与落点 |
| ${levels.experience.length}级经验 | 追溯今年TMS栏目到MapleSEA原表；${levels.currentAudit.expConflicts.length}级有尾数冲突 | 台服原始常数；同源转载不算独立验证 |
| ${Object.keys(visuals.items).length}个道具条目 | 区分名称／描述／数值／图片；新简称按原图识别 | 大量旧客户端属性仍需现行逐件替换 |

当前BOSS依据：[2026台服整理](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1025329)、[20分钟版交叉表](https://forum.gamer.com.tw/C.php?bsn=7650&snA=1026092)、[V284官方](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=20389)。每条记录保留分页、单元格及实际采用范围。

## 逐页核查

| 页面 | 范围 | 结果与限制 |
|---|---|---|
`;
for(const [path,[topic,result]] of Object.entries(pages))page+=`| [${topic}](${path.startsWith('reference/')?path.slice(10):'../'+path}) | ${topic} | ${result} |\n`;
page+=`
## 已排除的错误用法

- 2024血量乘官方舍入降幅不作为精确现版HP；终极赛莲同格矛盾、梅琳不同记录等保留未裁定。
- 当前资料库的CMS提示图、TMS260掉落工具与占位HP，不能因页面选择V284而认证为台服现行字段。
- 黑魔法师2027-01-01才生效的结晶价保留生效日；预告与旧赛季首领不混入默认当前列表。
- 本人技能额外效果不写入传授表；菈菈触发增益明确为一般怪物伤害。
- “太初”原图是太初之精髓；“名誉”是大型BOSS名誉勋章；两种浓缩秘药列分别是制作法和成品，按图识别后才加入。

[逐条覆盖记录](../assets/data/audit-coverage.json) · [BOSS字段及单元格](../assets/data/bosses.json) · [怪物证据](../assets/data/levels.json) · [道具分字段来源](../assets/data/visuals.json)。检索／读取日期不等于数据更新日期，社区整理不标为官方实测。
`;
await writeFile(new URL('docs/reference/current-audit.md',root),page);
console.log(`Audit inventory: ${inventory.pages.length} pages, ${current} boss blocks, ${hp} community HP, ${rewards} rewards, ${Object.keys(visuals.items).length} items`);
