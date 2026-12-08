// Puzzle tables share one reviewed dataset; prose and source qualifications stay in Markdown.
import {readFile, writeFile} from 'node:fs/promises';
import {replaceBlock} from './lib/generated-block.mjs';
const root = new URL('../', import.meta.url);
const d = JSON.parse(await readFile(new URL('content/datasets/puzzles.json', root), 'utf8'));
const sum = a => a.reduce((x, y) => x + y, 0);
const table = (headers, rows) => `| ${headers.join(' | ')} |\n|${headers.map(() => '---').join('|')}|\n${rows.map(r => `| ${r.join(' | ')} |`).join('\n')}`;
const o = d.orca, p = o.probabilities, f = d.friend;
if (sum(p.normal) + sum(p.awake) !== 100 || sum(p.true) + sum(p.trueAwake) !== 100 || sum(f.probabilities.normal) + sum(f.probabilities.awake) !== 100) throw Error('Puzzle probability totals must be 100%');
for (const list of [o.normalAttack, o.awakeAttack, o.trueAttack, o.trueAwakeAttack, ...Object.values(p), ...Object.values(f.probabilities)]) if (list.length !== 12) throw Error('Expected twelve puzzle slots');
const blocks = {};
blocks['puzzle-friend-combat'] = table(['套组', '全普通完整12片（历史）', '全觉醒完整12片（历史）', '套装额外效果'], Object.values(f.combatSets).map(r => [
  r.name, `${r.normal}${r.stat}`, `${r.awake}${r.stat}`, `9套+${r.set9}${r.stat}；12套再+${r.set12}${r.stat}`,
]));
blocks['puzzle-slots'] = table(['编号／普通片→觉醒片', '杀人鲸 攻', '真杀人鲸 攻', '真系列升级增加'], Array.from({length: 12}, (_, i) => [
  `${i + 1} <span data-ms-item="真杀人鲸拼图(攻击力)${i + 1}"></span> → <span data-ms-item="真觉醒杀人鲸拼图(攻击力)${i + 1}"></span>`,
  `${o.normalAttack[i]} → ${o.awakeAttack[i]}`, `${o.trueAttack[i]} → ${o.trueAwakeAttack[i]}`, `+${o.trueAwakeAttack[i] - o.trueAttack[i]}`,
]).concat([
  ['12片自身合计', `${sum(o.normalAttack)} → ${sum(o.awakeAttack)}`, `${sum(o.trueAttack)} → ${sum(o.trueAwakeAttack)}`, `+${sum(o.trueAwakeAttack) - sum(o.trueAttack)}`],
  ['套装额外合计', `${o.setTotal}`, `${sum(Object.values(o.trueSet))}`, '普通与觉醒共享套装'],
  ['整套最终合计', `${sum(o.normalAttack)+o.setTotal} → ${sum(o.awakeAttack)+o.setTotal}`, `${sum(o.trueAttack)+sum(Object.values(o.trueSet))} → ${sum(o.trueAwakeAttack)+sum(Object.values(o.trueSet))}`, '已含套装，不再重复加'],
]));
blocks['puzzle-probabilities'] = table(['编号', '普通 %', '觉醒 %', '真 %', '真觉醒 %'], Array.from({length:12},(_,i)=>[i+1,p.normal[i],p.awake[i],p.true[i],p.trueAwake[i]]).concat([['各品质合计',sum(p.normal),sum(p.awake),sum(p.true),sum(p.trueAwake)]]));
blocks['puzzle-friend-probabilities'] = table(['编号','普通 %','觉醒 %'], Array.from({length:12},(_,i)=>[i+1,f.probabilities.normal[i],f.probabilities.awake[i]]).concat([['合计',sum(f.probabilities.normal),sum(f.probabilities.awake)]]));
blocks['puzzle-fragments'] = table(['分解得到数量','杀人鲸普通／真 %','杀人鲸觉醒／真觉醒 %','皮卡啾普通／真 %','Friend’s %'],Array.from({length:5},(_,i)=>[i+1,o.fragmentProbabilities.normal[i],o.fragmentProbabilities.awake[i],d.pink.normalFragmentProbabilities[i],f.fragmentProbabilities[i]]));
blocks['puzzle-market'] = table(['区服／商品','数量／挂牌总价','折合每箱','刊登日期／原单'],d.market.map(r=>[`${r.server}／${r.item}`,`${r.quantity}箱／NT$${r.twd}`,`NT$${(r.twd/r.quantity).toFixed(1)}`,`[${r.listedAt}](https://www.8591.com.tw/v3/mall/detail/${r.id})`]));
const file = new URL('docs/character/puzzles.md', root);
let text = await readFile(file,'utf8');
for (const [name, content] of Object.entries(blocks)) text = replaceBlock(text,name,`<!-- ${name}-start -->\n\n${content}\n\n<!-- ${name}-end -->`);
await writeFile(file,text);
console.log(`Rendered ${Object.keys(blocks).length} puzzle tables from reviewed data`);
