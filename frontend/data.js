import { assetBase, version } from "./runtime.js";
const dataCache=new Map();
function loadData(name) {
  if(!dataCache.has(name)){
    const url=new URL(`data/${name}.json`,assetBase);url.searchParams.set("v",version);
    dataCache.set(name,fetch(url, { signal: AbortSignal.timeout(15000) }).then(response=>{if(!response.ok)throw new Error(`数据载入失败 HTTP ${response.status}`);return response.json();}).catch(error=>{dataCache.delete(name);throw error;}));
  }
  return dataCache.get(name);
}
const loadVisuals=()=>loadData("visuals");

export { loadData, loadVisuals };
