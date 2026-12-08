// Searchable text mirrors the same reviewed records used by the icon detail cards.
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const {items}=JSON.parse(await readFile(new URL('docs/assets/data/visuals.json',root),'utf8'));
const escape=s=>String(s).replace(/[<>]/g,c=>c==='<'?'&lt;':'&gt;');
let page=`# 道具图鉴

**台服资料整理 · 基准2026-12-06；消耗品、卷轴与公会城补核于12-07。** 收录已整理 BOSS 的装备、材料、消耗品、箱子及[图腾](../gear/totems.md)。攻击／魔攻／经验药物见[药水与增益](consumables.md)，强化工具见[卷轴与修复](../gear/scrolls.md)，周奖励见[公会城](../character/guild-castle.md)。图标支持悬停、键盘聚焦和点击查看详细说明；点击后固定，可按 Esc 或点击外部关闭。

装备数值是未强化基础值；不包含卷轴、星力、潜能、追加属性。每项说明标出旧台服客户端、海外译文或编辑说明；有图标不代表该物品现在仍由对应 BOSS 掉落。系列条目的图片是来源使用的代表部件，具体装备属性不同；系列详情的“查看系列装备”可打开成员图标列表。

## 查询道具

<div data-ms-tool="items"></div>

## 经验券与名誉奖励

**追加经验值50%券**：资料库TMS284说明为30分钟经验获得量+50%，与武公药、爱丽西亚的祝福、各种VIP追加经验券／天气同组择一；VIP BUFF（经验值）15%属于另一组。官方已将BOSS奖励的交换券改为直接取得经验券；这是经验加成，不是加持持续时间+50%。完整冲突见[药水与增益](consumables.md)。

**大型BOSS名誉勋章**：2026社区表“名誉”栏的链接截图已明确名称，双击获得5,000名声值。它与头目名誉勋章是不同道具；旧表的同名简称未自动套用此结论。

[台服官方奖励改动](https://maplestory-event.beanfun.com/eventad/eventad?eventadid=17655) · [BOSS 与难度查询](bosses.md)

## 新版记忆方块

记忆白银、黄金和青铜附加方块可在下方图标及文字条目查看用途与30天交易限制。图片来自台服玩家库存截图，保留原图数量与期限标记；图上数量不是单次掉落数量。旧可疑主潜方块没有证据可按数量一比一替换为新版白银方块。

--8<-- "entity-details.md"

## 可搜索文字资料

以下文字与图标详情使用同一份数据，便于全站搜索。

`;
for(const [name,r] of Object.entries(items)){
  page+=`### ${escape(name)}\n\n`;
  if(r.image)page+=`<span data-ms-item="${String(name).replaceAll('&','&amp;').replaceAll('"','&quot;')}"></span>\n\n`;
  if(r.nativeName&&r.nativeName!==name)page+=`原文名称：${escape(r.nativeName)}。\n\n`;
  if(r.itemType)page+=`类别：${escape(r.itemType)}。\n\n`;
  page+=`${escape(r.description)}\n\n`;
  if(r.requirements?.length)page+=`需求：${r.requirements.map(escape).join('；')}。\n\n`;
  if(r.stats?.length)page+=`基础／使用效果：${r.stats.map(s=>`${escape(s.label)} ${escape(s.value)}`).join('；')}。\n\n`;
  if(r.restrictions?.length)page+=`限制：${r.restrictions.map(escape).join('；')}。\n\n`;
  page+=`${[...new Set([r.detailNote,r.imageNote].filter(Boolean))].map(escape).join(' ')||'来源尚待补充。'}\n\n`;
  if(r.members?.length)page+=`系列成员：${r.members.map(escape).join("、")}。\n\n`;
  if(r.source)page+=`[道具来源](${r.source})${r.ruleSource?` · [台服规则](${r.ruleSource})`:''}\n\n`;
  if(r.fieldSources?.image?.url)page+=`[图片来源](${r.fieldSources.image.url})（${r.fieldSources.image.region||r.region} ${r.fieldSources.image.version||r.version}）\n\n`;
}
await writeFile(new URL('docs/combat/items.md',root),page.trimEnd()+'\n');
console.log(`Rendered ${Object.keys(items).length} searchable item records`);
