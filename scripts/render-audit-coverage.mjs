// Record the scope of this audit without turning a retrieval date into a data version.
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=async p=>JSON.parse(await readFile(new URL(p,root),'utf8'));
const bosses=await read('docs/assets/data/bosses.json'),levels=await read('docs/assets/data/levels.json'),visuals=await read('docs/assets/data/visuals.json');
const pages={
 'character/professions.md':['专业技术／名匠爆伤／升级与制作','12/8核官方10172、10784、13019、19035、19036及2026玩家路线；补56种物品图、四技能六导师及配方材料行内图；TMS284技能限制已读取，逐配对与部分现行配方仍缺实机'],
 'character/guild-castle.md':['公会城任务／研究／奖励','12/7核对当周结算与主卧能量矿石领奖，附官方位置图；33周／136周为规划，首次逐NPC及计时器尚缺实机'],
 'character/legion-artifact.md':['联盟神器点法与任务','12/7官方16项逐级能力、AP／水晶／周任务及职业点法；旧BOSS任务按V284剔除，续期现价和完整升级周期未认证'],
 'character/legion-champion.md':['联盟冠军／龙之岛／庇护','12/7核对V278第4格和每角100秒、V284冠军限时与第5格及官方满级庇护图；低档费用海外，战力产币、余额跨月和精确公式仍缺证据'],
 'gear/eternal-vs-dragon.md':['永恒上下装与灭龙','12/7拆分套装、星力、卷潜火与无视，12组2026工作簿案例独立复算；旧客户端基础字段不冒充V284完整提取'],
 'gear/mystic-breath.md':['神秘气息与锁定主潜能','12/7官方分阶成本、狩猎／最高单人王与余额清零；V284移除旧档，核对用户12/7图文与恢复500；新王档、精确概率、纯气息锁定总扣费仍缺证据'],
 'gear/scrolls.md':['攻魔／宠装卷轴与修复','12/7核对S4当前商店图、苹果期限、黄金锤删除与各修复用途；历史卷家族与现行获取分开'],
 'index.md':['版本与入口','更新核查基准；不声称所有旧字段均为现版'],
 'character/links.md':['35组／52职业传授','改正菈菈、剑豪、阴阳师、墨玄、琳恩及条件效果；海盗／战士／皇家部分等级缺传授原文'],
 'character/legion.md':['52职业角色卡','V284制度按官方；数值用2026社区及实际API字段交叉核对，未完整认证全部等级'],
 'character/link-level3.md':['三级升级与管理','官方证据道具与V284入口已对照；全服已用名单功能未确认'],
 'character/inner-ability.md':['内潜区间／重设／目标+1','12/7补常见四阶区间、传播者与自动停止规则；官方上限与海外下界分开，目标+1实测缺口保留'],
 'character/afk-attack-reset.md':['空打限制','区分2025开拓者留言与2026拳霸报告，不扩展为全职业结论'],
 'gear/flames-overview.md':['星火规则与获取','官方条数／概率及2026停止掉落对照；一般装备不保证四条'],
 'gear/flames-tables.md':['武器星火','修正T1／T2公式结果；公式复算不冒充游戏实测'],
 'gear/damage-calculator.md':['公式与截图流程','12/7新增本地截图库，复验持久化、复用、隔离和删除；修正UI与OCR版本误耦合，真实截图框选／填回与已存图OCR通过；原13图范围保留'],
 'gear/totems.md':['18种图腾／20个图标','按常驻商店、S4、本年释出交易库存与已结束奖励区分；公会城入口、S4攻魔、商店价格与套装仍有证据缺口'],
 'gear/plasma-heart.md':['电浆属性／继承／获取','12/7补核：台服发布简报、白金锤修复与TMS284字段对照；本期商店图已核，购买前置及部分特殊强化仍待核实'],
 'pets/luna-skills.md':['登记与月光技能','官方规则与2026社区支持累计15／30／60；完整登记白名单仍缺'],
 'pets/generations.md':['历代P宠','官方第3档攻魔18及TMS284技能8／10／18；纠正公告编辑日期，补小铃兰椅子任务与月光道具；旧任务当前可接状态仍缺实测'],
 'pets/lifewater-scissors.md':['续期／剪刀','当前第三方道具效果与官方公告对照；旧兑换价明确标日期'],
 'pets/grinding-videos.md':['刷图实录','只支持影片实际时长与操作，不支持半小时无输入结论'],
 'grinding/exp-meso.md':['升级／枫币','2026经验来源链已追溯，8级尾数未裁定；金币仍为海外模型'],
 'grinding/monsters-260-plus.md':['71种怪物／187图','31种TMS284基础字段交叉核对；旧掉落和现行地图配置未认证'],
 'grinding/maps-285-plus.md':['选图与摆球','海外怪数、坐标和编辑建议明确限定；V284现行逐图配置未取得'],
 'combat/bosses.md':['90个难度','2026社区逐格记录与官方改动核对；不再显示旧基准乘近似降幅为现版HP'],
 'combat/items.md':['图标与说明','名称／说明／属性／图片来源分别记录；新简称按原图识别，旧属性不批量升级版本'],
 'combat/consumables.md':['攻魔／经验消耗品及冲突','12/7核对134项并将图标逐行对应名称；经济／战斗秘药、追加排除、便当限制已补，部分配对和现行取得仍有缺口'],
 'cash-shop/mileage.md':['里程商品','区分标价、支付资格与货架日期；年底完整货架尚缺'],
 'cash-shop/death-and-wheel.md':['死亡／纺车','规则实施年份、2026玩家操作与第三方文案分开；纺车特殊功能仍缺证据'],
 'events/challenger-s4.md':['挑战服任务与交易','等级／BOSS积分、连接内潜规则与本期官方对照；交易边界未实测'],
 'events/leveling-280.md':['S4创角至280流程','12/7补核：四篇本期官方活动、免费／付费奖励及重置日逐项对照；秘药燃烧兼容、农场细则与部分实机步骤未确认'],
 'events/challenger-s4-equipment.md':['配装／每周预算','撤销额外10箱；12/7按台服证据补正心脏继承与神秘气息，50成本限定为罕见，完整规则转入独立页'],
 'reference/research-guide.md':['来源方法','记录当前入口和混服字段风险；已解决冲突同步移除'],
 'reference/entities.md':['统一技能／人物／职业资料','12/8新增实体源分类管理及全站搜索镜像；图片、描述和当前规则按字段区分来源'],
 'reference/visual-audit.md':['全部菜单配图审查','12/8逐页登记所有导航叶子、行内实体、图片与未补精确图像；不代表全部游戏事实已实机认证'],
 'reference/pending-verification.md':['剩余缺口','移除已解决项，集中保留未取得证据的字段']
};
const inventory={checkedAt:'2026-12-08',target:'TMS V284.2',scope:'来源及冲突审计；不是全部字段已取得现行原始证据',pages:Object.entries(pages).map(([path,[topic,result]])=>({path,topic,result})),
 bosses:bosses.rows.map(b=>({boss:b.boss,difficulty:b.difficulty,availability:b.availability||'listed-current',hpStatus:b.hpEvidence?.status||'unresolved',source:b.currentCommunitySource||null,rewards:(b.currentCommunityRewards||[]).length,unresolvedRewards:(b.currentCommunityRewardGaps||[]).length})),
 monsters:levels.monsters.map(m=>({id:m.id,nameStatus:m.nameStatus,currentFields:m.currentEvidence||null,maps:'current-configuration-unverified',mesos:'overseas-formula'})),
 experience:levels.experience.map(r=>({level:r.level,status:levels.currentAudit.expConflicts.includes(r.level)?'conflicting-tail-digits':'matches-2026-republished-table',originalTmsConstants:false})),
 items:Object.entries(visuals.items).map(([name,r])=>({name,id:r.id||null,descriptionKind:r.descriptionKind||'unclassified',detailStatus:r.detailStatus||null,fieldSources:r.fieldSources||{},fullyCurrent:false}))};
await writeFile(new URL('docs/assets/data/audit-coverage.json',root),JSON.stringify(inventory,null,2)+'\n');
const current=bosses.rows.filter(b=>b.currentCommunitySource).length,hp=bosses.rows.filter(b=>b.currentCommunityHp).length,rewards=bosses.rows.reduce((n,b)=>n+(b.currentCommunityRewards||[]).length,0);
let page=`# 资料核查记录

**核查基准：台服PC V284.2，2026-12-06；公会城、内潜、神器、冠军、消耗品、电浆、神秘气息与S4补核于12-07；专业技术补核于12-08。** 已按下列范围重新审查来源、版本和冲突，并修正得到证据支持的结论。**这不表示每个字段都已取得现行台服原始资料。** 剩余缺口在原页和[待核实清单](pending-verification.md)同步列出。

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
