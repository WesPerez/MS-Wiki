import { cleanupDetached } from "./lifecycle.js";
import { element } from "./ui.js";
import { closeItem, mountInlineVisual, mountGallery } from "./entities.js";
import { loadData, loadVisuals } from "./data.js";
import { mountDamage } from "./damage.js";
import { mountFarm } from "./farm.js";
import { mountBosses } from "./bosses.js";
import { mountItems } from "./items.js";
import { monsterPicker } from "./monsters.js";
const visualGroups=[["item","items"],["skill","skills"],["npc","npcs"],["boss","bosses"],["monster","monsters"],["job","jobs"],["system","systems"]];
function mount(){
  cleanupDetached();
  closeItem();
  for(const [attribute,group]of visualGroups)
    for(const root of document.querySelectorAll(`[data-ms-${attribute}]:not([data-mounted])`))mountInlineVisual(root,group,attribute);
  document.body.classList.toggle("ms-tool-page",!!document.querySelector("[data-ms-tool]"));
  for(const root of document.querySelectorAll("[data-ms-tool]")){
    if(root.dataset.mounted)continue;
    root.dataset.mounted="true";root.classList.add("ms-tool");const type=root.dataset.msTool;
    if(type==="damage")mountDamage(root);
    else if(type==="farm")mountFarm(root);
    else if(type==="bosses")mountBosses(root);
    else if(type==="items")mountItems(root);
    else if(type==="monsters")Promise.all([loadData("levels"),loadVisuals()]).then(([data,visuals])=>{if(root.isConnected)monsterPicker(root,data,null,visuals);}).catch(e=>{if(root.isConnected)root.append(element("p",e.message));});
  }
  for(const root of document.querySelectorAll("[data-ms-items]:not([data-mounted])"))mountGallery(root);
}

export function start() {
  if (typeof document$ !== "undefined") document$.subscribe(mount);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}
