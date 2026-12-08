// Keep searchable tables and icon galleries aligned with the reviewed item data.
import {readFile, writeFile} from 'node:fs/promises';
import {replaceBlock} from './lib/generated-block.mjs';
const root = new URL('../', import.meta.url);
const {rows} = JSON.parse(await readFile(new URL('docs/assets/data/consumables.json', root), 'utf8'));
const {items} = JSON.parse(await readFile(new URL('docs/assets/data/visuals.json', root), 'utf8'));
const sections = [
  ['经验券与经验BUFF', ['exp-coupon', 'additional-exp', 'vip-exp']],
  ['经验与财物秘药', ['economy']],
  ['公园、联盟、VIP与月光药', ['park', 'legion-power', 'vip-power', 'vip-stats', 'weather-attack', 'moonlight', 'mvp-old']],
  ['英雄、星星与其他战斗秘药', ['combat', 'star', 'advanced-combat']],
  ['近期灵药与特殊消耗品', ['modern-elixir', 'special']],
  ['普通攻击食品与药物', ['ordinary']],
  ['活动红包与天气', ['red-envelope', 'cash-weather']],
  ['已经停用的公会药', ['retired']],
];
const labels = {'current-client':'资料库TMS284', 'historical-client':'旧台服字段', 'current-community':'2026台服社区', 'official':'官方规则', 'taiwan-rule-overseas-detail':'海外同ID参考'};
const esc = s => String(s ?? '').replaceAll('|','／').replaceAll('\n','<br>');
let content = '';
const rendered = new Set([2832337]); // The home lunch has a dedicated explanation above.
for (const [title, groups] of sections) {
  const selected = rows.filter(r => groups.includes(r.group));
  if (!selected.length) continue;
  content += `\n### ${title}\n\n`;
  content += '| 道具／效果时长 | 效果 | 获取与证据 | 叠加或冲突 |\n|---|---|---|---|\n';
  for (const r of selected) {
    if (!items[r.name]?.image) throw new Error(`Missing exact icon: ${r.name}`);
    if (rendered.has(r.id)) throw new Error(`Duplicate record: ${r.id}`);
    rendered.add(r.id);
    const iconName = r.name.replaceAll('&','&amp;').replaceAll('"','&quot;');
    content += `| <span data-ms-item="${iconName}"></span> **${esc(r.name)}**<br>${esc(r.duration)} | ${esc(r.effect)} | ${esc(r.acquisition)}<br>[${labels[r.evidence] || esc(r.evidence)}](${r.source})；${esc(r.availability)} | ${esc(r.restriction)}${r.ruleSource ? ` [依据](${r.ruleSource})` : ''} |\n`;
  }
}
if (rendered.size !== rows.length) throw new Error('Unrendered consumable group');
const file = new URL('docs/combat/consumables.md', root);
const text = await readFile(file, 'utf8');
await writeFile(file, replaceBlock(text, 'consumables', `<!-- consumables-start -->\n\n已整理 **${rows.length} 个具体道具记录**，包括不同阶段及便于核对旧攻略的停用道具；相同效果的绑定版本不计作可叠层数。\n${content}\n<!-- consumables-end -->`));
console.log(`Rendered ${rows.length} consumable records`);
