import { C } from "./runtime.js";
import { num, format, gain, element, field, select, read, setValues, table, button, details } from "./ui.js";
import { sidePanel } from "./panels.js";
import { pasteBox } from "./image-import.js";
import { onRemove } from "./lifecycle.js";
const equipmentFields = [["main","平主属性"],["sub","平副属性"],["all","平全属性"],["attack","平攻／魔攻"],["mainPct","主属性 %"],["subPct","副属性 %"],["allPct","全属性 %"],["attackPct","攻击力 %"],["damage","伤害 %"],["boss","BOSS 伤 %"],["normal","一般怪物伤 %"],["critRate","爆率 %"],["critDamage","爆伤 %"],["fixedMain","不吃%主属"],["fixedSub","不吃%副属"],["fixedAttack","不吃%攻击"]];
function mountDamage(root) {
  const library=window.MSScreenshotLibrary?.create(root,{element,button});root.msScreenshotLibrary=library;if(library)onRemove(root,()=>library.dispose());
  root.append(element("h2","角色能力值 · 换装比较"));
  const toolbar=element("div",undefined,"ms-toolbar");root.append(toolbar);
  const workspace=element("div",undefined,"ms-workspace"), editor=element("div",undefined,"ms-editor"), rail=element("aside",undefined,"ms-results-rail");workspace.append(editor,rail);root.append(workspace);
  const top=element("div",undefined,"ms-grid ms-grid-three");editor.append(top);
  select(top,"mainStat","主属性",[["DEX","敏捷 DEX"],["STR","力量 STR"],["INT","智力 INT"],["LUK","幸运 LUK"]]);
  select(top,"subStat","副属性",[["STR","力量 STR"],["DEX","敏捷 DEX"],["INT","智力 INT"],["LUK","幸运 LUK"]]);
  select(top,"attackType","攻击类型",[["物攻","物理攻击"],["魔攻","魔法攻击"]]);
  const status=element("p","演示模板 · 使用自己的截图时会清除演示数值，防止混用。","ms-tag");editor.append(status);let demo=true;
  const guide=element("div",undefined,"ms-import-guide");guide.append(element("strong","录入顺序：①角色面板 → ②三项悬浮明细 → ③比较装备"),element("p","整张面板只有合计，算不出基础值和百分比。在游戏中把鼠标分别移到主属性、副属性、攻击力的数值上，截下弹出的提示框；也可照提示手填三项明细。","ms-hint"));editor.append(guide);
  const steps=element("div",undefined,"ms-import-steps"),stepButtons=[];guide.append(steps);
  const profile=element("div",undefined,"ms-grid ms-profile");editor.append(profile);
  const profileFields=[["main","面板主属性",50000],["sub","面板副属性",5000],["attack","实际物攻／魔攻",4000],["critRate","爆率 %",100],["critDamage","爆伤 %",80],["damage","伤害 %",100],["boss","BOSS 伤 %",300],["normal","一般怪物伤 %",50],["ied","面板无视 %",95],["final","面板终伤 %",80]];
  profileFields.forEach(([k,l,v])=>field(profile,k,l,v));
  editor.append(element("h3","悬浮明细 · 基础 / 百分比 / 固定值"));
  const split=element("div",undefined,"ms-split");editor.append(split);
  const breakdownImporters=new Map(),contextImporters=new Set(),splitKinds=[["main","主属性","fixedMain",7500,300,20000],["sub","副属性","fixedSub",2500,100,0],["attack","攻击／魔攻","fixedAttack",2000,100,0]];
  for(const [kind,label,fixed,base,pct,f] of splitKinds){
    const row=element("div",undefined,"ms-split-row");row.dataset.kind=kind;split.append(row);
    field(row,kind+"Base",label+"基础",base);field(row,kind+"Pct","总百分比 %",pct);field(row,fixed,"不吃%的固定值",f);
    const panel=sidePanel(root,label+"悬浮明细",(body,close,footer)=>{
      body.append(element("p",`在游戏角色能力值页，把鼠标移到${label}数值上，截取弹出的悬浮提示框。需要“套用中的数值”里的基本数值、% 数值、% 未套用数值；不是再截整张能力值面板。`,"ms-hint"));
      const draft=element("div",undefined,"ms-grid");body.append(draft);
      for(const [k,l]of[["total","当前面板合计"],["base","受%影响的基础值"],["pct","总百分比 %"],["fixed","不吃%的固定值"]])field(draft,k,l,k==="fixed"?0:"");
      const message=element("p","识别后请核对草稿；当前面板合计须来自自己的角色面板。","ms-hint");message.setAttribute("role","status");footer.append(message);
      const importer=pasteBox(body,"breakdown",label+"提示截图",draft,()=>read(top),()=>{message.className="ms-hint";message.textContent="草稿已填入；固定值未列出时默认为 0。核对后点“填回明细”。";},text=>{const total=draft.querySelector('[data-field="total"]');if(!total.value.trim()&&!demo)total.value=profile.querySelector(`[data-field="${kind}"]`).value;return C.parseBreakdown(text,kind);},{fixed:0});
      breakdownImporters.set(kind,importer);contextImporters.add(importer);
      body.append(element("p","不吃%的固定值默认 0，截图有数值时自动覆盖。合计、基础和百分比须填写实际值；填回时会校验明细与面板是否相符。","ms-hint"));
      button(footer,"核对并填回明细",()=>{try{
        if(!importer.canConfirm())throw new Error("请先提取本次截图／文字，或手动核对并修改明细后确认");
        const raw=Object.fromEntries([...draft.querySelectorAll("input")].map(i=>[i.dataset.field,i.value]));
        if(!raw.total.trim())throw new Error("还缺当前面板合计：请打开角色能力值面板，抄入本项实际合计；拆分截图通常没有这个值。");
        const v=C.validateBreakdown(raw);if(demo)startOwn();
        setValues(profile,{[kind]:v.total});setValues(split,{[kind+"Base"]:v.base,[kind+"Pct"]:v.pct,[fixed]:v.fixed});calculate();close();
      }catch(e){message.textContent=e.message;message.className="ms-error";const missing=[...draft.querySelectorAll("input")].find(i=>!i.value.trim());importer.showDraft(missing?.dataset.field||"total");}});
    });button(row,"粘贴明细 ›",panel.open);
    const shortcut=button(steps,label+"明细 ›",panel.open);shortcut.dataset.kind=kind;stepButtons.push({kind,label,fixed,button:shortcut});
  }
  editor.append(element("p","基础值以悬浮提示为准；总百分比包含全属性%。固定值可来自符文等，按实际提示分组，不按来源名称猜测。","ms-hint"));
  const equipment=element("div",undefined,"ms-equipment");editor.append(equipment);
  function equipmentCard(title){
    const card=element("section",undefined,"ms-card");equipment.append(card);card.append(element("h3",title));
    const actions=element("div",undefined,"ms-toolbar");card.append(actions);
    const inputs=element("div",undefined,"ms-grid");card.append(inputs);
    equipmentFields.forEach(([k,l])=>field(inputs,k,l,0));field(inputs,"ied","独立无视 %","","多条逗号分隔，如 30,20","text");field(inputs,"final","独立终伤 %","","独立来源，非面板总值","text");
    const panel=sidePanel(root,title+"识图",(body,close,footer)=>{
      const draft=element("div",undefined,"ms-grid");
      const cells=element("p","装备未列出的数值默认 0；独立无视／终伤留空表示没有该来源。灵魂、套装与特殊效果需另行核对。","ms-hint");
      const importer=pasteBox(body,"equipment",title,draft,()=>read(top),()=>{cells.textContent="草稿已填入，未列出的数值已补 0；核对后点一次按钮即可填回。";},undefined,C.emptyEquipment());
      contextImporters.add(importer);
      equipmentFields.forEach(([k,l])=>field(draft,k,l,0));field(draft,"ied","独立无视 %","","无则留空，无需填写","text");field(draft,"final","独立终伤 %","","无则留空，无需填写","text");body.append(draft);footer.append(cells);
      button(footer,"确认替换这件装备",()=>{if(!importer.canConfirm()){cells.textContent="请先提取本次截图／文字，或手动核对并修改草稿后确认";importer.showDraft();return;}setValues(inputs,{...C.emptyEquipment(),...read(draft)});status.textContent=`已将核对后的${title}草稿填回计算器`;calculate();close();});
    });button(actions,"粘贴截图 ›",panel.open);button(actions,"清空",()=>{setValues(inputs,C.emptyEquipment());calculate();});return inputs;
  }
  const old=equipmentCard("当前装备"),next=equipmentCard("准备替换的装备");
  editor.append(element("p","当前面板须包含旧装备。装备平值填合计；平全属性不要又计入平主／副属。新增／失去的套装与其他来源一起计入。","ms-hint"));
  const target=element("div",undefined,"ms-grid");editor.append(element("h3","目标与技能条件"),target);
  field(target,"bossDefense","BOSS 防御率 %",300);field(target,"normalDefense","一般怪物防御率 %",10);field(target,"skillIed","技能额外独立无视 %","","未计入面板的来源，逗号分隔","text");select(target,"guaranteedCrit","技能爆击",[["0","按面板爆率"],["1","该技能必定爆击"]]);
  const error=element("p","","ms-error");error.setAttribute("role","alert");const output=element("output");output.setAttribute("aria-live","polite");rail.append(element("h3","即时结果"));button(rail,"重新计算",()=>calculate());rail.append(error,output);
  const more=sidePanel(root,"单项属性收益",body=>{body.append(element("p","以当前角色为基准，单独增加一项；不是把本次换装后的模板再增加。","ms-hint"));});button(rail,"查看各属性收益 ›",()=>{calculate();more.open();});
  rail.append(element("p","普通单主属性职业的平均伤害比例。若更换冷却、攻速、技能等级、武器类型、AUT/ARC或触发机制，请另核对；不是实战 DPS。","ms-hint"));
  function startOwn(){demo=false;for(const importer of breakdownImporters.values())importer.invalidate();for(const area of [profile,split])for(const i of area.querySelectorAll("input"))i.value=i.dataset.field.startsWith("fixed")?0:"";status.textContent="自己的角色 · 请补全面板与三项明细，固定值默认 0";output.replaceChildren();}
  function calculate(){error.textContent="";output.replaceChildren();more.body.querySelectorAll(".ms-scroll").forEach(x=>x.remove());
    const missing=[];
    for(const step of stepButtons){const values=read(split),total=profile.querySelector(`[data-field="${step.kind}"]`).value;const complete=[step.kind+"Base",step.kind+"Pct",step.fixed].every(k=>split.querySelector(`[data-field="${k}"]`).value.trim());let valid=false;
      if(complete&&total.trim())try{C.validateBreakdown({total,base:values[step.kind+"Base"],pct:values[step.kind+"Pct"],fixed:values[step.fixed]});valid=true;}catch{}
      step.button.textContent=`${step.label}明细 · ${demo?"演示值":valid?"已填":"待补"} ›`;step.button.dataset.complete=String(valid&&!demo);if(!valid)missing.push(step.label);
    }
    try{
    if([...profile.querySelectorAll("input")].some(i=>!i.value.trim()))throw new Error(`角色面板仍有空项，请补齐；${missing.length?`还需${missing.join("、")}悬浮明细。`:""}缺失字段不会按0或演示值计算。`);
    if(missing.length)throw new Error(`还需${missing.join("、")}悬浮明细：点击上方对应入口，粘贴提示框或手填基础值／总百分比／固定值。补齐前无法准确计算换装。`);
    const p={...read(profile),...read(split)};if(read(top).mainStat===read(top).subStat)throw new Error("主属性和副属性不能相同");
    for(const [k,label,f]of splitKinds){const v=C.validateBreakdown({total:p[k],base:p[k+"Base"],pct:p[k+"Pct"],fixed:p[f]});if(Math.abs(v.residual)>3)output.append(element("p",`${label}明细与面板相差${format(v.residual)}，可能含显示取整；保留面板合计，收益为近似。`,"ms-hint"));}
    const n=C.replace(p,read(old),read(next)),t=read(target),shared={skillIed:t.skillIed,guaranteedCrit:t.guaranteedCrit==="1"},bt={...shared,boss:true,defense:t.bossDefense},nt={...shared,boss:false,defense:t.normalDefense};
    const bosses=C.compare(p,n,bt),normal=C.compare(p,n,nt),card=element("div",undefined,"ms-result");card.append(element("span","换装 · BOSS 平均伤害"),element("div",gain(bosses.gain),"ms-gain"),element("span",`一般怪物：${gain(normal.gain)}`));output.append(card);
    table(output,["属性","当前","换装后"],[["主属性",format(p.main),format(n.main)],["副属性",format(p.sub),format(n.sub)],["实际攻击",format(p.attack),format(n.attack)],["无视 %",format(p.ied),format(n.ied)],["终伤 %",format(p.final),format(n.final)]]);
    const changes=[["平主属 +100",{main:100}],["不吃%主属 +100",{fixedMain:100}],["主属 +1%",{mainPct:1}],["全属性 +1%",{allPct:1}],["平攻击 +10",{attack:10}],["攻击 +1%",{attackPct:1}],["伤害 +10%",{damage:10}],["BOSS伤 +10%",{boss:10}],["一般怪物伤 +10%",{normal:10}],["爆率 +5%",{critRate:5}],["爆伤 +1%",{critDamage:1}],["独立无视30%",{ied:"30"}],["独立终伤10%",{final:"10"}]];
    table(more.body,["新增属性","BOSS","一般怪物"],changes.map(([l,v])=>{const q=C.replace(p,{},v);return[l,gain(C.compare(p,q,bt).gain),gain(C.compare(p,q,nt).gain)];}));
  }catch(e){error.textContent=e.message;}}
  const panel=sidePanel(root,"角色面板识图",(body,close,footer)=>{
    body.append(element("p","整张能力值面板只识别合计。主／副属性、攻击的拆分请使用旁边“粘贴明细”。","ms-hint"));const draft=element("div",undefined,"ms-grid");
    const importer=pasteBox(body,"profile","角色面板截图",draft,()=>read(top),()=>{},text=>{for(const i of draft.querySelectorAll("input"))i.value="";return C.parseText(text,"profile",read(top).mainStat,read(top).subStat,read(top).attackType);});
    contextImporters.add(importer);
    profileFields.forEach(([k,l])=>field(draft,k,l,""));draft.addEventListener("input",()=>importer.allowManual());body.append(draft);
    const importStatus=element("p","识别结果先进入待确认草稿，核对后再填回角色。","ms-hint");importStatus.setAttribute("role","status");footer.append(importStatus);
    button(footer,"确认填回角色",()=>{if(!importer.canConfirm()){importStatus.textContent="请先提取本次截图／文字，或手动核对并修改草稿后确认";importer.showDraft();return;}startOwn();const values=Object.fromEntries([...draft.querySelectorAll("input")].filter(i=>i.value.trim()).map(i=>[i.dataset.field,Number(i.value)]));setValues(profile,values);status.textContent="已导入角色合计 · 下一步补齐主属性、副属性和攻击力明细";calculate();close();tabButtons[0].click();guide.scrollIntoView({block:"nearest"});});
  });
  button(toolbar,"粘贴角色面板 ›",panel.open);button(toolbar,"填写自己的角色",()=>{startOwn();calculate();});
  if(library)button(toolbar,"我的截图",()=>library.open());
  button(toolbar,"保存角色",()=>{try{localStorage.setItem("mswiki-character-v2",JSON.stringify({profile:read(profile),split:read(split),selectors:read(top),target:read(target),demo,missing:[...profile.querySelectorAll('input'),...split.querySelectorAll('input')].filter(i=>!i.value.trim()).map(i=>i.dataset.field)}));status.textContent="已保存角色数值到此浏览器；截图由“我的截图”单独管理";}catch(e){status.textContent="浏览器阻止保存";}});
  button(toolbar,"读取角色",()=>{try{const saved=JSON.parse(localStorage.getItem("mswiki-character-v2"));if(!saved){status.textContent="没有新版角色存档，请先填写并保存";return;}for(const importer of contextImporters)importer.invalidate();demo=!!saved.demo;setValues(profile,saved.profile);setValues(split,saved.split);setValues(top,saved.selectors);setValues(target,saved.target);for(const k of saved.missing||[]){setValues(profile,{[k]:""});setValues(split,{[k]:""});}status.textContent=demo?"已读取演示模板":"已读取自己的角色";calculate();}catch(e){status.textContent="存档无法读取，请重新填写";}});
  const allChildren=[...editor.children],gearAt=allChildren.indexOf(equipment),targetAt=allChildren.indexOf(target)-1;
  const tabs=element("div",undefined,"ms-tabs");tabs.setAttribute("role","tablist");editor.prepend(tabs);
  const ranges=[allChildren.slice(0,gearAt),allChildren.slice(gearAt,targetAt),allChildren.slice(targetAt)];
  const tabButtons=[],panels=[];
  for(const [i,title]of["角色与明细","装备比较","目标与技能"].entries()){
    const section=element("section");section.setAttribute("role","tabpanel");section.id=`damage-tab-${i}`;section.hidden=i!==0;ranges[i].forEach(x=>section.append(x));editor.append(section);panels.push(section);
    const b=button(tabs,title,()=>{panels.forEach((p,j)=>p.hidden=i!==j);tabButtons.forEach((b,j)=>{b.setAttribute("aria-selected",String(i===j));b.tabIndex=i===j?0:-1;});});b.setAttribute("role","tab");b.setAttribute("aria-controls",section.id);b.setAttribute("aria-selected",String(i===0));b.tabIndex=i===0?0:-1;tabButtons.push(b);
  }
  tabs.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();const i=tabButtons.indexOf(document.activeElement),n=e.key==="Home"?0:e.key==="End"?2:(i+(e.key==="ArrowRight"?1:2))%3;tabButtons[n].click();tabButtons[n].focus();});
  top.addEventListener("change",e=>{const kind={mainStat:"main",subStat:"sub",attackType:"attack"}[e.target.dataset.field];if(kind){for(const importer of contextImporters)importer.invalidate();setValues(profile,{[kind]:""});const fixed=splitKinds.find(x=>x[0]===kind)[2];setValues(split,{[kind+"Base"]:"",[kind+"Pct"]:"",[fixed]:0});demo=false;status.textContent="属性类型已更改 · 请重新录入对应面板合计与悬浮明细";}});
  profile.addEventListener("input",e=>{breakdownImporters.get(e.target.dataset.field)?.invalidate();});
  editor.addEventListener("input",calculate);editor.addEventListener("change",calculate);calculate();
}

export { mountDamage };
