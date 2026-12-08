(function () {
  "use strict";
  const version="20261208-site-visuals2";
  const importVersion="20261206-import3";
  if (window.__msCalculators===version) return;
  if (window.__msCalculators) { location.reload(); return; }
  window.__msCalculators = version;
  const script = document.currentScript;
  const assetBase = new URL(".", script.src);
  const C = window.MSCalc;
  const resources=new Map();
  function onRemove(root,cleanup){if(!resources.has(root))resources.set(root,[]);resources.get(root).push(cleanup);}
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
    const body=element("div",undefined,"ms-panel-body"),footer=element("div",undefined,"ms-panel-footer");panel.append(body,footer);parent.append(panel);let trigger;
    const close=()=>{closeItem();panel.hidden=true;trigger?.focus();};button(header,"关闭 ×",close);
    panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.stopPropagation();close();}});
    const open=event=>{closeItem();trigger=event?.currentTarget||document.activeElement;document.querySelectorAll(".ms-side-panel").forEach(p=>p.hidden=true);panel.hidden=false;panel.querySelector("button")?.focus();};
    panel.msOpen=open;build(body,close,footer);return {open,close,body,panel};
  }
  function pasteBox(parent, mode, label, destination, selectors, onChange, parseOverride, defaults={}) {
    destination.classList.add("ms-import-draft");destination.setAttribute("aria-label",`${label}待确认草稿`);
    const draftTitle=element("strong","待确认草稿","ms-draft-title"),draftStatus=element("p","识别或提取后，结果会显示在这里；核对后点击底部确认按钮。","ms-draft-status");draftStatus.setAttribute("role","status");destination.prepend(draftTitle,draftStatus);
    const revealDraft=key=>{const input=key&&destination.querySelector(`[data-field="${key}"]`);destination.scrollIntoView({block:"start"});if(input){input.focus({preventScroll:true});input.scrollIntoView({block:"center"});}};
    const box = element("div", undefined, "ms-paste");box.tabIndex=0;box.setAttribute("aria-label", label);
    const root=parent.closest('[data-ms-tool="damage"]'),library=root?.msScreenshotLibrary;
    box.append(element("strong", label),element("span", "可上传、Ctrl+V粘贴，或选用已保存的截图。先裁剪到一个面板／提示框；也可粘贴文字。"));
    const imageActions=element("div",undefined,"ms-toolbar"),fileInput=element("input");fileInput.type="file";fileInput.accept="image/png,image/jpeg,image/webp";fileInput.hidden=true;fileInput.setAttribute("aria-label",`上传${label}`);imageActions.append(fileInput);box.append(imageActions);
    button(imageActions,"上传图片",()=>fileInput.click());
    if(library)button(imageActions,"从图片库选择",()=>library.open(label));
    const savedStatus=element("span","上传或粘贴后自动保存在此浏览器。","ms-library-save-status");savedStatus.setAttribute("role","status");box.append(savedStatus);
    const preview = document.createElement("img");preview.alt = `${label}预览`;preview.hidden=true;box.append(preview);
    const status = element("span", "等待粘贴", "ms-hint");status.setAttribute("role","status");box.append(status);
    const progress = document.createElement("progress");progress.max=1;progress.value=0;progress.hidden=true;box.append(progress);
    const raw = document.createElement("textarea");raw.placeholder="识别原文或手动粘贴面板/装备文字";raw.setAttribute("aria-label",`${label}原文`);box.append(raw);
    let objectUrl, token = 0, ingestion=0, pending = null, cropStart=null, cropRect=null, ready=false;
    const stopPending=()=>{token++;progress.hidden=true;retry.disabled=!pending;};
    raw.addEventListener("input",()=>{ingestion++;stopPending();ready=false;status.textContent="原文已修改，请点击“从文字提取并填入”更新草稿";});
    destination.addEventListener("input",()=>{ingestion++;stopPending();ready=true;draftStatus.textContent="草稿已手动修改，核对后点击底部确认按钮填回计算器。";});
    const cropWrap=element("div",undefined,"ms-crop-wrap"),overlay=element("div",undefined,"ms-crop-selection");preview.replaceWith(cropWrap);cropWrap.append(preview,overlay);overlay.hidden=true;
    preview.style.touchAction="none";preview.draggable=false;
    const cropButton=button(box,"识别框选区域",async()=>{if(!pending||!cropRect)return;ready=false;const attempt=++token,region={...cropRect},original=pending;status.textContent="正在裁剪框选区域…";try{const bitmap=await createImageBitmap(original),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(region.w*bitmap.width));canvas.height=Math.max(1,Math.round(region.h*bitmap.height));canvas.getContext("2d").drawImage(bitmap,region.x*bitmap.width,region.y*bitmap.height,canvas.width,canvas.height,0,0,canvas.width,canvas.height);bitmap.close();const blob=await new Promise(r=>canvas.toBlob(r));if(attempt===token&&blob)recognize(blob,false);}catch(e){if(attempt===token)status.textContent=`裁剪失败：${e.message}`;}});cropButton.disabled=true;
    const point=e=>{const r=preview.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};};
    preview.addEventListener("pointerdown",e=>{cropStart=point(e);preview.setPointerCapture(e.pointerId);e.preventDefault();});
    preview.addEventListener("pointermove",e=>{if(!cropStart)return;const q=point(e);cropRect={x:Math.min(q.x,cropStart.x),y:Math.min(q.y,cropStart.y),w:Math.abs(q.x-cropStart.x),h:Math.abs(q.y-cropStart.y)};overlay.hidden=false;Object.assign(overlay.style,{left:cropRect.x*100+"%",top:cropRect.y*100+"%",width:cropRect.w*100+"%",height:cropRect.h*100+"%"});});
    preview.addEventListener("pointerup",()=>{cropStart=null;cropButton.disabled=!cropRect||cropRect.w<.01||cropRect.h<.01;});
    box.append(element("small","可在预览图上拖动框选面板／套用中的数值，再点“识别框选区域”。"));
    function apply({automatic=false,warnings=[]}={}) {
      if(!automatic){ingestion++;stopPending();}ready=false;
      for(const input of destination.querySelectorAll("[data-field]"))if(mode!=="breakdown"||input.dataset.field!=="total")input.value="";
      const s = selectors();
      const parsed = parseOverride ? parseOverride(raw.value) : C.parseText(raw.value,mode,s.mainStat,s.subStat,s.attackType);
      const notices=[...new Set([...warnings,...(parsed.warnings||[])])];
      if(parsed.blocked||!Object.keys(parsed.values).length){status.textContent=notices.join("；")||"没有识别到可填字段，请核对原文或手动填写";draftStatus.textContent=`本次未填入可用草稿：${status.textContent}`;return;}
      for(const input of destination.querySelectorAll("[data-field]"))if(mode!=="breakdown"||input.dataset.field!=="total")input.value="";
      setValues(destination,{...defaults,...parsed.values});
      const total=destination.querySelector('[data-field="total"]');
      const missingTotal=mode==="breakdown"&&!total?.value.trim();
      status.textContent = `已提取 ${Object.keys(parsed.values).length} 项到待确认草稿。${notices.join("；")}`;
      draftStatus.textContent=`已填入 ${Object.keys(parsed.values).length} 项；${missingTotal?"还缺当前面板合计，请从角色能力值面板补填。":"请逐项核对。"}核对后点击底部确认按钮，才会填回计算器。`;
      ready=true;onChange(parsed);revealDraft();
    }
    button(box,"从文字提取并填入",()=>apply());
    const retry=button(box,"重新识别截图",()=>{if(pending) recognize(pending);});retry.disabled=true;
    button(box,"清除截图与原文",()=>{ready=false;token++;ingestion++;pending=null;cropRect=null;overlay.hidden=true;cropButton.disabled=true;raw.value="";preview.hidden=true;preview.removeAttribute("src");if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;progress.hidden=true;retry.disabled=true;savedStatus.textContent="图片库中的原图保留；需要删除请打开“我的截图”。";status.textContent="已清除当前截图；已填入数值仍可手动修改";});
    async function recognize(blob, original=true) {
      ready=false;const attempt=++token; if(original)pending=blob;retry.disabled=true;progress.hidden=false;
      raw.value="";
      for(const input of destination.querySelectorAll("[data-field]"))if(mode!=="breakdown"||input.dataset.field!=="total")input.value="";
      try {
        if (window.MSScreenshotOCR?.version!==importVersion || C.version!==importVersion) throw new Error("识图组件版本不一致，请刷新页面加载新版后重试");
        status.textContent="正在识别截图，首次加载识别模型可能需要较长时间…";
        const result=await window.MSScreenshotOCR.recognize(blob,{mode,onProgress: state=>{
          if(attempt!==token)return; progress.value=state.progress||0;status.textContent=`${state.status||"识别中"} ${Math.round((state.progress||0)*100)}%`;
        }});
        if(attempt!==token)return;
        raw.value=result.text||"";
        if(result.blocked){status.textContent=(result.warnings||[]).join("；")||"本次截图未能可靠提取，请校正原文后提取或手动填写草稿";draftStatus.textContent=`本次识别未填入草稿：${status.textContent}`;return;}
        apply({automatic:true,warnings:result.warnings||[]});
      } catch(error) {if(attempt===token)status.textContent=`识别失败：${error.message}。可重试或粘贴文字、手动填写。`;}
      finally {if(attempt===token){progress.hidden=true;retry.disabled=false;}}
    }
    async function loadImage(blob,record) {
      const incoming=++ingestion;stopPending();ready=false;
      try{
        if(!blob)throw Error("没有读取到图片，请重新选择");
        const bitmap=await window.MSScreenshotLibrary.validate(blob);bitmap.close();
        if(incoming!==ingestion)return;
        cropRect=null;overlay.hidden=true;cropButton.disabled=true;if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(blob);preview.src=objectUrl;preview.hidden=false;
        if(record)savedStatus.textContent=`已选用：${record.name}；重新识别后请核对草稿。`;
        else if(library){savedStatus.textContent="正在保存截图…";library.save(blob,{name:blob.name&&blob.name!=="image.png"?blob.name:`${label} ${new Date().toLocaleString("zh-CN")}`,kind:mode,label}).then(result=>{if(incoming===ingestion)savedStatus.textContent=result.duplicate?"图片已在库中，未重复保存。":"已自动保存到此浏览器的图片库。";}).catch(error=>{if(incoming===ingestion)savedStatus.textContent=`未保存：${window.MSScreenshotLibrary.message(error)}`;});}
        recognize(blob);
      }catch(error){if(incoming===ingestion)status.textContent=`图片未载入：${error.message}`;}
    }
    fileInput.addEventListener("change",()=>{const blob=fileInput.files[0];fileInput.value="";if(blob)loadImage(blob);});
    if(library)library.register(label,label,(blob,record)=>{parent.closest(".ms-side-panel")?.msOpen();loadImage(blob,record);});
    onRemove(root,()=>{token++;ingestion++;if(objectUrl)URL.revokeObjectURL(objectUrl);});
    box.addEventListener("paste",event=>{
      const item=[...(event.clipboardData?.items||[])].find(i=>i.type.startsWith("image/"));
      if(item){event.preventDefault();loadImage(item.getAsFile());
      } else if(event.target!==raw){const text=event.clipboardData?.getData("text/plain");if(text){event.preventDefault();stopPending();ready=false;raw.value=text;status.textContent="已粘贴文字，检查后点击提取";}}
    });
    parent.append(box);
    return {canConfirm:()=>ready,showDraft:revealDraft,allowManual:()=>{stopPending();ready=true;},invalidate:()=>{ingestion++;stopPending();ready=false;for(const input of destination.querySelectorAll("[data-field]"))input.value="";setValues(destination,defaults);draftStatus.textContent="角色或属性类型已更改，请重新识别或填写本项草稿。";}};
  }
  const equipmentFields = [["main","平主属性"],["sub","平副属性"],["all","平全属性"],["attack","平攻／魔攻"],["mainPct","主属性 %"],["subPct","副属性 %"],["allPct","全属性 %"],["attackPct","攻击力 %"],["damage","伤害 %"],["boss","BOSS 伤 %"],["normal","一般怪物伤 %"],["critRate","爆率 %"],["critDamage","爆伤 %"],["fixedMain","不吃%主属"],["fixedSub","不吃%副属"],["fixedAttack","不吃%攻击"]];
  function mountDamage(root) {
    const library=window.MSScreenshotLibrary?.create(root);root.msScreenshotLibrary=library;if(library)onRemove(root,()=>library.dispose());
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
  const dataCache=new Map();
  function loadData(name) {
    if(!dataCache.has(name)){
      const url=new URL(`data/${name}.json`,assetBase);url.searchParams.set("v",version);
      dataCache.set(name,fetch(url).then(response=>{if(!response.ok)throw new Error(`数据载入失败 HTTP ${response.status}`);return response.json();}).catch(error=>{dataCache.delete(name);throw error;}));
    }
    return dataCache.get(name);
  }
  const loadVisuals=()=>loadData("visuals");
  function sprite(record,name,className="ms-sprite") {
    if(!record?.image)return null;
    const img=element("img",undefined,className);img.src=new URL(record.image,assetBase).href;img.alt=name;img.loading="lazy";img.decoding="async";img.addEventListener("error",()=>img.remove(),{once:true});return img;
  }
  function imageCredit(parent,record) {
    if(!record?.image)return;
    const p=element("p",undefined,"ms-hint");if(record.imageNote)p.append(record.imageNote+" ");
    const source=record.fieldSources?.image||{};
    const a=element("a",`图片来源：${source.region||record.region} ${source.version||record.version}`);a.href=source.url||record.imageUrl||record.source;a.target="_blank";a.rel="noopener";p.append(a);parent.append(p);
  }
  let activeItem=null,itemPinned=false,itemCloseTimer,itemTip,suppressHoverUntilMove=false;
  function closeItem(){clearTimeout(itemCloseTimer);if(activeItem)activeItem.setAttribute("aria-expanded","false");activeItem=null;itemPinned=false;if(itemTip)itemTip.hidden=true;}
  function delayItemClose(){clearTimeout(itemCloseTimer);itemCloseTimer=setTimeout(()=>{if(!itemPinned)closeItem();},180);}
  function dismissItem(){suppressHoverUntilMove=true;closeItem();}
  function placeItem(){
    if(!activeItem?.isConnected||!activeItem.getClientRects().length){closeItem();return;}
    const r=activeItem.getBoundingClientRect(),w=itemTip.offsetWidth,h=itemTip.offsetHeight;
    itemTip.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+"px";
    const above=r.top-h-8;itemTip.style.top=Math.max(8,Math.min(above>=8?above:r.bottom+8,innerHeight-h-8))+"px";
  }
  function itemDetails(trigger,name,record,pinned=false){
    clearTimeout(itemCloseTimer);
    if(itemPinned&&!pinned)return;
    if(!itemTip){
      itemTip=element("div",undefined,"ms-item-tooltip");itemTip.id="ms-item-details";itemTip.hidden=true;document.body.append(itemTip);
      itemTip.addEventListener("pointerenter",()=>clearTimeout(itemCloseTimer));
      itemTip.addEventListener("pointerleave",()=>{if(!itemPinned)delayItemClose();});
      document.addEventListener("pointerdown",e=>{if(activeItem&&!activeItem.contains(e.target)&&!itemTip.contains(e.target))closeItem();});
      document.addEventListener("keydown",e=>{if(e.key==="Escape"&&activeItem){e.preventDefault();e.stopImmediatePropagation();const b=activeItem;dismissItem();b.focus({preventScroll:true});closeItem();}},true);
      document.addEventListener("scroll",()=>{if(activeItem)placeItem();},true);window.addEventListener("resize",()=>{if(activeItem)placeItem();});
      document.addEventListener("pointermove",()=>{suppressHoverUntilMove=false;},{passive:true});
    }
    if(activeItem&&activeItem!==trigger)activeItem.setAttribute("aria-expanded","false");
    activeItem=trigger;itemPinned=pinned;trigger.setAttribute("aria-expanded","true");itemTip.replaceChildren();itemTip.setAttribute("role",pinned?"dialog":"tooltip");itemTip.setAttribute("aria-label",name);
    const head=element("div",undefined,"ms-item-tip-heading"),img=sprite(record,"","ms-item-tip-image");if(img)head.append(img);head.append(element("strong",name));
    if(pinned){const close=button(head,"×",dismissItem);close.setAttribute("aria-label","关闭详情");}itemTip.append(head);
    if(record?.nativeName&&record.nativeName!==name)itemTip.append(element("small",record.nativeName,"ms-item-native"));
    if(record?.itemType)itemTip.append(element("p",record.itemType,"ms-item-type"));
    if(record?.requirements?.length)itemTip.append(element("p","需要："+record.requirements.join(" · ")));
    itemTip.append(element("p",record?.description||"完整说明尚待核实。","ms-item-description"));
    if(record?.stats?.length){const list=element("dl",undefined,"ms-item-stats");for(const stat of record.stats){list.append(element("dt",stat.label),element("dd",String(stat.value)));}itemTip.append(list);}
    if(record?.restrictions?.length)itemTip.append(element("p",record.restrictions.join(" · "),"ms-item-restrictions"));
    if(record?.detailNote||record?.imageNote)itemTip.append(element("p",[record.detailNote,record.imageNote].filter(Boolean).join(" "),"ms-item-evidence"));
    if(record?.source){const a=element("a","查看来源 ↗");a.href=record.source;a.target="_blank";a.rel="noopener";itemTip.append(a);}
    const descriptionSource=record?.fieldSources?.description?.url;
    if(descriptionSource&&descriptionSource!==record.source){const a=element("a"," · 说明来源 ↗");a.href=descriptionSource;a.target="_blank";a.rel="noopener";itemTip.append(a);}
    if(record?.fieldSources?.image){const source=record.fieldSources.image;const a=element("a",` · 图片来源（${source.region||record.region} ${source.version||record.version}） ↗`);a.href=source.url;a.target="_blank";a.rel="noopener";itemTip.append(a);}
    if(record?.members?.length){const a=element("a",`查看系列装备（${record.members.length}件） ›`,"ms-item-family-link");a.href=new URL("../combat/items/?series="+encodeURIComponent(name),assetBase).href;a.target="_self";itemTip.append(a);}
    if(record?.ruleSource){const a=element("a"," · 台服规则 ↗");a.href=record.ruleSource;a.target="_blank";a.rel="noopener";itemTip.append(a);}
    itemTip.hidden=false;placeItem();
  }
  function rewardIcons(parent,names,visuals,inline=false) {
    const row=element(inline?"span":"div",undefined,"ms-reward-icons");row.setAttribute("aria-label","图标与详情");parent.append(row);
    for(const name of names||[]){const record=visuals.items?.[name];
      if(!record?.image){row.append(element("span",name,"ms-item-text"));continue;}
      const b=button(row,"",()=>{if(activeItem===b&&itemPinned)closeItem();else itemDetails(b,name,record,true);});b.className="ms-item-icon";b.setAttribute("aria-label",name);b.setAttribute("aria-expanded","false");b.setAttribute("aria-controls","ms-item-details");
      const img=sprite(record,"","ms-item-image");b.append(img);
      b.addEventListener("mouseenter",()=>{if(!suppressHoverUntilMove)itemDetails(b,name,record);});b.addEventListener("focus",()=>itemDetails(b,name,record));
      b.addEventListener("mouseleave",()=>{if(!itemPinned)delayItemClose();});
      img.addEventListener("error",()=>{b.replaceWith(element("span",name,"ms-item-text"));},{once:true});
      b.addEventListener("blur",()=>{if(!itemPinned)delayItemClose();});
    }
  }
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
    try{const [data,visuals]=await Promise.all([loadData("levels"),loadVisuals()]);
      const requested=data.monsters.find(m=>String(m.id)===new URLSearchParams(location.search).get("mob"));if(requested){setValues(inputs,{baseExp:requested.exp,baseMeso:requested.baseMesoAverage});selected.textContent=`已选 Lv.${requested.level} ${requested.name} · 海外数值与袋额估算`;calculate();}
      const chooser=sidePanel(root,"选择练级怪物",(body,close)=>monsterPicker(body,data,m=>{setValues(inputs,{baseExp:m.exp,baseMeso:m.baseMesoAverage});selected.textContent=`已选 Lv.${m.level} ${m.name} · ${m.region} · 每袋${format(m.baseMesoMin)}～${format(m.baseMesoMax)}，均${format(m.baseMesoAverage)}（海外估算）`;calculate();close();},visuals));button(tools,"选择怪物 ›",chooser.open);
      editor.append(element("h3","升级规划"));const planning=element("div",undefined,"ms-grid");editor.append(planning);const level=select(planning,"level","当前等级",data.experience.map(x=>[x.level,String(x.level)])),progress=field(planning,"progress","当前经验 %",0);const estimate=element("p","","ms-tag");rail.append(estimate);
      refreshPlan=()=>{try{const pct=num(progress.value),r=C.farm(read(inputs));if(pct<0||pct>100||r.expPerHour<=0)throw new Error("进度需0～100，经验速度需大于0");const record=data.experience.find(x=>x.level===Number(level.value)),remaining=Number(record.next)*(1-pct/100);estimate.textContent=`海外表参考：升到${Number(level.value)+1}级还需${format(remaining)}经验，约${format(remaining/r.expPerHour)}小时`;}catch(e){estimate.textContent=e.message;}};planning.addEventListener("input",refreshPlan);planning.addEventListener("change",refreshPlan);
      const exp=sidePanel(root,"260–299 经验表",body=>table(body,["等级","下一级所需经验"],data.experience.map(x=>[`${x.level} → ${x.level+1}`,format(x.next)])));button(tools,"查看经验表 ›",exp.open);refreshPlan();
    }catch(e){error.textContent=e.message;}
  }
  async function mountBosses(root) {
    root.append(element("h2","BOSS 查询 · 难度、血量与奖励"));
    const controls=element("div",undefined,"ms-grid ms-grid-three");root.append(controls);
    const filter=field(controls,"query","名称 / 难度 / 掉落","",null,"search");filter.setAttribute("aria-label","筛选 BOSS 表");
    const groupFilter=select(controls,"group","挑战阶段",[["","当前挑战参考"],["all","全部（含历史与预告）"],["0","每日起步"],["1","S4进度"],["2","其他高阶"],["3","已预告，尚未开放"],["4","历史／旧赛季"]]);
    const sort=select(controls,"sort","排序",[["progress","建议挑战阶段"],["hp","2026社区血量从低到高"]]);
    const status=element("p","载入中…","ms-hint"),area=element("div",undefined,"ms-boss-grid");root.append(status,area);
    const detail=sidePanel(root,"BOSS 详细资料",()=>{});
    const hpText=b=>C.bossGroup(b)===4?"历史／旧赛季资料":C.bossGroup(b)===3?"官方预告 · 尚未开放":b.currentCommunityHp?`2026社区 HP 约 ${hpUnit(b.currentCommunityHp)}`:"当前 HP 尚未裁定";
    const link=(parent,label,url)=>{const a=element("a",label);a.href=url;a.target="_blank";a.rel="noopener";parent.append(a);};
    try{const [data,visuals]=await Promise.all([loadData("bosses"),loadVisuals()]);
      const render=()=>{closeItem();area.replaceChildren();const q=filter.value.trim().toLowerCase(),rows=data.rows.filter(x=>(groupFilter.value==="all"||(groupFilter.value===""?C.bossGroup(x)<3:String(C.bossGroup(x))===groupFilter.value))&&JSON.stringify(x).toLowerCase().includes(q));
        rows.sort(sort.value==="hp"?(a,b)=>(a.currentCommunityHp||Infinity)-(b.currentCommunityHp||Infinity):C.bossOrder);
        status.textContent=`${rows.length} / ${data.rows.length} 个难度 · 2026台服社区记录，HP与奖励不等于官方完整精确表。默认排除历史和预告。`;
        for(const b of rows){
          const card=element("section",undefined,"ms-card ms-boss-card"),art=visuals.bosses?.[b.boss]||Object.values(visuals.bosses||{}).find(x=>x.aliases?.includes(b.boss)),header=element("div",undefined,"ms-boss-heading"),img=sprite(art,b.boss);if(img)header.append(img);header.append(element("h4",`${b.boss} · ${b.difficulty}`));card.append(header,element("p",hpText(b)),element("small",`${b.s4?`S4 ${b.s4.points}分 · `:""}${b.period||""}`));
          const current=C.bossGroup(b)<3,officialNames=new Set((b.officialCurrentRewards||[]).map(r=>r.name)),rewards=current?(b.currentCommunityRewards||[]).filter(r=>!officialNames.has(r.name)):[];
          if(b.officialCurrentRewards?.length){card.append(element("small","官方明确本难度奖励","ms-hint"));rewardIcons(card,b.officialCurrentRewards.map(r=>r.name),visuals);}
          if(rewards.length){card.append(element("small","2026台服社区奖励记录","ms-hint"));rewardIcons(card,rewards.map(r=>r.name),visuals);}
          if(b.publishedRewards?.length){card.append(element("small","公告战利品 · 难度分配见详情","ms-hint"));rewardIcons(card,b.publishedRewards,visuals);}
          const open=button(card,"血量阶段 / 奖励详情 ›",()=>{
            detail.body.replaceChildren();detail.body.append(element("h3",`${b.boss} · ${b.difficulty}`));const full=sprite(art,b.boss,"ms-sprite ms-sprite-detail");if(full)detail.body.append(full);imageCredit(detail.body,art);
            detail.body.append(element("p",hpText(b)),element("p",b.hpEvidence?.scope||""));
            if(b.availabilityStatus)detail.body.append(element("p",b.availabilityStatus));
            detail.body.append(element("p",`重置：${b.period||"待核实"}${b.timeLimitMinutes?` · 限时${b.timeLimitMinutes}分钟`:""}`));
            if(b.entryLevel||b.partySize)detail.body.append(element("p",[b.serverScope,b.entryLevel?`入场等级 ${b.entryLevel}`:"",b.partySize].filter(Boolean).join(" · ")));
            for(const n of b.currentCommunityCaveats||[])detail.body.append(element("p",n,"ms-hint"));
            if(b.officialCurrentRewards?.length){detail.body.append(element("h4","官方明确奖励"));rewardIcons(detail.body,b.officialCurrentRewards.map(r=>r.name),visuals);for(const r of b.officialCurrentRewards)link(detail.body,`${r.name}官方依据 ↗ `,r.source);}
            if(rewards.length){detail.body.append(element("h4","2026台服社区奖励"));rewardIcons(detail.body,rewards.map(r=>r.name),visuals);detail.body.append(element("p",rewards.filter(r=>r.quantity).map(r=>`${r.name} ×${r.quantity}（${r.cell}）`).join("；"),"ms-hint"));}
            if(b.publishedRewards?.length){detail.body.append(element("h4","公告公开战利品"),element("p",b.publishedRewardScope||"公告未分配难度。","ms-hint"));rewardIcons(detail.body,b.publishedRewards,visuals);}
            if(b.currentCommunitySource){const s=b.currentCommunitySource;detail.body.append(element("p",`来源分页「${s.sheet}」${s.block} · 读取${s.retrievedAt}；未逐字段标更新日。`,"ms-hint"));link(detail.body,"2026台服社区原表 ↗",s.url);}
            for(const p of b.currentCommunityPhases||[])detail.body.append(element("p",`${p.name} · 社区阶段HP ${format(p.hp)}（${p.cell}）`));
            if(b.currentCommunityRewardGaps?.length)detail.body.append(element("p",`另有${b.currentCommunityRewardGaps.length}项简称／对应未完成核验，详见原表。未列出不代表不掉落。`,"ms-hint"));
            if(b.crystalMeso)detail.body.append(element("p",`官方结晶：${format(b.crystalMeso)}枫币 · 生效${b.crystalEffectiveFrom}；按队伍规则分摊`));
            const history=element("details"),summary=element("summary","历史参考（现行掉落未核实）");history.open=true;history.append(summary);detail.body.append(history);
            if(b.historicalHp)history.append(element("p",`旧表HP ${hpUnit(b.historicalHp)}`));rewardIcons(history,[...(b.representativeDrops||[]),...(b.additionalDrops||[])].filter((x,i,a)=>a.indexOf(x)===i),visuals);
            for(const url of b.sources||[])link(history,"来源 ↗ ",url);detail.open();
          });open.className="ms-boss-details";area.append(card);
        }
      };filter.addEventListener("input",render);groupFilter.addEventListener("change",render);sort.addEventListener("change",render);render();
    }catch(e){status.textContent=e.message;}
  }
  async function mountItems(root){
    const search=field(root,"query","道具名称／说明／属性","",null,"search"),status=element("p","载入中…","ms-hint"),area=element("div");root.append(status,area);
    // Material instant navigation can ignore clearing a query on the same path.
    // Native same-tab navigation makes series selection and returning reliable.
    try{const visuals=await loadVisuals(),entries=Object.entries(visuals.items||{}),series=new URLSearchParams(location.search).get("series"),members=visuals.items[series]?.members;if(members){root.prepend(element("p",`${series} · ${members.length}件；旧台服客户端成员，现行逐件掉落待核实。`,"ms-tag"));const all=element("a","查看全部道具 ›");all.href=new URL("../combat/items/",assetBase).href;all.target="_self";root.append(all);}const render=()=>{closeItem();area.replaceChildren();const q=search.value.trim().toLowerCase(),selected=entries.filter(([name,r])=>(!members||members.includes(name))&&[name,r.nativeName,r.description,...(r.stats||[]).map(s=>s.label)].join(" ").toLowerCase().includes(q));status.textContent=`${selected.length} / ${entries.length} 个道具条目；悬停查看，点击固定详情。`;rewardIcons(area,selected.map(([name])=>name),visuals);};search.addEventListener("input",render);render();}catch(e){status.textContent=e.message;}
  }
  function quickLinks(){
    if(document.querySelector(".ms-quick-links"))return;const article=document.querySelector(".md-content__inner");if(!article)return;
    const nav=element("nav",undefined,"ms-quick-links");nav.setAttribute("aria-label","常用工具");
    for(const [label,url]of[["伤害换装","gear/damage-calculator/"],["经验枫币","grinding/exp-meso/"],["怪物表","grinding/monsters-260-plus/"],["BOSS","combat/bosses/"],["S4配装","events/challenger-s4-equipment/"]]){const a=element("a",label);a.href=new URL("../"+url,assetBase).href;nav.append(a);}article.prepend(nav);
  }
  function mountInlineVisual(root,group,attribute){
    if(root.dataset.mounted)return;
    root.dataset.mounted="loading";root.classList.add("ms-item-inline");
    loadVisuals().then(visuals=>{
      if(!root.isConnected)return;
      const key=root.getAttribute(`data-ms-${attribute}`),record=visuals[group]?.[key];
      if(!record?.image)throw new Error("图片记录未找到");
      root.replaceChildren();rewardIcons(root,[key],{items:{[key]:record}},true);root.dataset.mounted="true";
    }).catch(()=>{
      delete root.dataset.mounted;root.replaceChildren();
      const retry=button(root,"图片未载入，重试",()=>mountInlineVisual(root,group,attribute));retry.className="ms-image-retry";
    });
  }
  function mountGallery(root){
    if(root.dataset.mounted)return;
    root.dataset.mounted="loading";root.classList.add("ms-item-gallery");
    const names=root.dataset.msItems.split("|").map(s=>s.trim()).filter(Boolean);
    loadVisuals().then(visuals=>{
      if(!root.isConnected)return;
      root.replaceChildren();rewardIcons(root,names,visuals);
      root.append(element("small","悬停或点按图标查看说明、基础属性与来源。","ms-hint"));root.dataset.mounted="true";
    }).catch(()=>{delete root.dataset.mounted;root.replaceChildren(element("span",names.join("、")));button(root,"图片未载入，重试",()=>mountGallery(root));});
  }
  const visualGroups=[["item","items"],["skill","skills"],["npc","npcs"],["boss","bosses"],["monster","monsters"],["job","jobs"],["system","systems"]];
  function mount(){
    for(const [root,cleanups]of resources)if(!root.isConnected){cleanups.forEach(cleanup=>cleanup());resources.delete(root);}
    closeItem();
    for(const [attribute,group]of visualGroups)
      for(const root of document.querySelectorAll(`[data-ms-${attribute}]:not([data-mounted])`))mountInlineVisual(root,group,attribute);
    quickLinks();document.body.classList.toggle("ms-tool-page",!!document.querySelector("[data-ms-tool]"));
    for(const root of document.querySelectorAll("[data-ms-tool]")){
      if(root.dataset.mounted)continue;
      root.dataset.mounted="true";root.classList.add("ms-tool");const type=root.dataset.msTool;
      if(type==="damage")mountDamage(root);
      else if(type==="farm")mountFarm(root);
      else if(type==="bosses")mountBosses(root);
      else if(type==="items")mountItems(root);
      else if(type==="monsters")Promise.all([loadData("levels"),loadVisuals()]).then(([data,visuals])=>monsterPicker(root,data,null,visuals)).catch(e=>root.append(element("p",e.message)));
    }
    for(const root of document.querySelectorAll("[data-ms-items]:not([data-mounted])"))mountGallery(root);
  }
  if(typeof document$!=="undefined")document$.subscribe(mount);
  else if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
