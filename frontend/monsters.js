import { assetBase } from "./runtime.js";
import { element, button, field, select, format } from "./ui.js";
import { sidePanel } from "./panels.js";
import { sprite, imageCredit } from "./entities.js";
function nameStatus(m){return m.nameStatus==="provisional-zh"?"中文暂译，台服标准名待核实":/community/i.test(m.nameStatus||"")?"台服玩家资料名称对照":"旧台服客户端名称对照";}
function monsterPicker(parent,data,onPick,visuals={}) {
  const detail=onPick?null:sidePanel(parent,"怪物详细资料",()=>{});
  function showMonster(m){detail.body.replaceChildren();detail.body.append(element("h3",`Lv.${m.level} ${m.name}`));const art=visuals.monsters?.[m.id],img=sprite(art,m.name,"ms-sprite ms-sprite-detail");if(img)detail.body.append(img);imageCredit(detail.body,art);detail.body.append(element("p",`${m.region} · HP ${format(m.hp)} · 基础经验 ${format(m.exp)}`),element("p",`基础每袋 ${format(m.baseMesoMin)}～${format(m.baseMesoMax)}，平均 ${format(m.baseMesoAverage)}；基础60%掉袋时每怪期望 ${format(m.baseMesoExpectedAt60Percent)}。海外公式估算。`),element("p",`${nameStatus(m)} · ${m.traditionalName||""} · ${m.english}`,"ms-hint"));const source=m.nameSource||m.nameSources;if(source){for(const url of Array.isArray(source)?source:[source])if(typeof url==="string"&&/^https?:/.test(url)){const a=element("a","名称来源 ↗ ");a.href=url;a.target="_blank";a.rel="noopener";detail.body.append(a);}}const farm=element("a","用这只怪计算收益 ›");farm.href=new URL(`../grinding/exp-meso/?mob=${m.id}`,assetBase).href;detail.body.append(farm);detail.body.append(element("h4","关联地图"));for(const map of m.mapNames||[]){const a=element("a",`${map.name}${map.nameStatus==="provisional-zh"?"〔暂译〕":""}（${map.id}）`);a.href=`https://maplestory.io/api/GMS/270/map/${map.id}`;a.target="_blank";a.rel="noopener";const p=element("p");p.append(a);detail.body.append(p);}detail.body.append(element("p",`${m.currentEvidence?"HP／EXP已与TMS284第三方基础字段对照；地图与掉落不在核实范围。":"数值GMS270参考，台服现行配置待核实。"}`,"ms-hint"));detail.open();}
  const controls=element("div",undefined,"ms-grid");parent.append(controls);
  const search=field(controls,"query","怪物名称 / 等级 / ID","",null,"search"),region=select(controls,"region","地区",[["","全部地区"],...[...new Set(data.monsters.map(m=>m.region))].map(r=>[r,r])]);
  const count=element("p","","ms-hint"),list=element("div",undefined,"ms-monster-list");parent.append(count,list);
  const render=()=>{list.replaceChildren();const q=search.value.trim().toLowerCase();const rows=data.monsters.filter(m=>(!region.value||m.region===region.value)&&[m.name,m.traditionalName,m.english,m.id,m.level,...(m.aliases||[])].join(" ").toLowerCase().includes(q));count.textContent=`${rows.length} / ${data.monsters.length} 种 · 枫币为海外公式估算；名称与数值来源见详情。`;
    for(const m of rows){const card=element("div",undefined,"ms-monster-row"),img=sprite(visuals.monsters?.[m.id],m.name);if(img)card.append(img);const info=element("div");info.append(element("strong",`Lv.${m.level} ${m.name}`),element("small",`${m.region} · EXP ${format(m.exp)} · 每袋 ${format(m.baseMesoMin)}～${format(m.baseMesoMax)}（均 ${format(m.baseMesoAverage)}）`));if(m.nameStatus==="provisional-zh")info.append(element("small",`中文暂译 · ${m.english}`));card.append(info);button(card,onPick?"选用":"详情",()=>onPick?onPick(m):showMonster(m));list.append(card);}
  };search.addEventListener("input",render);region.addEventListener("change",render);render();
}

export { monsterPicker };
