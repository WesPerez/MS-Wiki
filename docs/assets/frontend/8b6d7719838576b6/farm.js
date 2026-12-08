import { C } from "./runtime.js";
import { element, button, field, select, read, setValues, table, num, format } from "./ui.js";
import { sidePanel } from "./panels.js";
import { loadData, loadVisuals } from "./data.js";
import { monsterPicker } from "./monsters.js";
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
    if (!root.isConnected) return;
    const requested=data.monsters.find(m=>String(m.id)===new URLSearchParams(location.search).get("mob"));if(requested){setValues(inputs,{baseExp:requested.exp,baseMeso:requested.baseMesoAverage});selected.textContent=`已选 Lv.${requested.level} ${requested.name} · 海外数值与袋额估算`;calculate();}
    const chooser=sidePanel(root,"选择练级怪物",(body,close)=>monsterPicker(body,data,m=>{setValues(inputs,{baseExp:m.exp,baseMeso:m.baseMesoAverage});selected.textContent=`已选 Lv.${m.level} ${m.name} · ${m.region} · 每袋${format(m.baseMesoMin)}～${format(m.baseMesoMax)}，均${format(m.baseMesoAverage)}（海外估算）`;calculate();close();},visuals));button(tools,"选择怪物 ›",chooser.open);
    editor.append(element("h3","升级规划"));const planning=element("div",undefined,"ms-grid");editor.append(planning);const level=select(planning,"level","当前等级",data.experience.map(x=>[x.level,String(x.level)])),progress=field(planning,"progress","当前经验 %",0);const estimate=element("p","","ms-tag");rail.append(estimate);
    refreshPlan=()=>{try{const pct=num(progress.value),r=C.farm(read(inputs));if(pct<0||pct>100||r.expPerHour<=0)throw new Error("进度需0～100，经验速度需大于0");const record=data.experience.find(x=>x.level===Number(level.value)),remaining=Number(record.next)*(1-pct/100);estimate.textContent=`海外表参考：升到${Number(level.value)+1}级还需${format(remaining)}经验，约${format(remaining/r.expPerHour)}小时`;}catch(e){estimate.textContent=e.message;}};planning.addEventListener("input",refreshPlan);planning.addEventListener("change",refreshPlan);
    const exp=sidePanel(root,"260–299 经验表",body=>table(body,["等级","下一级所需经验"],data.experience.map(x=>[`${x.level} → ${x.level+1}`,format(x.next)])));button(tools,"查看经验表 ›",exp.open);refreshPlan();
  }catch(e){if(root.isConnected)error.textContent=e.message;}
}

export { mountFarm };
