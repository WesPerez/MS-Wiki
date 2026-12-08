import { C, importVersion } from "./runtime.js";
import { element, button, setValues } from "./ui.js";
import { onRemove } from "./lifecycle.js";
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

export { pasteBox };
