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
  function sidePanel(parent, title, build) {
    const panel=element("section",undefined,"ms-side-panel");panel.hidden=true;panel.setAttribute("role","dialog");panel.setAttribute("aria-label",title);
    const header=element("div",undefined,"ms-panel-header");header.append(element("strong",title));panel.append(header);
    const body=element("div",undefined,"ms-panel-body");panel.append(body);parent.append(panel);let trigger;
    const close=()=>{panel.hidden=true;trigger?.focus();};button(header,"关闭 ×",close);
    panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close();}});
    const open=event=>{trigger=event?.currentTarget||document.activeElement;document.querySelectorAll(".ms-side-panel").forEach(p=>p.hidden=true);panel.hidden=false;panel.querySelector("button")?.focus();};
    build(body,close);return {open,close,body,panel};
  }
  function pasteBox(parent, mode, label, destination, selectors, onChange, parseOverride) {
    const box = element("div", undefined, "ms-paste");box.tabIndex=0;box.setAttribute("aria-label", label);
    box.append(element("strong", label),element("span", "点击这里，按 Ctrl+V 粘贴游戏原始截图。先裁剪到一个面板／提示框，避免微信压缩小图；也可粘贴文字。"));
    const preview = document.createElement("img");preview.alt = `${label}预览`;preview.hidden=true;box.append(preview);
    const status = element("span", "等待粘贴", "ms-hint");status.setAttribute("role","status");box.append(status);
    const progress = document.createElement("progress");progress.max=1;progress.value=0;progress.hidden=true;box.append(progress);
    const raw = document.createElement("textarea");raw.placeholder="识别原文或手动粘贴面板/装备文字";raw.setAttribute("aria-label",`${label}原文`);box.append(raw);
    let objectUrl, token = 0, pending = null, cropStart=null, cropRect=null, ready=false;
    raw.addEventListener("input",()=>{ready=false;});
    for(const input of destination.querySelectorAll("input"))input.addEventListener("input",()=>{ready=true;});
    const cropWrap=element("div",undefined,"ms-crop-wrap"),overlay=element("div",undefined,"ms-crop-selection");preview.replaceWith(cropWrap);cropWrap.append(preview,overlay);overlay.hidden=true;
    preview.style.touchAction="none";preview.draggable=false;
    const cropButton=button(box,"识别框选区域",async()=>{if(!pending||!cropRect)return;status.textContent="正在裁剪框选区域…";const bitmap=await createImageBitmap(pending),canvas=document.createElement("canvas");canvas.width=Math.round(cropRect.w*bitmap.width);canvas.height=Math.round(cropRect.h*bitmap.height);canvas.getContext("2d").drawImage(bitmap,cropRect.x*bitmap.width,cropRect.y*bitmap.height,canvas.width,canvas.height,0,0,canvas.width,canvas.height);bitmap.close();const blob=await new Promise(r=>canvas.toBlob(r));recognize(blob,false);});cropButton.disabled=true;
    const point=e=>{const r=preview.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};};
    preview.addEventListener("pointerdown",e=>{cropStart=point(e);preview.setPointerCapture(e.pointerId);e.preventDefault();});
    preview.addEventListener("pointermove",e=>{if(!cropStart)return;const q=point(e);cropRect={x:Math.min(q.x,cropStart.x),y:Math.min(q.y,cropStart.y),w:Math.abs(q.x-cropStart.x),h:Math.abs(q.y-cropStart.y)};overlay.hidden=false;Object.assign(overlay.style,{left:cropRect.x*100+"%",top:cropRect.y*100+"%",width:cropRect.w*100+"%",height:cropRect.h*100+"%"});});
    preview.addEventListener("pointerup",()=>{cropStart=null;cropButton.disabled=!cropRect||cropRect.w<.01||cropRect.h<.01;});
    box.append(element("small","可在预览图上拖动框选面板／套用中的数值，再点“识别框选区域”。"));
    function apply() {
      ready=false;
      const s = selectors();
      if(mode==="equipment")setValues(destination,C.emptyEquipment());
      const parsed = parseOverride ? parseOverride(raw.value) : C.parseText(raw.value,mode,s.mainStat,s.subStat,s.attackType);
      if(!Object.keys(parsed.values).length){status.textContent=parsed.warnings.join("；")||"没有识别到可填字段，请核对原文或手动填写";return;}
      if(mode==="equipment")setValues(destination,C.emptyEquipment());
      setValues(destination,parsed.values);
      status.textContent = `已填入 ${Object.keys(parsed.values).length} 项，请逐项校对。${parsed.warnings.join("；")}`;
      ready=true;onChange(parsed);
    }
    button(box,"从文字提取并填入",apply);
    const retry=button(box,"重新识别截图",()=>{if(pending) recognize(pending);});retry.disabled=true;
    button(box,"清除截图与原文",()=>{ready=false;token++;pending=null;cropRect=null;overlay.hidden=true;cropButton.disabled=true;raw.value="";preview.hidden=true;preview.removeAttribute("src");if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;progress.hidden=true;retry.disabled=true;status.textContent="已清除；已填入数值仍可手动修改";});
    async function recognize(blob, original=true) {
      ready=false;const attempt=++token; if(original)pending=blob;retry.disabled=true;progress.hidden=false;
      try {
        if (!window.MSScreenshotOCR) throw new Error("OCR 模块尚未加载，请刷新页面重试");
        status.textContent="正在加载本地识别模型，首次需要较长时间…";
        const result=await window.MSScreenshotOCR.recognize(blob,{onProgress: state=>{
          if(attempt!==token)return; progress.value=state.progress||0;status.textContent=`${state.status||"识别中"} ${Math.round((state.progress||0)*100)}%`;
        }});
        if(attempt!==token)return;
        raw.value=result.text;
        if((result.confidence||0)<55){status.textContent=`OCR 置信度仅 ${Math.round(result.confidence||0)}%，未自动填入。请粘贴原始清晰截图，或校正原文后手动提取。`;return;}
        status.textContent=`OCR 平均置信度 ${Math.round(result.confidence||0)}%。请检查原文后点击“从文字提取并填入”，不会覆盖正在编辑的数值。`;
      } catch(error) {if(attempt===token)status.textContent=`识别失败：${error.message}。可重试或粘贴文字、手动填写。`;}
      finally {if(attempt===token){progress.hidden=true;retry.disabled=false;}}
    }
    box.addEventListener("paste",event=>{
      const item=[...(event.clipboardData?.items||[])].find(i=>i.type.startsWith("image/"));
      if(item){event.preventDefault();const blob=item.getAsFile();if(blob.size>15*1024*1024){status.textContent="图片超过 15 MB，请先裁剪面板或装备区域";return;}
        cropRect=null;overlay.hidden=true;cropButton.disabled=true;if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(blob);preview.src=objectUrl;preview.hidden=false;recognize(blob);
      } else if(event.target!==raw){const text=event.clipboardData?.getData("text/plain");if(text){event.preventDefault();ready=false;raw.value=text;status.textContent="已粘贴文字，检查后点击提取";}}
    });
    parent.append(box);
    return {canConfirm:()=>ready,allowManual:()=>{ready=true;}};
  }
  const equipmentFields = [["main","平主属性"],["sub","平副属性"],["all","平全属性"],["attack","平攻／魔攻"],["mainPct","主属性 %"],["subPct","副属性 %"],["allPct","全属性 %"],["attackPct","攻击力 %"],["damage","伤害 %"],["boss","BOSS 伤 %"],["normal","一般怪物伤 %"],["critRate","爆率 %"],["critDamage","爆伤 %"],["fixedMain","不吃%主属"],["fixedSub","不吃%副属"],["fixedAttack","不吃%攻击"]];
  function mountDamage(root) {
    root.append(element("h2","角色能力值 · 换装比较"));
    const toolbar=element("div",undefined,"ms-toolbar");root.append(toolbar);
    const workspace=element("div",undefined,"ms-workspace"), editor=element("div",undefined,"ms-editor"), rail=element("aside",undefined,"ms-results-rail");workspace.append(editor,rail);root.append(workspace);
    const top=element("div",undefined,"ms-grid ms-grid-three");editor.append(top);
    select(top,"mainStat","主属性",[["DEX","敏捷 DEX"],["STR","力量 STR"],["INT","智力 INT"],["LUK","幸运 LUK"]]);
    select(top,"subStat","副属性",[["STR","力量 STR"],["DEX","敏捷 DEX"],["INT","智力 INT"],["LUK","幸运 LUK"]]);
    select(top,"attackType","攻击类型",[["物攻","物理攻击"],["魔攻","魔法攻击"]]);
    const status=element("p","演示模板 · 使用自己的截图时会清除演示数值，防止混用。","ms-tag");editor.append(status);let demo=true;
    const profile=element("div",undefined,"ms-grid ms-profile");editor.append(profile);
    const profileFields=[["main","面板主属性",50000],["sub","面板副属性",5000],["attack","实际物攻／魔攻",4000],["critRate","爆率 %",100],["critDamage","爆伤 %",80],["damage","伤害 %",100],["boss","BOSS 伤 %",300],["normal","一般怪物伤 %",50],["ied","面板无视 %",95],["final","面板终伤 %",80]];
    profileFields.forEach(([k,l,v])=>field(profile,k,l,v));
    editor.append(element("h3","悬浮明细 · 基础 / 百分比 / 固定值"));
    const split=element("div",undefined,"ms-split");editor.append(split);
    const splitKinds=[["main","主属性","fixedMain",7500,300,20000],["sub","副属性","fixedSub",2500,100,0],["attack","攻击／魔攻","fixedAttack",2000,100,0]];
    for(const [kind,label,fixed,base,pct,f] of splitKinds){
      const row=element("div",undefined,"ms-split-row");row.dataset.kind=kind;split.append(row);
      field(row,kind+"Base",label+"基础",base);field(row,kind+"Pct","总百分比 %",pct);field(row,fixed,"不吃%的固定值",f);
      const panel=sidePanel(root,label+"悬浮明细",(body,close)=>{
        body.append(element("p","粘贴鼠标停在能力值上的提示框。只取“套用数值”汇总，下面来源明细不要重复相加。","ms-hint"));
        const draft=element("div",undefined,"ms-grid");body.append(draft);
        for(const [k,l]of[["total","当前面板合计"],["base","受%影响的基础值"],["pct","总百分比 %"],["fixed","不吃%的固定值"]])field(draft,k,l,"");
        const message=element("p","","ms-error");message.setAttribute("role","status");
        const importer=pasteBox(body,"breakdown",label+"提示截图",draft,()=>read(top),()=>{},text=>{setValues(draft,{total:demo?"":profile.querySelector(`[data-field="${kind}"]`).value,base:"",pct:"",fixed:""});return C.parseBreakdown(text,kind);});
        body.append(element("p","没有显示某项时，先确认游戏确实未套用，再填 0；不可把识别缺失当成 0。百分比显示取整可能导致小幅差异。","ms-hint"));
        button(body,"核对并填回明细",()=>{try{
          if(!importer.canConfirm())throw new Error("请先提取本次截图／文字，或手动核对并修改明细后确认");
          const raw=Object.fromEntries([...draft.querySelectorAll("input")].map(i=>[i.dataset.field,i.value]));
          const v=C.validateBreakdown(raw);if(demo)startOwn();
          setValues(profile,{[kind]:v.total});setValues(split,{[kind+"Base"]:v.base,[kind+"Pct"]:v.pct,[fixed]:v.fixed});calculate();close();
        }catch(e){message.textContent=e.message;}});body.append(message);
      });button(row,"粘贴明细 ›",panel.open);
    }
    editor.append(element("p","基础值以悬浮提示为准；总百分比包含全属性%。固定值可来自符文等，按实际提示分组，不按来源名称猜测。","ms-hint"));
    const equipment=element("div",undefined,"ms-equipment");editor.append(equipment);
    function equipmentCard(title){
      const card=element("section",undefined,"ms-card");equipment.append(card);card.append(element("h3",title));
      const actions=element("div",undefined,"ms-toolbar");card.append(actions);
      const inputs=element("div",undefined,"ms-grid");card.append(inputs);
      equipmentFields.forEach(([k,l])=>field(inputs,k,l,0));field(inputs,"ied","独立无视 %","","多条逗号分隔，如 30,20","text");field(inputs,"final","独立终伤 %","","独立来源，非面板总值","text");
      const panel=sidePanel(root,title+"识图",(body,close)=>{
        const draft=element("div",undefined,"ms-grid");
        const cells=element("p","请逐项核对草稿；缺失属性不会自动补齐。灵魂、套装与特殊效果需另行确认。","ms-hint");
        const importer=pasteBox(body,"equipment",title,draft,()=>read(top),()=>{});
        draft.addEventListener("input",()=>importer.allowManual());
        equipmentFields.forEach(([k,l])=>field(draft,k,l,0));field(draft,"ied","独立无视 %","",null,"text");field(draft,"final","独立终伤 %","",null,"text");body.append(draft,cells);
        button(body,"确认替换这件装备",()=>{if(!importer.canConfirm()){cells.textContent="请先提取本次截图／文字，或手动核对并修改草稿后确认";return;}setValues(inputs,{...C.emptyEquipment(),...read(draft)});calculate();close();});
      });button(actions,"粘贴截图 ›",panel.open);button(actions,"清空",()=>{setValues(inputs,C.emptyEquipment());calculate();});return inputs;
    }
    const old=equipmentCard("当前装备"),next=equipmentCard("准备替换的装备");
    editor.append(element("p","当前面板须包含旧装备。装备平值填合计；平全属性不要又计入平主／副属。新增／失去的套装与其他来源一起计入。","ms-hint"));
    const target=element("div",undefined,"ms-grid");editor.append(element("h3","目标与技能条件"),target);
    field(target,"bossDefense","BOSS 防御率 %",300);field(target,"normalDefense","一般怪物防御率 %",10);field(target,"skillIed","技能额外独立无视 %","","未计入面板的来源，逗号分隔","text");select(target,"guaranteedCrit","技能爆击",[["0","按面板爆率"],["1","该技能必定爆击"]]);
    const error=element("p","","ms-error");error.setAttribute("role","alert");const output=element("output");output.setAttribute("aria-live","polite");rail.append(element("h3","即时结果"));button(rail,"重新计算",()=>calculate());rail.append(error,output);
    const more=sidePanel(root,"单项属性收益",body=>{body.append(element("p","以当前角色为基准，单独增加一项；不是把本次换装后的模板再增加。","ms-hint"));});button(rail,"查看各属性收益 ›",()=>{calculate();more.open();});
    rail.append(element("p","普通单主属性职业的平均伤害比例。若更换冷却、攻速、技能等级、武器类型、AUT/ARC或触发机制，请另核对；不是实战 DPS。","ms-hint"));
    function startOwn(){demo=false;for(const area of [profile,split])for(const i of area.querySelectorAll("input"))i.value="";status.textContent="自己的角色 · 请补全面板与三项明细；确认没有的值填 0";output.replaceChildren();}
    function calculate(){error.textContent="";output.replaceChildren();more.body.querySelectorAll(".ms-scroll").forEach(x=>x.remove());try{
      if([...profile.querySelectorAll("input"),...split.querySelectorAll("input")].some(i=>!i.value.trim()))throw new Error("请补全角色与三项明细；未识别字段不会沿用演示值");
      const p={...read(profile),...read(split)};if(read(top).mainStat===read(top).subStat)throw new Error("主属性和副属性不能相同");
      for(const [k,label,f]of splitKinds){const v=C.validateBreakdown({total:p[k],base:p[k+"Base"],pct:p[k+"Pct"],fixed:p[f]});if(Math.abs(v.residual)>3)output.append(element("p",`${label}明细与面板相差${format(v.residual)}，可能含显示取整；保留面板合计，收益为近似。`,"ms-hint"));}
      const n=C.replace(p,read(old),read(next)),t=read(target),shared={skillIed:t.skillIed,guaranteedCrit:t.guaranteedCrit==="1"},bt={...shared,boss:true,defense:t.bossDefense},nt={...shared,boss:false,defense:t.normalDefense};
      const bosses=C.compare(p,n,bt),normal=C.compare(p,n,nt),card=element("div",undefined,"ms-result");card.append(element("span","换装 · BOSS 平均伤害"),element("div",gain(bosses.gain),"ms-gain"),element("span",`一般怪物：${gain(normal.gain)}`));output.append(card);
      table(output,["属性","当前","换装后"],[["主属性",format(p.main),format(n.main)],["副属性",format(p.sub),format(n.sub)],["实际攻击",format(p.attack),format(n.attack)],["无视 %",format(p.ied),format(n.ied)],["终伤 %",format(p.final),format(n.final)]]);
      const changes=[["平主属 +100",{main:100}],["不吃%主属 +100",{fixedMain:100}],["主属 +1%",{mainPct:1}],["全属性 +1%",{allPct:1}],["平攻击 +10",{attack:10}],["攻击 +1%",{attackPct:1}],["伤害 +10%",{damage:10}],["BOSS伤 +10%",{boss:10}],["一般怪物伤 +10%",{normal:10}],["爆率 +5%",{critRate:5}],["爆伤 +1%",{critDamage:1}],["独立无视30%",{ied:"30"}],["独立终伤10%",{final:"10"}]];
      table(more.body,["新增属性","BOSS","一般怪物"],changes.map(([l,v])=>{const q=C.replace(p,{},v);return[l,gain(C.compare(p,q,bt).gain),gain(C.compare(p,q,nt).gain)];}));
    }catch(e){error.textContent=e.message;}}
    const panel=sidePanel(root,"角色面板识图",(body,close)=>{
      body.append(element("p","整张能力值面板只识别合计。主／副属性、攻击的拆分请使用旁边“粘贴明细”。","ms-hint"));const draft=element("div",undefined,"ms-grid");
      const importer=pasteBox(body,"profile","角色面板截图",draft,()=>read(top),()=>{},text=>{for(const i of draft.querySelectorAll("input"))i.value="";return C.parseText(text,"profile",read(top).mainStat,read(top).subStat,read(top).attackType);});
      profileFields.forEach(([k,l])=>field(draft,k,l,""));draft.addEventListener("input",()=>importer.allowManual());body.append(draft);
      const importStatus=element("p","","ms-error");body.append(importStatus);
      button(body,"确认填回角色",()=>{if(!importer.canConfirm()){importStatus.textContent="请先提取本次截图／文字，或手动核对并修改草稿后确认";return;}if(demo)startOwn();const values=Object.fromEntries([...draft.querySelectorAll("input")].filter(i=>i.value.trim()).map(i=>[i.dataset.field,Number(i.value)]));setValues(profile,values);calculate();close();});
    });
    button(toolbar,"粘贴角色面板 ›",panel.open);button(toolbar,"填写自己的角色",()=>{startOwn();calculate();});
    button(toolbar,"保存角色",()=>{try{localStorage.setItem("mswiki-character-v2",JSON.stringify({profile:read(profile),split:read(split),selectors:read(top),target:read(target),demo,missing:[...profile.querySelectorAll('input'),...split.querySelectorAll('input')].filter(i=>!i.value.trim()).map(i=>i.dataset.field)}));status.textContent="已保存数值到此浏览器；截图不保存";}catch(e){status.textContent="浏览器阻止保存";}});
    button(toolbar,"读取角色",()=>{try{const saved=JSON.parse(localStorage.getItem("mswiki-character-v2"));if(!saved){status.textContent="没有新版角色存档，请先填写并保存";return;}demo=!!saved.demo;setValues(profile,saved.profile);setValues(split,saved.split);setValues(top,saved.selectors);setValues(target,saved.target);for(const k of saved.missing||[]){setValues(profile,{[k]:""});setValues(split,{[k]:""});}status.textContent=demo?"已读取演示模板":"已读取自己的角色";calculate();}catch(e){status.textContent="存档无法读取，请重新填写";}});
    const allChildren=[...editor.children],gearAt=allChildren.indexOf(equipment),targetAt=allChildren.indexOf(target)-1;
    const tabs=element("div",undefined,"ms-tabs");tabs.setAttribute("role","tablist");editor.prepend(tabs);
    const ranges=[allChildren.slice(0,gearAt),allChildren.slice(gearAt,targetAt),allChildren.slice(targetAt)];
    const tabButtons=[],panels=[];
    for(const [i,title]of["角色与明细","装备比较","目标与技能"].entries()){
      const section=element("section");section.setAttribute("role","tabpanel");section.id=`damage-tab-${i}`;section.hidden=i!==0;ranges[i].forEach(x=>section.append(x));editor.append(section);panels.push(section);
      const b=button(tabs,title,()=>{panels.forEach((p,j)=>p.hidden=i!==j);tabButtons.forEach((b,j)=>{b.setAttribute("aria-selected",String(i===j));b.tabIndex=i===j?0:-1;});});b.setAttribute("role","tab");b.setAttribute("aria-controls",section.id);b.setAttribute("aria-selected",String(i===0));b.tabIndex=i===0?0:-1;tabButtons.push(b);
    }
    tabs.addEventListener("keydown",e=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;e.preventDefault();const i=tabButtons.indexOf(document.activeElement),n=e.key==="Home"?0:e.key==="End"?2:(i+(e.key==="ArrowRight"?1:2))%3;tabButtons[n].click();tabButtons[n].focus();});
    editor.addEventListener("input",calculate);editor.addEventListener("change",calculate);calculate();
  }
  async function loadData(name) {const response=await fetch(new URL(`data/${name}.json`,assetBase));if(!response.ok)throw new Error(`数据载入失败 HTTP ${response.status}`);return response.json();}
  function monsterPicker(parent,data,onPick) {
    const detail=onPick?null:sidePanel(parent,"怪物详细资料",()=>{});
    function showMonster(m){detail.body.replaceChildren();detail.body.append(element("h3",`Lv.${m.level} ${m.name}`),element("p",`${m.region} · HP ${format(m.hp)} · 基础经验 ${format(m.exp)}`),element("p",`基础每袋 ${format(m.baseMesoMin)}～${format(m.baseMesoMax)}，平均 ${format(m.baseMesoAverage)}；基础60%掉袋时每怪期望 ${format(m.baseMesoExpectedAt60Percent)}。海外公式估算。`),element("p",m.nameStatus==="provisional-zh"?`中文暂译 · ${m.english}`:`旧台服名称对照 · ${m.english}`,"ms-hint"));const farm=element("a","用这只怪计算收益 ›");farm.href=new URL(`../grinding/exp-meso/?mob=${m.id}`,assetBase).href;detail.body.append(farm);detail.body.append(element("h4","关联地图"));for(const map of m.mapNames||[]){const a=element("a",`${map.name}${map.nameStatus==="provisional-zh"?"〔暂译〕":""}（${map.id}）`);a.href=`https://maplestory.io/api/GMS/270/map/${map.id}`;a.target="_blank";a.rel="noopener";const p=element("p");p.append(a);detail.body.append(p);}detail.body.append(element("p","数值GMS270参考，台服现行配置待核实。","ms-hint"));detail.open();}
    const controls=element("div",undefined,"ms-grid");parent.append(controls);
    const search=field(controls,"query","怪物名称 / 等级 / ID","",null,"search"),region=select(controls,"region","地区",[["","全部地区"],...[...new Set(data.monsters.map(m=>m.region))].map(r=>[r,r])]);
    const count=element("p","","ms-hint"),list=element("div",undefined,"ms-monster-list");parent.append(count,list);
    const render=()=>{list.replaceChildren();const q=search.value.toLowerCase();const rows=data.monsters.filter(m=>(!region.value||m.region===region.value)&&[m.name,m.english,m.id,m.level].join(" ").toLowerCase().includes(q));count.textContent=`${rows.length} / ${data.monsters.length} 种 · ${data.scope}`;
      for(const m of rows){const card=element("div",undefined,"ms-monster-row");const info=element("div");info.append(element("strong",`Lv.${m.level} ${m.name}`),element("small",`${m.region} · EXP ${format(m.exp)} · 每袋 ${format(m.level*6)}～${format(m.level*9)}（均 ${format(m.level*7.5)}）`));if(m.nameStatus&&(/暂译/.test(m.nameStatus)||m.nameStatus==="provisional-zh"))info.append(element("small",`中文暂译 · ${m.english}`));card.append(info);button(card,onPick?"选用":"详情",()=>onPick?onPick(m):showMonster(m));list.append(card);}
    };search.addEventListener("input",render);region.addEventListener("change",render);render();
  }
  async function mountFarm(root) {
    root.append(element("h2","狩猎收益 · 经验与枫币"));
    const tools=element("div",undefined,"ms-toolbar");root.append(tools);
    const workspace=element("div",undefined,"ms-workspace"),editor=element("div",undefined,"ms-editor"),rail=element("aside",undefined,"ms-results-rail");workspace.append(editor,rail);root.append(workspace);
    const selected=element("p","可从右侧选怪，一次填入经验与平均袋额；也可按战斗分析实测填写。","ms-hint");editor.append(selected);
    const inputs=element("div",undefined,"ms-grid");editor.append(inputs);
    [["kills","本次击杀数",10000],["hours","时长（小时）",1],["baseExp","单只基础经验",3000000],["expMultiplier","经验总倍率",3],["baseMeso","每袋平均枫币",2000],["bagRate","钱袋生成率 %",100],["pickup","实际拾取率 %",100],["mesoMultiplier","枫币总倍率",2]].forEach(([k,l,v])=>field(inputs,k,l,v));
    editor.append(element("p","总倍率含等级差、活动等生效加成。若每袋填的是已加成实测金额，枫币倍率填 1。选怪只更改基础经验／袋额，不改变倍率和拾取率。","ms-hint"));
    const result=element("output"),error=element("p","","ms-error");result.setAttribute("aria-live","polite");error.setAttribute("role","alert");rail.append(element("h3","即时收益"),error,result);
    let refreshPlan=()=>{};
    const calculate=()=>{result.replaceChildren();try{if([...inputs.querySelectorAll("input")].some(i=>!i.value.trim()))throw new Error("请补全收益参数");const r=C.farm(read(inputs));error.textContent="";table(result,["指标","本次","每小时"],[["经验",format(r.exp),format(r.expPerHour)],["枫币",format(r.meso),format(r.mesoPerHour)]]);refreshPlan();}catch(e){error.textContent=e.message;}};
    const reference=sidePanel(root,"钱袋参考设置",(body,close)=>{body.append(element("p","海外91级以上普通怪：每袋6L～9L，均值7.5L；掉袋率与金额分开。台服特殊加成请用实测覆盖。","ms-hint"));const ri=element("div",undefined,"ms-grid");body.append(ri);field(ri,"monsterLevel","怪物等级",260);field(ri,"drop","影响钱袋的掉宝率 %",67);const msg=element("p","","ms-error");button(body,"确认填回袋额与掉袋率",()=>{const p=read(ri);if(p.monsterLevel<91||p.drop<0){msg.textContent="需等级≥91，掉率≥0";return;}setValues(inputs,{baseMeso:p.monsterLevel*7.5,bagRate:Math.min(100,60*(1+p.drop/100))});calculate();close();});body.append(msg);});button(tools,"钱袋设置 ›",reference.open);
    inputs.addEventListener("input",calculate);calculate();
    try{const data=await loadData("levels");
      const requested=data.monsters.find(m=>String(m.id)===new URLSearchParams(location.search).get("mob"));if(requested){setValues(inputs,{baseExp:requested.exp,baseMeso:requested.baseMesoAverage});selected.textContent=`已选 Lv.${requested.level} ${requested.name} · 海外数值与袋额估算`;calculate();}
      const chooser=sidePanel(root,"选择练级怪物",(body,close)=>monsterPicker(body,data,m=>{setValues(inputs,{baseExp:m.exp,baseMeso:m.level*7.5});selected.textContent=`已选 Lv.${m.level} ${m.name} · ${m.region} · 每袋${format(m.level*6)}～${format(m.level*9)}，均${format(m.level*7.5)}（海外估算）`;calculate();close();}));button(tools,"选择怪物 ›",chooser.open);
      editor.append(element("h3","升级规划"));const planning=element("div",undefined,"ms-grid");editor.append(planning);const level=select(planning,"level","当前等级",data.experience.map(x=>[x.level,String(x.level)])),progress=field(planning,"progress","当前经验 %",0);const estimate=element("p","","ms-tag");rail.append(estimate);
      refreshPlan=()=>{try{const pct=num(progress.value),r=C.farm(read(inputs));if(pct<0||pct>100||r.expPerHour<=0)throw new Error("进度需0～100，经验速度需大于0");const record=data.experience.find(x=>x.level===Number(level.value)),remaining=Number(record.next)*(1-pct/100);estimate.textContent=`海外表参考：升到${Number(level.value)+1}级还需${format(remaining)}经验，约${format(remaining/r.expPerHour)}小时`;}catch(e){estimate.textContent=e.message;}};planning.addEventListener("input",refreshPlan);planning.addEventListener("change",refreshPlan);
      const exp=sidePanel(root,"260–299 经验表",body=>table(body,["等级","下一级所需经验"],data.experience.map(x=>[`${x.level} → ${x.level+1}`,format(x.next)])));button(tools,"查看经验表 ›",exp.open);refreshPlan();
    }catch(e){error.textContent=e.message;}
  }
  async function mountBosses(root) {
    root.append(element("h2","BOSS 查询 · 难度、血量与主要掉落"));
    const controls=element("div",undefined,"ms-grid ms-grid-three");root.append(controls);
    const filter=field(controls,"query","名称 / 难度 / 掉落","",null,"search");filter.setAttribute("aria-label","筛选 BOSS 表");
    const groupFilter=select(controls,"group","挑战阶段",[["","全部"],["0","每日起步"],["1","S4进度"],["2","其他高阶"],["3","已预告"]]);
    const sort=select(controls,"sort","排序",[["progress","建议挑战阶段"],["hp","有血量记录从低到高"]]);
    const status=element("p","载入中…","ms-hint"),area=element("div",undefined,"ms-boss-grid");root.append(status,area);
    const detail=sidePanel(root,"BOSS 详细资料",()=>{});
    try{const data=await loadData("bosses");
      const render=()=>{area.replaceChildren();const q=filter.value.trim().toLowerCase(),rows=data.rows.filter(x=>(groupFilter.value===""||String(C.bossGroup(x))===groupFilter.value)&&JSON.stringify(x).toLowerCase().includes(q));rows.sort(sort.value==="hp"?(a,b)=>(a.currentHpEstimate||a.historicalHp||Infinity)-(b.currentHpEstimate||b.historicalHp||Infinity):C.bossOrder);status.textContent=`${rows.length} / ${data.rows.length} 个难度。排序仅作进度参考；现版估算与历史血量分开标示，血量不等于实战难度。`;
        for(const b of rows){const card=element("section",undefined,"ms-card ms-boss-card");card.append(element("h4",`${b.boss} · ${b.difficulty}`));card.append(element("p",b.currentHpEstimate?`现版约 ${hpUnit(b.currentHpEstimate)}（估算）`:`现版待核实${b.historicalHp?` · 历史 ${hpUnit(b.historicalHp)}`:""}`));card.append(element("small",`${b.s4?`S4 ${b.s4.points}分 · `:""}${b.period||""}`));const drops=element("p",`奖励：${b.representativeDrops?.join("、")||"待核实"}`,"ms-boss-drops");card.append(drops);
          button(card,"血量阶段 / 奖励详情 ›",()=>{detail.body.replaceChildren();detail.body.append(element("h3",`${b.boss} · ${b.difficulty}`),element("p",`现版：${b.currentHpEstimate?`约${hpUnit(b.currentHpEstimate)}（按官方降幅估算）`:"精确值待核实"}；历史：${b.historicalHp?hpUnit(b.historicalHp):"待核实"}`));detail.body.append(element("p",`重置：${b.period||"待核实"}${b.timeLimitMinutes?` · 限时${b.timeLimitMinutes}分钟`:""}`));detail.body.append(element("p",`代表奖励：${b.representativeDrops?.join("、")||"待核实"}`));if(b.crystalMeso)detail.body.append(element("p",`结晶：${format(b.crystalMeso)}枫币 · 生效${b.crystalEffectiveFrom}；个人实收另看队伍规则`));for(const p of b.phaseReference||[])detail.body.append(element("p",`${p.name||"阶段"} · 历史HP ${p.hpText||format(p.hp)}${p.defense?` · 防御${p.defense}`:""}`));for(const n of b.caveats||[])detail.body.append(element("p",n,"ms-hint"));(b.sources||[]).forEach((url,i)=>{const a=element("a",`来源${i+1} `);a.href=url;a.target="_blank";a.rel="noopener";detail.body.append(a);});detail.open();});area.append(card);
        }};filter.addEventListener("input",render);groupFilter.addEventListener("change",render);sort.addEventListener("change",render);render();
    }catch(e){status.textContent=e.message;}
  }
  function quickLinks(){
    if(document.querySelector(".ms-quick-links"))return;const article=document.querySelector(".md-content__inner");if(!article)return;
    const nav=element("nav",undefined,"ms-quick-links");nav.setAttribute("aria-label","常用工具");
    for(const [label,url]of[["伤害换装","gear/damage-calculator/"],["经验枫币","grinding/exp-meso/"],["怪物表","grinding/monsters-260-plus/"],["BOSS","combat/bosses/"],["S4配装","events/challenger-s4-equipment/"]]){const a=element("a",label);a.href=new URL("../"+url,assetBase).href;nav.append(a);}article.prepend(nav);
  }
  function mount(){quickLinks();document.body.classList.toggle("ms-tool-page",!!document.querySelector("[data-ms-tool]"));for(const root of document.querySelectorAll("[data-ms-tool]")){if(root.dataset.mounted)continue;root.dataset.mounted="true";root.classList.add("ms-tool");const type=root.dataset.msTool;if(type==="damage")mountDamage(root);else if(type==="farm")mountFarm(root);else if(type==="bosses")mountBosses(root);else if(type==="monsters")loadData("levels").then(data=>monsterPicker(root,data)).catch(e=>root.append(element("p",e.message)));}}
  if(typeof document$!=="undefined")document$.subscribe(mount);
  else if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
