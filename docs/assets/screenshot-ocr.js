(function () {
  "use strict";
  if (window.MSScreenshotOCR) return;
  const base = new URL("vendor/ocr/", document.currentScript.src);
  let library, workerPromise, chain=Promise.resolve();
  let activeProgress=()=>{};
  function loadLibrary() {
    if(!library)library=new Promise((resolve,reject)=>{
      const script=document.createElement("script");script.src=new URL("tesseract.min.js",base).href;
      script.onload=()=>resolve(window.Tesseract);script.onerror=()=>{library=null;script.remove();reject(new Error("识别组件下载失败"));};document.head.append(script);
    });return library;
  }
  async function getWorker() {
    if(!workerPromise)workerPromise=(async()=>{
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
  window.MSScreenshotOCR={
    recognize(blob,{onProgress=()=>{}}={}) {
      const job=chain.catch(()=>{}).then(async()=>{
        activeProgress=onProgress;
        try {
          const worker=await getWorker(),canvas=await preprocess(blob);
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
