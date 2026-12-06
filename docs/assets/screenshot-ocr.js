(function () {
  "use strict";
  const version="20261206-import3";
  if(window.MSScreenshotOCR?.version===version)return;
  const base=new URL("vendor/paddle/",document.currentScript.src);
  let engine,chain=Promise.resolve();
  async function getEngine(progress) {
    if(!engine)engine=(async()=>{
      progress({status:"正在加载 PaddleOCR 文字识别模型（首次约 68 MB）",progress:.05});
      const {PaddleOCR}=await import(new URL("paddleocr.js",base).href);
      return PaddleOCR.create({textDetectionModelName:"PP-OCRv5_mobile_det",textRecognitionModelName:"PP-OCRv5_mobile_rec",
        textDetectionModelAsset:{url:new URL("PP-OCRv5_mobile_det.tar",base).href},textRecognitionModelAsset:{url:new URL("PP-OCRv5_mobile_rec.tar",base).href},
        worker:true,textRecognitionBatchSize:6,ortOptions:{backend:"wasm",wasmPaths:base.href,numThreads:1}});
    })().catch(e=>{engine=null;throw e;});return engine;
  }
  // Restrict OCR substitutions to complete game labels, never digits.
  function normalize(text){return text.normalize("NFKC").replace(/\s+/g,"").replace(/攻[撃擎率摩翠享]力/g,"攻擊力").replace(/攻力/g,"攻擊力").replace(/攻[撃擎享]Boss/gi,"攻擊Boss").replace(/^[信售]害/,"傷害").replace(/無[視视]防[集禦御]率/,"無視防禦率").replace(/最[终終]傷害/,"最終傷害").replace(/^爆機率/,"爆擊機率").replace(/^I[IH]T/,"INT").replace(/^IINT/,"INT").replace(/^LUR/,"LUK");}
  const labels=[
    ["STR",/^STR/],["DEX",/^DEX/],["INT",/^INT/],["LUK",/^LUK/],
    ["魔法攻擊力",/^魔法攻[擊击]力/],["物理攻擊力",/^[·•■]?物理攻[擊击]力/],["攻擊力",/^攻[擊击]力/],
    ["全屬性",/^全[屬属]性/],["最終傷害",/^最[終终][傷伤]害/],
    ["無視防禦率",/^(?:無視|無视|无视)(?:怪物)?防[禦御]率/],
    ["BOSS怪物傷害",/^(?:[·•■]?攻[擊击])?Boss.*?[傷伤]害/i],
    ["一般怪物傷害",/^一般怪物[傷伤]害/],["爆擊傷害",/^[爆暴][擊击][傷伤]害/],
    ["爆擊機率",/^[爆暴][擊击](?:機率|机率|率)/],["傷害",/^[傷伤]害/]
  ];
  function boxes(result){return result.items.map(i=>({...i,rawText:i.text,text:normalize(i.text),x:Math.min(...i.poly.map(p=>p[0])),y:Math.min(...i.poly.map(p=>p[1])),right:Math.max(...i.poly.map(p=>p[0])),bottom:Math.max(...i.poly.map(p=>p[1]))}));}
  function rows(items,raw=false){const groups=[];for(const i of [...items].sort((a,b)=>a.y-b.y)){
    const y=(i.y+i.bottom)/2,h=i.bottom-i.y;let r=groups.find(r=>Math.abs(r.y-y)<Math.min(r.h,h)*.55);
    if(!r){r={y,h,items:[]};groups.push(r);}r.items.push(i);
  }return groups.sort((a,b)=>a.y-b.y).map(r=>({...r,text:r.items.sort((a,b)=>a.x-b.x).map(i=>raw?i.rawText:i.text).join(" ")}));}
  function tooltipRow(all,i){
    const h=i.bottom-i.y,same=[i];
    // Continue a split label/value only across a nearby gap, never across
    // the transparent tooltip to an unrelated number in the background.
    for(const b of all.filter(b=>b!==i&&b.x>=i.x&&Math.abs((b.y+b.bottom-i.y-i.bottom)/2)<Math.min(h,b.bottom-b.y)*.55).sort((a,b)=>a.x-b.x)){
      if(b.x-Math.max(...same.map(x=>x.right))>h*1.5)break;
      same.push(b);
    }
    return same;
  }
  function crop(source,rect,height=48){const [x,y,w,h]=rect,scale=Math.min(4,Math.max(1,height/h));const c=document.createElement("canvas");c.width=Math.ceil(w*scale+32);c.height=Math.ceil(h*scale+32);const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,x,y,w,h,16,16,w*scale,h*scale);return c;}
  async function predict(ocr,source,limit=2000){return (await ocr.predict(source,{textDetLimitSideLen:limit,textDetLimitType:"max",textRecScoreThresh:.5}))[0];}
  function reading(text,label,percent,profile){
    const clean=normalize(text).replace(/\p{Extended_Pictographic}|\uFE0F/gu,"").replace(/[,，](?=\d{3}(?:\D|$))/g,"");
    const re=labels.find(l=>l[0]===label)?.[1],match=re&&clean.match(re);
    // A retry may contain only a numeric box, but another label or an unrelated
    // level must never supply this field's value. Negative readings stay unknown.
    if(!match&&!/^[:+▲△▴*·•■]*\d+(?:\.\d+)?%?(?:\([^A-Za-z\u3400-\u9fff]*\))?$/.test(clean))return null;
    const tail=match?clean.slice(match[0].length):clean,m=tail.match(/^[:+▲△▴*·•■]*([0-9]+(?:\.[0-9]+)?)(%?)/);
    if(!m)return null;
    return {value:Number(m[1]),percent:!!m[2]||(profile&&percent),valid:!percent||!!m[2]||profile};
  }
  async function recognize(blob,mode,onProgress){
    const bitmap=await createImageBitmap(blob);if(bitmap.width*bitmap.height>20000000){bitmap.close();throw Error("截图过大，请先裁剪面板");}
    const source=document.createElement("canvas");source.width=bitmap.width;source.height=bitmap.height;source.getContext("2d").drawImage(bitmap,0,0);bitmap.close();
    const ocr=await getEngine(onProgress);onProgress({status:"正在定位面板与文字",progress:.2});
    const first=await predict(ocr,source,1600),all=boxes(first),warnings=[],lines=[];
    const applied=all.find(i=>/套用中/.test(i.text)),set=all.find(i=>/^SET$/i.test(i.text)),character=all.find(i=>/CHARACTERINFO/i.test(i.text));
    if(mode!=="profile"&&character&&!applied&&!set)return {text:"",blocked:true,warnings:["这是角色能力值面板，请使用“角色面板截图”入口；主属性／攻击明细需要鼠标悬浮后的提示框。"]};
    if(mode==="breakdown"){
      if(!applied)return {text:rows(all).map(r=>r.text).join("\n"),blocked:true,warnings:["未找到“套用中的数值”，请框选悬浮提示框中的汇总区域再识别。"]};
      const end=all.find(i=>i.y>applied.bottom&&Math.abs(i.x-applied.x)<80&&/^\[基本/.test(i.text));
      const selected=all.filter(i=>(i.y+i.bottom)/2>(applied.y+applied.bottom)/2+5&&i.y<(end?.y??source.height)&&Math.abs(i.x-applied.x)<100&&/^(?:基本|%|[未末]套用|数值|數值|值)/.test(i.text));
      lines.push({text:"[套用中的數值]"});
      const used=new Set();
      const parseRow=text=>window.MSCalc.parseBreakdown(`[套用中的數值]\n${text}`).values;
      for(const i of selected){
        if(used.has(i))continue;
        const h=i.bottom-i.y,same=tooltipRow(all,i);
        same.forEach(b=>used.add(b));
        const original=same.sort((a,b)=>a.x-b.x).map(b=>b.rawText).join(" ");
        // Keep the retry inside the detected text row. Wide transparent-tooltip
        // crops expose background panel numbers and can append them to the total.
        const x=Math.max(0,i.x-4),right=Math.min(source.width,Math.max(...same.map(b=>b.right))+Math.max(4,h*.25));
        const rect=[x,Math.max(0,i.y-h*.15),right-x,h*1.3];
        const retry=rows(boxes(await predict(ocr,crop(source,rect))),true).map(r=>r.text).join(" ");
        const readings=[original,retry].map(text=>({text,values:parseRow(text)})).filter(r=>Object.keys(r.values).length===1);
        const signature=r=>JSON.stringify(r.values);
        let chosen=readings.at(-1);
        if(readings.length===2&&signature(readings[0])!==signature(readings[1])){
          const text=rows(boxes(await predict(ocr,crop(source,rect,72))),true).map(r=>r.text).join(" "),third={text,values:parseRow(text)};
          chosen=readings.find(r=>signature(r)===signature(third));
        }
        if(chosen)lines.push({text:chosen.text});
        else warnings.push(`明细行无法稳定读取，已留空：${original}`);
      }
    }else{
      let candidates=all.map(i=>({...i,label:labels.find(([,re])=>re.test(i.text))})).filter(i=>i.label);
      if(mode==="profile"){
        // A same-row STR / DEX pair locates Character Info; exclude Hyper Stat
        // and Inner Ability windows instead of interpreting their unrelated values.
        let pair;for(const s of candidates.filter(i=>i.label[0]==="STR"))for(const d of candidates.filter(i=>i.label[0]==="DEX"))if(d.x>s.x&&Math.abs(d.y-s.y)<Math.max(s.bottom-s.y,d.bottom-d.y)){pair=[s,d];break;}
        if(!pair)return {text:"",blocked:true,warnings:["未定位到角色面板的 STR／DEX 两列，请框选完整能力值面板重试。"]};
        const [s,d]=pair,width=d.x-s.x,top=s.y-4,right=Math.min(source.width,d.x+width);
        candidates=candidates.filter(i=>i.x>=s.x-5&&i.x<right&&i.y>=top&&i.y<top+width*1.05);
        for(const i of candidates)i.boundary=i.x<d.x-5?d.x-5:right;
      }else{
        // Camera perspective can move the lower SET rows left of the SET title.
        const setLeft=set?Math.min(set.x,...all.filter(i=>/\d+套[裝装]效果/.test(i.text)&&i.x>set.x*.7).map(i=>i.x))-12:source.width;
        if(set){candidates=candidates.filter(i=>i.right<setLeft);warnings.push("已排除右侧 SET 套装栏；套装变化请另填。");}
        const firstStat=candidates.find(i=>/^(STR|DEX|INT|LUK)$/.test(i.label[0]));
        if(firstStat)candidates=candidates.filter(i=>i.x>=firstStat.x-20&&i.y>=firstStat.y-5);
        const soul=all.find(i=>/靈.{0,2}武器|灵.{0,2}武器|Lv\.?\d+.*攻.*魔力/.test(i.text));
        if(soul){candidates=candidates.filter(i=>i.y<soul.y-10);warnings.push("灵魂区未合并；请核对是否已计入装备总值，避免重复。");}
        for(const i of candidates)i.boundary=setLeft;
      }
      let count=0;
      for(const i of candidates){onProgress({status:`正在复核属性 ${++count}/${candidates.length}`,progress:.25+.7*count/candidates.length});
        const label=i.label[0],h=i.bottom-i.y,percent=/傷害|機率|防禦率/.test(label),profile=mode==="profile",same=all.filter(b=>b.x>=i.x-3&&b.x<i.boundary&&Math.abs((b.y+b.bottom-i.y-i.bottom)/2)<h*.55);
        const initial=reading(same.sort((a,b)=>a.x-b.x).map(b=>b.text).join(""),label,percent,profile);
        const rect=[Math.max(0,i.x-8),Math.max(0,i.y-h*.15),Math.max(1,Math.min(source.width,i.boundary)-Math.max(0,i.x-8)),h*1.3];
        const r=await predict(ocr,crop(source,rect)),joined=rows(boxes(r)).map(x=>x.text).join(" "),retry=reading(joined,label,percent,profile);
        let choice=retry?.valid?retry:initial?.valid?initial:null;
        if(initial?.valid&&retry?.valid&&initial.value!==retry.value){
          const r2=await predict(ocr,crop(source,rect,72)),v=reading(rows(boxes(r2)).map(x=>x.text).join(" "),label,percent,profile);
          choice=v?.valid&&[initial.value,retry.value].includes(v.value)?v:null;
        }
        if(label==="無視防禦率"&&choice?.value>100)choice=null;
        if(!choice){warnings.push(`${label}数值不清晰，已留空，请核对原图。`);continue;}
        // Import the displayed total. Parenthesized components are explanatory
        // details, not independent additions; they are particularly OCR-noisy.
        lines.push({text:`${label} : ${choice.value}${choice.percent?"%":""}`,label,value:choice.value,percent:choice.percent});
      }
    }
    return {text:lines.map(i=>i.text).join("\n"),lines,warnings,method:"paddle-regions"};
  }
  window.MSScreenshotOCR={version,recognize(blob,{mode="equipment",onProgress=()=>{}}={}){const job=chain.catch(()=>{}).then(()=>recognize(blob,mode,onProgress)).catch(async e=>{const old=engine;engine=null;if(old)try{await(await old).dispose();}catch{}throw e;});chain=job;return job;},async terminate(){await chain.catch(()=>{});const old=engine;engine=null;if(old)await(await old).dispose();}};
})();
