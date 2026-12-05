(function () {
  "use strict";
  if (window.MSScreenshotOCR) return;
  const base = new URL("vendor/ocr/", document.currentScript.src);
  let library, workerPromise, workerLanguages="chi_tra+chi_sim+eng", chain=Promise.resolve();
  let activeProgress=()=>{};
  function loadLibrary() {
    if(!library)library=new Promise((resolve,reject)=>{
      const script=document.createElement("script");script.src=new URL("tesseract.min.js",base).href;
      script.onload=()=>resolve(window.Tesseract);script.onerror=()=>{library=null;script.remove();reject(new Error("识别组件下载失败"));};document.head.append(script);
    });return library;
  }
  async function getWorker() {
    if(!workerPromise)workerPromise=(async()=>{
      workerLanguages="chi_tra+chi_sim+eng";
      const T=await loadLibrary();
      const w=await T.createWorker("chi_tra+chi_sim+eng",1,{
        workerPath:new URL("worker.min.js",base).href,corePath:base.href,langPath:base.href,
        gzip:false,logger:event=>activeProgress(event),errorHandler:()=>{}
      });
      await w.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});return w;
    })().catch(error=>{workerPromise=null;throw error;});
    return workerPromise;
  }
  async function preprocess(blob) {
    const bitmap=await createImageBitmap(blob);
    // Crop to the relevant game panel before pasting; retain colour because white/gold game text varies.
    const scale=Math.min(3,Math.max(1,1800/bitmap.width),5000/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement("canvas");canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    if(canvas.width*canvas.height>20000000){bitmap.close();throw new Error("截图尺寸过大，请先裁剪装备或角色面板");}
    const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    return canvas;
  }
  function geometricLines(data) {
    const words=(data.words||[]).filter(w=>w.text.trim()).sort((a,b)=>(a.bbox.y0+a.bbox.y1-b.bbox.y0-b.bbox.y1)||a.bbox.x0-b.bbox.x0);
    const rows=[];
    for(const word of words){
      const y=(word.bbox.y0+word.bbox.y1)/2,h=word.bbox.y1-word.bbox.y0;
      let row=rows.find(r=>Math.abs(r.y-y)<Math.max(7,Math.min(r.h,h)*.65));
      if(!row){row={y,h,words:[]};rows.push(row);}row.words.push(word);
    }
    return rows.sort((a,b)=>a.y-b.y).map(row=>{
      row.words.sort((a,b)=>a.bbox.x0-b.bbox.x0);
      return {text:row.words.map(w=>w.text).join(" "),confidence:row.words.reduce((s,w)=>s+w.confidence,0)/row.words.length,
        bbox:{x0:Math.min(...row.words.map(w=>w.bbox.x0)),y0:Math.min(...row.words.map(w=>w.bbox.y0)),x1:Math.max(...row.words.map(w=>w.bbox.x1)),y1:Math.max(...row.words.map(w=>w.bbox.y1))}};
    });
  }
  // Character Info uses grey panels with white/gold text. Detect those panels
  // before OCR so the portrait and decorative frame cannot dominate segmentation.
  async function profileRegions(blob) {
    const bitmap=await createImageBitmap(blob), source=document.createElement("canvas");
    if(bitmap.width*bitmap.height>20000000){bitmap.close();throw new Error("截图尺寸过大，请先裁剪角色面板");}
    const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height),Math.sqrt(4000000/(bitmap.width*bitmap.height)));
    source.width=Math.max(1,Math.round(bitmap.width*scale));source.height=Math.max(1,Math.round(bitmap.height*scale));
    source.getContext("2d").drawImage(bitmap,0,0,source.width,source.height);bitmap.close();
    const w=source.width,h=source.height,pixels=source.getContext("2d").getImageData(0,0,w,h).data;
    const grey=(x,y)=>{const i=(y*w+x)*4,a=Math.max(pixels[i],pixels[i+1],pixels[i+2]),b=Math.min(pixels[i],pixels[i+1],pixels[i+2]);return a>70&&a<185&&a-b<42;};
    const bands=[];
    for(let y=0;y<h;y++){let n=0;for(let x=0;x<w;x++)if(grey(x,y))n++;if(n<w*.4)continue;let band=bands.at(-1);if(!band||y-band.end>3){band={start:y,end:y};bands.push(band);}else band.end=y;}
    const regions=[];
    for(const band of bands){if(band.end-band.start<35)continue;const runs=[];
      for(let x=0;x<w;x++){let n=0;for(let y=band.start;y<=band.end;y++)if(grey(x,y))n++;if(n<(band.end-band.start+1)*.5)continue;let run=runs.at(-1);if(!run||x-run.end>2){run={start:x,end:x};runs.push(run);}else run.end=x;}
      const run=runs.sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0];if(run&&run.end-run.start>w*.4)regions.push({x:run.start,y:band.start,w:run.end-run.start+1,h:band.end-band.start+1});
    }
    if(!regions.length)regions.push({x:0,y:0,w,h});
    return {source,regions:regions.slice(0,6)};
  }
  const profileLabels=[
    ["STR",/^STR\b/i],["DEX",/^DEX\b/i],["INT",/^INT\b/i],["LUK",/^LUK\b/i],
    ["最終傷害",/^最[終终][傷伤]害/],["無視防禦率",/^(?:無視|无视)防[禦御]率/],
    ["魔法攻擊力",/^魔法攻[擊击]力/],["攻擊力",/^(?:物理)?攻[擊击]力/],
    ["BOSS怪物傷害",/^BOSS.*?[傷伤]害/i],["一般怪物傷害",/^一般怪物[傷伤]害/],
    ["爆擊機率",/^[爆暴][擊击](?:機率|机率|率)/],["爆擊傷害",/^[爆暴][擊击][傷伤]害/],["傷害",/^[傷伤]害/]
  ];
  function profileVariant(source,region,column,variant) {
    const canvas=document.createElement("canvas"),scale=Math.min(4,2400/(region.w/2),3200/region.h,Math.sqrt(8000000/(region.w/2*region.h)));
    canvas.width=Math.max(1,Math.round(region.w/2*scale));canvas.height=Math.max(1,Math.round(region.h*scale));
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.drawImage(source,region.x+column*region.w/2,region.y,region.w/2,region.h,0,0,canvas.width,canvas.height);
    if(variant==="color")return canvas;
    let bg;
    if(variant==="adaptive"){const blur=document.createElement("canvas");blur.width=canvas.width;blur.height=canvas.height;const b=blur.getContext("2d");b.filter="blur(18px)";b.drawImage(canvas,0,0);bg=b.getImageData(0,0,canvas.width,canvas.height).data;}
    const image=ctx.getImageData(0,0,canvas.width,canvas.height),a=image.data;
    for(let i=0;i<a.length;i+=4){const v=variant==="invert"?255-(.299*a[i]+.587*a[i+1]+.114*a[i+2]):variant==="adaptive"?(Math.max(a[i],a[i+1])-Math.max(bg[i],bg[i+1])>10?0:255):(Math.max(a[i],a[i+1])>(variant==="threshold-high"?175:150)?0:255);a[i]=a[i+1]=a[i+2]=v;}
    ctx.putImageData(image,0,0);return canvas;
  }
  async function recognizeProfile(worker,blob) {
    const {source,regions}=await profileRegions(blob),output=[],warnings=[];
    if(workerLanguages!=="chi_tra+eng"){await worker.reinitialize("chi_tra+eng",1);workerLanguages="chi_tra+eng";}
    await worker.setParameters({tessedit_pageseg_mode:"6",preserve_interword_spaces:"1"});
    let completed=0;
    for(const region of regions)for(const column of [0,1]){
      activeProgress({status:`正在识别角色面板分区 ${++completed}/${regions.length*2}`,progress:completed/(regions.length*2)});
      const rows=[];
      for(const variant of ["color","invert","adaptive","threshold","threshold-high"]){
        const canvas=profileVariant(source,region,column,variant),{data}=await worker.recognize(canvas);
        for(const line of data.lines||[]){
          const words=line.words||[],text=words.map(w=>w.text).join(" ").replace(/\s+/g,"");
          const label=profileLabels.find(([,re])=>re.test(text));
          const y=(line.bbox.y0+line.bbox.y1)/2,height=line.bbox.y1-line.bbox.y0;
          let row=rows.find(r=>Math.abs(r.y-y)<Math.max(10,Math.min(r.height,height)*.7));
          if(!row){row={y,height,labels:[],values:[]};rows.push(row);}
          if(label)row.labels.push(label[0]);
          const right=words.filter(w=>w.bbox.x0>canvas.width*.5).map(w=>w.text).join("").replace(/[,，](?=\d{3}(?:\D|$))/g,"");
          const number=right.match(/(-?\d+(?:[.,]\d+)?)(%?)[^\d]*$/);
          if(number)row.values.push({value:Number(number[1].replace(",",".")),percent:!!number[2],variant});
        }
      }
      // Retry unreadable Chinese labels without the English model. Numbers never imply a label.
      if(rows.some(row=>!row.labels.length&&row.values.length>=2)){await worker.reinitialize("chi_tra",1);workerLanguages="chi_tra";}
      for(const row of rows)if(!row.labels.length&&row.values.length>=2){
        await worker.setParameters({tessedit_pageseg_mode:"7"});
        for(const variant of ["color","invert"]){
          const labelSource=profileVariant(source,region,column,variant);
          const crop=document.createElement("canvas"),pad=24,y=Math.max(0,Math.floor(row.y-row.height*.7));
          crop.width=Math.round(labelSource.width*.55)+pad*2;crop.height=Math.ceil(row.height*1.4)+pad*2;
          const ctx=crop.getContext("2d");ctx.fillStyle=variant==="invert"?"#fff":"#717b88";ctx.fillRect(0,0,crop.width,crop.height);ctx.drawImage(labelSource,0,y,labelSource.width*.55,crop.height-pad*2,pad,pad,labelSource.width*.55,crop.height-pad*2);
          const {data}=await worker.recognize(crop),text=data.text.replace(/\s+/g,"");
          const label=profileLabels.find(([,re])=>re.test(text));if(label){row.labels.push(label[0]);break;}
        }
        await worker.setParameters({tessedit_pageseg_mode:"6"});
      }
      if(workerLanguages!=="chi_tra+eng"){await worker.reinitialize("chi_tra+eng",1);workerLanguages="chi_tra+eng";await worker.setParameters({tessedit_pageseg_mode:"6",preserve_interword_spaces:"1"});}
      for(const row of rows){const labels=[...new Set(row.labels)];if(labels.length!==1)continue;const label=labels[0],percent=!/^(STR|DEX|INT|LUK|攻擊力|魔法攻擊力)$/.test(label);
        const votes=new Map();
        // A variant can yield overlapping OCR lines; count it only once, and omit conflicting readings.
        for(const variant of ["color","invert","adaptive","threshold","threshold-high"]){
          const values=new Set(row.values.filter(v=>v.variant===variant&&v.percent===percent).map(v=>String(v.value)));
          if(values.size===1){const key=[...values][0];votes.set(key,(votes.get(key)||0)+1);}
        }
        const ranked=[...votes].sort((a,b)=>b[1]-a[1]);
        if(!ranked.length||ranked[0][1]<2||(ranked[1]&&ranked[0][1]===ranked[1][1])){warnings.push(`${label}多次识别未一致，请手动核对`);continue;}
        output.push({label,value:Number(ranked[0][0]),percent,agreement:ranked[0][1]/5});
      }
    }
    const lines=[];
    for(const label of new Set(output.map(row=>row.label))){
      const readings=output.filter(row=>row.label===label);
      if(new Set(readings.map(row=>row.value)).size!==1){warnings.push(`${label}不同分区结果冲突，已留空，请手动核对`);continue;}
      const best=readings.reduce((a,b)=>a.agreement>b.agreement?a:b);
      lines.push({...best,text:`${label} : ${best.value}${best.percent?"%":""}`});
    }
    // Agreement measures repeated readings, not the probability that a field is correct.
    return {text:lines.map(row=>row.text).join("\n"),lines,warnings,method:"profile-regions"};
  }
  window.MSScreenshotOCR={
    recognize(blob,{onProgress=()=>{},mode}={}) {
      const job=chain.catch(()=>{}).then(async()=>{
        activeProgress=onProgress;
        try {
          const worker=await getWorker();
          if(mode==="profile")return await recognizeProfile(worker,blob);
          if(workerLanguages!=="chi_tra+chi_sim+eng"){await worker.reinitialize("chi_tra+chi_sim+eng",1);workerLanguages="chi_tra+chi_sim+eng";}
          await worker.setParameters({tessedit_pageseg_mode:"11",preserve_interword_spaces:"1"});
          const canvas=await preprocess(blob);
          const {data}=await worker.recognize(canvas);
          const lines=geometricLines(data);
          return {text:lines.length?lines.map(line=>line.text).join("\n"):data.text,confidence:data.confidence,lines};
        }catch(error){
          const failed=workerPromise;workerPromise=null;
          if(failed)failed.then(w=>w.terminate()).catch(()=>{});
          throw error;
        }finally{activeProgress=()=>{};}
      });chain=job;return job;
    },
    async terminate(){const active=workerPromise;workerPromise=null;if(active)await(await active).terminate();}
  };
})();
