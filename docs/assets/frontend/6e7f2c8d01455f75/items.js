import { assetBase } from "./runtime.js";
import { element, field } from "./ui.js";
import { loadVisuals } from "./data.js";
import { closeItem, rewardIcons } from "./entities.js";
async function mountItems(root){
  const search=field(root,"query","道具名称／说明／属性","",null,"search"),status=element("p","载入中…","ms-hint"),area=element("div");root.append(status,area);
  // Material instant navigation can ignore clearing a query on the same path.
  // Native same-tab navigation makes series selection and returning reliable.
  try{const visuals=await loadVisuals();if(!root.isConnected)return;const entries=Object.entries(visuals.items||{}),series=new URLSearchParams(location.search).get("series"),members=visuals.items[series]?.members;if(members){root.prepend(element("p",`${series} · ${members.length}件；旧台服客户端成员，现行逐件掉落待核实。`,"ms-tag"));const all=element("a","查看全部道具 ›");all.href=new URL("../combat/items/",assetBase).href;all.target="_self";root.append(all);}const render=()=>{closeItem();area.replaceChildren();const q=search.value.trim().toLowerCase(),selected=entries.filter(([name,r])=>(!members||members.includes(name))&&[name,r.nativeName,r.description,...(r.stats||[]).map(s=>s.label)].join(" ").toLowerCase().includes(q));status.textContent=`${selected.length} / ${entries.length} 个道具条目；悬停查看，点击固定详情。`;rewardIcons(area,selected.map(([name])=>name),visuals);};search.addEventListener("input",render);render();}catch(e){if(root.isConnected)status.textContent=e.message;}
}

export { mountItems };
