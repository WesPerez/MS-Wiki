import { assetBase } from "./runtime.js";
import { element, button } from "./ui.js";
import { loadVisuals } from "./data.js";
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
  if(pinned){const close=button(head,"×",()=>{const origin=activeItem;dismissItem();origin?.focus({preventScroll:true});closeItem();});close.setAttribute("aria-label","关闭详情");}itemTip.append(head);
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
function mountInlineVisual(root,group,attribute){
  if(root.dataset.mounted)return;
  root.dataset.mounted="loading";root.classList.add("ms-item-inline");
  loadVisuals().then(visuals=>{
    if(!root.isConnected)return;
    const key=root.getAttribute(`data-ms-${attribute}`),record=visuals[group]?.[key];
    if(!record?.image)throw new Error("图片记录未找到");
    root.replaceChildren();rewardIcons(root,[key],{items:{[key]:record}},true);root.dataset.mounted="true";
  }).catch(()=>{if(!root.isConnected)return;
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
  }).catch(()=>{if(!root.isConnected)return;delete root.dataset.mounted;root.replaceChildren(element("span",names.join("、")));button(root,"图片未载入，重试",()=>mountGallery(root));});
}

export { sprite, imageCredit, closeItem, rewardIcons, mountInlineVisual, mountGallery };
