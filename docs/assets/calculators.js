(function () {
  "use strict";
  if (window.__msCalculators) return;
  window.__msCalculators = true;
  const script = document.currentScript;
  const assetBase = new URL(".", script.src);
  const C = window.MSCalc;
  const num = value => Number(value || 0);
  const format = n => Number(n).toLocaleString("zh-CN", {maximumFractionDigits: 2});
  const gain = n => n === null ? "基准伤害为 0，无法比较" : `${n >= 0 ? "+" : ""}${n.toFixed(3)}%`;
  const hpUnit=n=>n>=1e12?`${Number((n/1e12).toPrecision(3))} 兆`:n>=1e8?`${Number((n/1e8).toPrecision(3))} 亿`:format(n);
  function element(tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function field(parent, key, label, value, hint, type = "number") {
    const wrap = element("label", undefined, "ms-field");
    wrap.append(element("span", label));
    const input = document.createElement("input");
    input.type = type; input.dataset.field = key; input.value = value;
    if (type === "number") { input.step = "any"; input.inputMode = "decimal"; }
    wrap.append(input);
    if (hint) wrap.append(element("small", hint));
    parent.append(wrap);
    return input;
  }
  function select(parent, key, label, options) {
    const wrap = element("label", undefined, "ms-field"); wrap.append(element("span", label));
    const input = document.createElement("select"); input.dataset.field = key;
    for (const [value, text] of options) {const o = element("option", text);o.value = value;input.append(o);}
    wrap.append(input);parent.append(wrap);return input;
  }
  function read(parent) {
    return Object.fromEntries([...parent.querySelectorAll("[data-field]")].map(input => [input.dataset.field, input.type === "number" ? num(input.value) : input.value]));
  }
  function setValues(parent, values) {
    for (const [key, value] of Object.entries(values)) {
      const input = [...parent.querySelectorAll("[data-field]")].find(el => el.dataset.field === key);
      if (input) input.value = value;
    }
  }
  function table(parent, heads, rows) {
    const scroll = element("div", undefined, "ms-scroll"), t = document.createElement("table");
    const head = document.createElement("thead"), tr = document.createElement("tr");
    heads.forEach(h => tr.append(element("th", h)));head.append(tr);t.append(head);
    const body = document.createElement("tbody");
    rows.forEach(row => {const tr = document.createElement("tr");row.forEach(cell => tr.append(element("td", cell)));body.append(tr);});t.append(body);scroll.append(t);parent.append(scroll);return body;
  }
  function button(parent, text, click) {const b = element("button", text);b.type="button";b.addEventListener("click",click);parent.append(b);return b;}
  function details(parent, title) {const d = document.createElement("details");d.open=true;d.append(element("summary",title));parent.append(d);return d;}
  function pasteBox(parent, mode, label, destination, selectors, onChange) {
    const box = element("div", undefined, "ms-paste");box.tabIndex=0;box.setAttribute("aria-label", label);
    box.append(element("strong", label),element("span", "点击这里，按 Ctrl+V 粘贴游戏原始截图。先裁剪到一个面板／提示框，避免微信压缩小图；也可粘贴文字。"));
    const preview = document.createElement("img");preview.alt = `${label}预览`;preview.hidden=true;box.append(preview);
    const status = element("span", "等待粘贴", "ms-hint");status.setAttribute("role","status");box.append(status);
    const progress = document.createElement("progress");progress.max=1;progress.value=0;progress.hidden=true;box.append(progress);
    const raw = document.createElement("textarea");raw.placeholder="识别原文或手动粘贴面板/装备文字";raw.setAttribute("aria-label",`${label}原文`);box.append(raw);
    let objectUrl, token = 0, pending = null;
    function apply() {
      const s = selectors();
      const parsed = C.parseText(raw.value,mode,s.mainStat,s.subStat,s.attackType);
      if(mode==="equipment")setValues(destination,C.emptyEquipment());
      setValues(destination,parsed.values);
      status.textContent = `已填入 ${Object.keys(parsed.values).length} 项，请逐项校对后计算。${parsed.warnings.join("；")}`;
      onChange();
    }
    button(box,"从文字提取并填入",apply);
    const retry=button(box,"重新识别截图",()=>{if(pending) recognize(pending);});retry.disabled=true;
    button(box,"清除截图与原文",()=>{token++;pending=null;raw.value="";preview.hidden=true;preview.removeAttribute("src");if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;progress.hidden=true;retry.disabled=true;status.textContent="已清除；已填入数值仍可手动修改";});
    async function recognize(blob) {
      const attempt=++token; pending=blob;retry.disabled=true;progress.hidden=false;
      try {
        if (!window.MSScreenshotOCR) throw new Error("OCR 模块尚未加载，请刷新页面重试");
        status.textContent="正在加载本地识别模型，首次需要较长时间…";
        const result=await window.MSScreenshotOCR.recognize(blob,{onProgress: state=>{
          if(attempt!==token)return; progress.value=state.progress||0;status.textContent=`${state.status||"识别中"} ${Math.round((state.progress||0)*100)}%`;
        }});
        if(attempt!==token)return;
        raw.value=result.text;
        if((result.confidence||0)<55){status.textContent=`OCR 置信度仅 ${Math.round(result.confidence||0)}%，未自动填入。请粘贴原始清晰截图，或校正原文后手动提取。`;return;}
        apply();
        status.textContent+=` OCR 平均置信度 ${Math.round(result.confidence||0)}%，低置信度或未识别项目请手动填写。`;
      } catch(error) {if(attempt===token)status.textContent=`识别失败：${error.message}。可重试或粘贴文字、手动填写。`;}
      finally {if(attempt===token){progress.hidden=true;retry.disabled=false;}}
    }
    box.addEventListener("paste",event=>{
      const item=[...(event.clipboardData?.items||[])].find(i=>i.type.startsWith("image/"));
      if(item){event.preventDefault();const blob=item.getAsFile();if(blob.size>15*1024*1024){status.textContent="图片超过 15 MB，请先裁剪面板或装备区域";return;}
        if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(blob);preview.src=objectUrl;preview.hidden=false;recognize(blob);
      } else if(event.target!==raw){const text=event.clipboardData?.getData("text/plain");if(text){event.preventDefault();raw.value=text;apply();}}
    });
    box.addEventListener("focusout",()=>{});parent.append(box);
  }
  const equipmentFields = [["main","装备平主属"],["sub","装备平副属"],["attack","装备平攻／魔攻"],["mainPct","主属性 %"],["subPct","副属性 %"],["allPct","全属性 %"],["attackPct","攻击力 %"],["damage","伤害 %"],["boss","BOSS 伤害 %"],["normal","一般怪物伤害 %"],["critRate","爆击率 %"],["critDamage","爆击伤害 %"]];
  function mountDamage(root) {
    root.append(element("h2","角色能力值 · 换装比较"));
    const top=element("div",undefined,"ms-grid");root.append(top);
    select(top,"mainStat","主属性",[["DEX","敏捷 DEX（开拓者）"],["STR","力量 STR"],["INT","智力 INT"],["LUK","幸运 LUK"]]);
    select(top,"subStat","副属性",[["STR","力量 STR"],["DEX","敏捷 DEX"],["INT","智力 INT"],["LUK","幸运 LUK"]]);
    select(top,"attackType","攻击类型",[["物攻","物理攻击"],["魔攻","魔法攻击"]]);
    root.append(element("p","适用普通单主属职业。同职业、同技能、同目标比较；特殊职业、套装变化、冷却与攻速须另行考虑。","ms-hint"));
    root.append(element("p","当前为演示模板。截图只覆盖识别到的字段；计算前须把全部角色与拆分值换成自己的数据。","ms-tag"));
    const profile=element("div",undefined,"ms-grid");root.append(profile);
    const profileFields=[["main","当前面板主属性",50000],["sub","当前面板副属性",5000],["attack","当前实际物攻／魔攻",4000],["critRate","爆击率 %",100],["critDamage","爆击伤害 %",80],["damage","伤害 %",100],["boss","BOSS 伤害 %",300],["normal","一般怪物伤害 %",50],["ied","总无视防御 %",95],["final","面板最终伤害 %",80]];
    profileFields.forEach(([k,l,v])=>field(profile,k,l,v));
    const breakdown=details(root,"属性拆分（算装备平属／百分比时必填，示例已填写）");
    breakdown.append(element("p","从能力值悬浮提示中抄录。主／副属百分比填已经包含全属性的总和；固定属性含符文等不吃百分比部分。实际攻击填已生效的总攻击，不能拿伤害范围或战斗力代替。","ms-hint"));
    const split=element("div",undefined,"ms-grid");breakdown.append(split);
    [["mainPct","当前主属性总 %",300],["subPct","当前副属性总 %",100],["fixedMain","不吃百分比的主属性",20000],["fixedSub","不吃百分比的副属性",0],["attackPct","当前攻击力总 %",100],["fixedAttack","不吃百分比的固定攻击",0]].forEach(([k,l,v])=>field(split,k,l,v));
    const shots=details(root,"粘贴角色面板／属性提示截图");
    const profileDestination={querySelectorAll: selector=>[...profile.querySelectorAll(selector),...split.querySelectorAll(selector)]};
    pasteBox(shots,"profile","角色面板截图",profileDestination,()=>read(top),()=>{});
    const equipment=element("div",undefined,"ms-equipment");root.append(equipment);
    function equipmentCard(title) {
      const card=element("section",undefined,"ms-card");card.append(element("h3",title));equipment.append(card);
      const inputs=element("div",undefined,"ms-grid");card.append(inputs);
      equipmentFields.forEach(([k,l])=>field(inputs,k,l,0));
      field(inputs,"ied","独立无视来源 %","","多条用逗号分隔，例如 30,20","text");
      field(inputs,"final","独立最终伤害来源 %","","填独立来源，不填面板总终伤","text");
      const shots=details(card,"粘贴装备截图／文字");pasteBox(shots,"equipment",title,inputs,()=>read(top),()=>{});return inputs;
    }
    const old=equipmentCard("当前装备"),next=equipmentCard("准备替换的装备");
    root.append(element("p","装备平属、平攻填物品提示的合计，潜能／附潜／星火同类百分比相加。变化的套装、Buff或其他部位请合并到对应栏；全属性%不要又填入主属%。","ms-hint"));
    const target=element("div",undefined,"ms-grid");root.append(target);field(target,"bossDefense","BOSS 防御率 %",300);field(target,"normalDefense","一般怪物防御率 %",10);
    const error=element("p","","ms-error");error.setAttribute("role","alert");const output=element("output");output.setAttribute("aria-live","polite");
    function calculate(){error.textContent="";output.replaceChildren();try{
      if([...profile.querySelectorAll('input'),...split.querySelectorAll('input')].some(input=>input.value.trim()===""))throw new Error("请填完整角色面板与属性拆分；确认没有的项目填 0");
      const p={...read(profile),...read(split)}, n=C.replace(p,read(old),read(next)),t=read(target);
      const bosses=C.compare(p,n,{boss:true,defense:t.bossDefense}),normal=C.compare(p,n,{boss:false,defense:t.normalDefense});
      const card=element("div",undefined,"ms-result");card.append(element("span","本次换装 · BOSS 平均伤害"),element("div",gain(bosses.gain),"ms-gain"),element("span",`一般怪物：${gain(normal.gain)}`));output.append(card);
      table(output,["属性","当前","替换后"],[["主属性",format(p.main),format(n.main)],["副属性",format(p.sub),format(n.sub)],["实际攻击",format(p.attack),format(n.attack)],["总无视",`${format(p.ied)}%`,`${format(n.ied)}%`],["面板终伤",`${format(p.final)}%`,`${format(n.final)}%`]]);
      output.append(element("h3","当前模板 · 单项边际收益"));
      const changes=[["装备平主属 +100",{main:100}],["主属性 +1 个百分点",{mainPct:1}],["装备平攻击 +10",{attack:10}],["攻击力 +1 个百分点",{attackPct:1}],["伤害 +10 个百分点",{damage:10}],["BOSS 伤 +10 个百分点",{boss:10}],["一般怪物伤 +10 个百分点",{normal:10}],["爆率 +5 个百分点",{critRate:5}],["爆伤 +1 个百分点",{critDamage:1}],["新增独立无视 30%",{ied:"30"}],["新增独立终伤 10%",{final:"10"}]];
      table(output,["新增属性","打 BOSS","打一般怪物"],changes.map(([label,v])=>{const q=C.replace(p,{},v);return[label,gain(C.compare(p,q,{boss:true,defense:t.bossDefense}).gain),gain(C.compare(p,q,{boss:false,defense:t.normalDefense}).gain)];}));
      output.append(element("p","计算为固定条件下的平均伤害比例，非实战 DPS。爆率按 100%封顶；技能自带无视/爆率请计入实际值。基准防御项为0时不输出虚假提升率。","ms-hint"));
    }catch(e){error.textContent=e.message;}}
    const toolbar=element("div",undefined,"ms-toolbar");root.append(toolbar);
    button(toolbar,"计算换装与各属性收益",calculate);
    const saveStatus=element("span","","ms-hint");saveStatus.setAttribute("role","status");
    button(toolbar,"保存当前角色到此浏览器",()=>{try{localStorage.setItem("mswiki-character-v1",JSON.stringify({profile:read(profile),split:read(split),selectors:read(top),target:read(target)}));saveStatus.textContent="角色已保存在此浏览器，截图不保存";}catch(e){saveStatus.textContent="浏览器阻止保存，可继续手动计算";}});
    button(toolbar,"读取已保存的角色",()=>{try{const saved=JSON.parse(localStorage.getItem("mswiki-character-v1"));if(!saved){saveStatus.textContent="此浏览器还没有保存角色";return;}setValues(profile,saved.profile);setValues(split,saved.split);setValues(top,saved.selectors);setValues(target,saved.target);saveStatus.textContent="已读取角色模板";calculate();}catch(e){saveStatus.textContent="保存内容无法读取，请重新填写";}});
    button(toolbar,"清空角色演示数值",()=>{for(const parent of[profile,split])for(const input of parent.querySelectorAll("input"))input.value="";output.replaceChildren();saveStatus.textContent="请填入自己的面板与拆分值";});
    button(toolbar,"清空两件装备",()=>{setValues(old,C.emptyEquipment());setValues(next,C.emptyEquipment());calculate();});
    root.append(saveStatus,error,output);calculate();
  }
  async function loadData(name) {const response=await fetch(new URL(`data/${name}.json`,assetBase));if(!response.ok)throw new Error(`数据载入失败 HTTP ${response.status}`);return response.json();}
  async function mountFarm(root) {
    root.append(element("h2","狩猎收益 · 经验与枫币"));
    const inputs=element("div",undefined,"ms-grid");root.append(inputs);
    [["kills","本次击杀数",10000],["hours","狩猎时长（小时）",1],["baseExp","每只怪基础经验",3000000],["expMultiplier","经验总倍率（已含等级差等）",3],["baseMeso","每袋平均基础枫币",2000],["bagRate","金币袋生成率 %",100],["pickup","金币实际拾取率 %",100],["mesoMultiplier","枫币总倍率（已含等级差等）",2]].forEach(([k,l,v])=>field(inputs,k,l,v));
    root.append(element("p","使用最终总倍率，避免把经验券、符文、活动加成重复计算。枫币平均袋额、掉袋率、拾取率是三件事；请优先抄同地图战斗分析实测。","ms-hint"));
    const result=element("output"),error=element("p","","ms-error");result.setAttribute("aria-live","polite");
    const calculate=()=>{try{const r=C.farm(read(inputs));error.textContent="";result.replaceChildren();table(result,["指标","本次","每小时"],[["经验",format(r.exp),format(r.expPerHour)],["枫币",format(r.meso),format(r.mesoPerHour)]]);}catch(e){error.textContent=e.message;}};
    button(root,"计算收益",calculate);root.append(error,result);calculate();
    const reference=details(root,"金币袋基础参考 · 可用实测值覆盖");const referenceInputs=element("div",undefined,"ms-grid");reference.append(referenceInputs);
    field(referenceInputs,"monsterLevel","怪物等级",260);field(referenceInputs,"drop","能影响钱袋的掉宝率 %",67);
    button(reference,"按海外基础公式填袋额／掉袋率",()=>{const p=read(referenceInputs);if(p.monsterLevel<91||p.drop<0){error.textContent="此参考只覆盖91级以上，掉率须非负";return;}setValues(inputs,{baseMeso:p.monsterLevel*7.5,bagRate:Math.min(100,60*(1+p.drop/100))});calculate();});
    const dataArea=element("div");root.append(dataArea);
    try{const data=await loadData("levels");renderLevelData(dataArea,data,inputs,calculate);}catch(e){dataArea.append(element("p",e.message,"ms-error"));}
  }
  function renderLevelData(root,data,inputs,calculate) {
    root.append(element("h3","260+ 等级经验表"),element("p",data.scope||data.note||"核对区服与版本后使用。","ms-hint"));
    const planning=element("div",undefined,"ms-grid");root.append(planning);
    const level=select(planning,"currentLevel","当前等级",data.experience.map(x=>[x.level,String(x.level)]));
    const progress=field(planning,"currentProgress","当前进度 %",0);const estimate=element("output");root.append(estimate);
    button(root,"按当前狩猎速度算升级时间",()=>{try{const record=data.experience.find(x=>x.level===Number(level.value));const pct=num(progress.value),rate=C.farm(read(inputs)).expPerHour;if(pct<0||pct>100||rate<=0)throw new Error("进度须为0～100，经验速度须大于0");const remaining=Number(record.next)*(1-pct/100);estimate.textContent=`海外经验表参考：还需 ${format(remaining)} 经验，约 ${format(remaining/rate)} 小时。`;}catch(e){estimate.textContent=e.message;}});
    if(data.experience?.length)table(root,["当前等级","升到下一级所需经验（海外参考）"],data.experience.map(x=>[String(x.level),format(x.next)]));
    if(data.monsters?.length){root.append(element("h3","常用怪物 · 点击填入基础经验"));
      for(const m of data.monsters){const b=button(root,`${m.region||""} · Lv.${m.level} ${m.name} · EXP ${format(m.exp)}`,()=>{setValues(inputs,{baseExp:m.exp});calculate();});b.style.margin=".2rem";}
    }
  }
  async function mountBosses(root) {
    root.append(element("h2","BOSS 查询 · 难度、血量与主要掉落"));
    const filter=document.createElement("input");filter.type="search";filter.placeholder="搜索 BOSS、难度或掉落道具";filter.setAttribute("aria-label","筛选 BOSS 表");filter.className="ms-table-filter";root.append(filter);
    const status=element("p","载入数据…","ms-hint"),area=element("div");root.append(status,area);
    try{const data=await loadData("bosses");const rows=data.rows.slice().sort(C.bossOrder);
      const render=()=>{area.replaceChildren();const q=filter.value.trim().toLowerCase();const selected=rows.filter(x=>JSON.stringify(x).toLowerCase().includes(q));status.textContent=`${selected.length} 个难度。${data.scope||"依建议挑战阶段分组；血量不等于实际难度。"}`;
        let previousGroup;
        for(const b of selected){const group=C.bossGroup(b);if(group!==previousGroup){area.append(element("h3",["每日起步 · 组内按历史血量参考","S4 单人进度 · 官方任务分从低到高","其他周／月与高阶王 · 组内按历史血量参考","已预告 · 尚未开放"][group]));previousGroup=group;}
          const card=element("section",undefined,"ms-card");card.style.marginTop=".6rem";card.append(element("h4",`${b.boss} · ${b.difficulty}`));
          card.append(element("p",`血量：${b.currentHpEstimate?`研究估算约 ${hpUnit(b.currentHpEstimate)}`:"现版待核实"}${b.historicalHp?`；历史 ${hpUnit(b.historicalHp)}`:""}`));
          card.append(element("p",`${b.s4?`S4 进度分 ${b.s4.points} · `:""}${b.period||""}${b.timeLimitMinutes?` · ${b.timeLimitMinutes} 分钟`:""}`));
          card.append(element("p",`主要奖励：${b.representativeDrops?.join("、")||"待核实"}`));
          if(b.crystalMeso)card.append(element("p",`结晶：${format(b.crystalMeso)} 枫币 · 生效 ${b.crystalEffectiveFrom}`,"ms-hint"));
          for(const note of b.caveats||[])card.append(element("p",note,"ms-hint"));
          for(const [i,source]of(b.sources||[]).entries()){const a=element("a",`来源 ${i+1} `);a.href=source;a.target="_blank";a.rel="noopener";card.append(a);}area.append(card);
        }};filter.addEventListener("input",render);render();
    }catch(e){status.textContent=e.message;}
  }
  function mount(){for(const root of document.querySelectorAll("[data-ms-tool]")){if(root.dataset.mounted)continue;root.dataset.mounted="true";root.classList.add("ms-tool");const type=root.dataset.msTool;if(type==="damage")mountDamage(root);else if(type==="farm")mountFarm(root);else if(type==="bosses")mountBosses(root);}}
  if(typeof document$!=="undefined")document$.subscribe(mount);
  else if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
