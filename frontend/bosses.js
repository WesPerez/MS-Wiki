import { C } from "./runtime.js";
import { element, button, field, select, table, format, hpUnit } from "./ui.js";
import { sidePanel } from "./panels.js";
import { loadData, loadVisuals } from "./data.js";
import { sprite, imageCredit, closeItem, rewardIcons } from "./entities.js";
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
    if (!root.isConnected) return;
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
        });open.classList.add("ms-boss-details");area.append(card);
      }
    };filter.addEventListener("input",render);groupFilter.addEventListener("change",render);sort.addEventListener("change",render);render();
  }catch(e){if(root.isConnected)status.textContent=e.message;}
}

export { mountBosses };
