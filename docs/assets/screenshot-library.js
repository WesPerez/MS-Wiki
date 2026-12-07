(function () {
  "use strict";
  if (window.MSScreenshotLibrary) return;
  const DB_NAME="mswiki-screenshots-v1", MAX_COUNT=100, MAX_BYTES=200*1024*1024, MAX_FILE=15*1024*1024;
  let opening;
  function database() {
    if (!opening) opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(DB_NAME,1);
      request.onupgradeneeded=()=>{for(const name of ["metadata","images"])request.result.createObjectStore(name,{keyPath:"id"});};
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error("图片库被其他旧页面占用，请关闭旧页面后重试"));
      request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>{db.close();opening=null;};resolve(db);};
    }).catch(error=>{opening=null;throw error;});
    return opening;
  }
  async function transaction(mode,action) {
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(["metadata","images"],mode);let result,customError;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(customError||tx.error||Error("图片库操作未完成"));
      tx.onerror=()=>{};
      try{action(tx.objectStore("metadata"),tx.objectStore("images"),value=>{result=value;},error=>{customError=error;tx.abort();});}catch(error){customError=error;tx.abort();}
    });
  }
  const list=()=>transaction("readonly",(meta,images,done)=>{meta.getAll().onsuccess=e=>done(e.target.result.sort((a,b)=>b.updatedAt-a.updatedAt));});
  const get=id=>transaction("readonly",(meta,images,done)=>{images.get(id).onsuccess=e=>done(e.target.result);});
  async function validate(blob) {
    if (!(blob instanceof Blob)||!blob.size) throw Error("请选择非空图片");
    if (blob.size>MAX_FILE) throw Error("图片超过15 MB，请先裁剪");
    if (!/^image\/(png|jpeg|webp)$/.test(blob.type)) throw Error("请选择PNG、JPEG或WebP图片");
    const bitmap=await createImageBitmap(blob).catch(()=>{throw Error("图片无法读取，请重新选择有效图片");});
    if(bitmap.width*bitmap.height>20000000){bitmap.close();throw Error("图片超过2000万像素，请先裁剪");}
    return bitmap;
  }
  async function add(blob,{name="截图",kind="equipment",label="装备截图"}={}) {
    const bitmap=await validate(blob),width=bitmap.width,height=bitmap.height;
    let thumbnail;
    try{const scale=Math.min(1,256/width,160/height),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);thumbnail=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",.8));}finally{bitmap.close();}
    if(!thumbnail)throw Error("无法创建图片预览");
    const hash=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer());
    const id=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
    return transaction("readwrite",(meta,images,done,fail)=>{
      meta.getAll().onsuccess=e=>{
        const rows=e.target.result,existing=rows.find(r=>r.id===id),now=Date.now();
        if(existing){existing.updatedAt=now;existing.labels=[...new Set([...existing.labels,label])];meta.put(existing);done({record:existing,duplicate:true});return;}
        const storedBytes=blob.size+thumbnail.size;
        if(rows.length>=MAX_COUNT||rows.reduce((n,r)=>n+r.storedBytes,0)+storedBytes>MAX_BYTES){fail(Error("图片库已达100张或200 MB上限，请先删除不需要的图片；本次仍可识别"));return;}
        const record={id,name:String(name).trim().slice(0,100)||"截图",kind,labels:[label],width,height,size:blob.size,storedBytes,createdAt:now,updatedAt:now};
        meta.add(record);images.add({id,blob,thumbnail});done({record,duplicate:false});
      };
    });
  }
  const remove=ids=>transaction("readwrite",(meta,images,done)=>{for(const id of new Set(ids)){meta.delete(id);images.delete(id);}done(true);});
  const rename=(id,name)=>transaction("readwrite",(meta,images,done,fail)=>{
    const value=String(name).trim().slice(0,100);if(!value){fail(Error("名称不能为空"));return;}
    meta.get(id).onsuccess=e=>{const row=e.target.result;if(!row){fail(Error("图片已被删除，请刷新图片库"));return;}row.name=value;meta.put(row);done(row);};
  });
  const size=n=>n<1024*1024?`${Math.ceil(n/1024)} KB`:`${(n/1024/1024).toFixed(1)} MB`;
  const message=error=>error?.name==="QuotaExceededError"?"浏览器存储空间不足，请在图片库删除旧图片；本次仍可识别":error?.name==="SecurityError"?"浏览器不允许保存图片；可继续识别，或更换浏览器设置后重试":error.message||"图片库暂时不可用";
  function create(root) {
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
    const button=(parent,text,handler)=>{const b=el("button",text);b.type="button";b.addEventListener("click",handler);parent.append(b);return b;};
    const dialog=el("dialog",undefined,"ms-library");dialog.setAttribute("aria-label","我的截图");root.append(dialog);
    const heading=el("div",undefined,"ms-library-heading");heading.append(el("strong","我的截图"));dialog.append(heading);
    const body=el("div",undefined,"ms-library-body");dialog.append(body);
    body.append(el("p","仅保存在此浏览器，不上传服务器。共用同一浏览器配置的人也能看到；清除网站数据会删除图片，不跨设备同步。","ms-hint"));
    const toolbar=el("div",undefined,"ms-toolbar");body.append(toolbar);
    const search=el("input");search.type="search";search.placeholder="搜索名称或截图用途";search.setAttribute("aria-label","搜索截图");toolbar.append(search);
    const targetLabel=el("label","使用到："),target=el("select");target.setAttribute("aria-label","截图填入位置");targetLabel.append(target);toolbar.append(targetLabel);
    const summary=el("p","","ms-hint"),status=el("p","","ms-hint");summary.setAttribute("role","status");status.setAttribute("role","status");body.append(summary,status);
    const actions=el("div",undefined,"ms-toolbar");body.append(actions);
    const cards=el("div",undefined,"ms-library-grid");body.append(cards);
    const viewer=el("section",undefined,"ms-library-viewer");viewer.hidden=true;body.append(viewer);
    const targets=new Map(),selected=new Set(),urls=new Set();let rows=[],generation=0,loadGeneration=0,trigger,viewUrl;
    const release=()=>{generation++;for(const url of urls)URL.revokeObjectURL(url);urls.clear();if(viewUrl)URL.revokeObjectURL(viewUrl);viewUrl=null;cards.replaceChildren();viewer.replaceChildren();viewer.hidden=true;};
    const close=()=>{dialog.close();};
    button(heading,"关闭图片库 ×",close);
    dialog.addEventListener("close",()=>{loadGeneration++;release();trigger?.focus();});
    dialog.addEventListener("keydown",event=>event.stopPropagation());
    const updateSelected=()=>{deleteButton.disabled=!selected.size;deleteButton.textContent=`删除所选（${selected.size}）`;};
    button(actions,"全选当前结果",()=>{for(const row of filtered())selected.add(row.id);render();});
    button(actions,"取消选择",()=>{selected.clear();render();});
    const deleteButton=button(actions,"删除所选（0）",async()=>{
      if(!selected.size||!confirm(`从此浏览器永久删除所选${selected.size}张截图？已填入计算器的数值不受影响。`))return;
      deleteButton.disabled=true;
      try{await remove([...selected]);selected.clear();await refresh();status.textContent="已删除所选截图并释放占用空间";}catch(error){status.textContent=message(error);updateSelected();}
    });
    const refreshButton=button(actions,"刷新列表",()=>refresh());
    const filtered=()=>{const q=search.value.trim().toLowerCase();return rows.filter(r=>`${r.name} ${r.labels.join(" ")}`.toLowerCase().includes(q));};
    async function preview(row) {
      const current=generation;
      try{const image=await get(row.id);if(current!==generation||!dialog.open)return;if(!image)throw Error("图片已被删除，请刷新列表");if(viewUrl)URL.revokeObjectURL(viewUrl);viewUrl=URL.createObjectURL(image.blob);viewer.replaceChildren();viewer.hidden=false;viewer.append(el("strong",row.name));const controls=el("div",undefined,"ms-toolbar");button(controls,"收起原图",()=>{viewer.hidden=true;if(viewUrl)URL.revokeObjectURL(viewUrl);viewUrl=null;viewer.replaceChildren();});viewer.append(controls);const img=el("img");img.src=viewUrl;img.alt=`${row.name}原图`;viewer.append(img);viewer.scrollIntoView({block:"start"});}catch(error){status.textContent=message(error);}
    }
    async function choose(row) {
      const destination=targets.get(target.value),current=generation;
      if(!destination){status.textContent="请先选择填入位置";return;}
      try{const image=await get(row.id);if(current!==generation||!dialog.open)return;if(!image)throw Error("图片已被删除，请刷新列表");close();destination.select(image.blob,row);}catch(error){status.textContent=message(error);}
    }
    function render() {
      release();const current=generation,matches=filtered();updateSelected();
      summary.textContent=`共${rows.length}张 · 占用${size(rows.reduce((n,r)=>n+r.storedBytes,0))} · 上限100张／200 MB${search.value?` · 匹配${matches.length}张`:""}`;
      if(!matches.length){cards.append(el("p",rows.length?"没有匹配的截图":"还没有保存的截图。上传或粘贴到计算器后，会自动保存在这里。"));return;}
      for(const row of matches){
        const card=el("article",undefined,"ms-library-card");card.dataset.imageId=row.id;cards.append(card);
        const pickLabel=el("label",undefined,"ms-library-select"),check=el("input");check.type="checkbox";check.checked=selected.has(row.id);check.setAttribute("aria-label",`选择 ${row.name}`);check.addEventListener("change",()=>{if(check.checked)selected.add(row.id);else selected.delete(row.id);updateSelected();});pickLabel.append(check,el("strong",row.name));card.append(pickLabel);
        const thumb=button(card,"",()=>preview(row));thumb.className="ms-library-thumb";thumb.setAttribute("aria-label",`预览 ${row.name}`);const img=el("img");img.alt=row.name;thumb.append(img);
        get(row.id).then(image=>{if(current!==generation||!dialog.open)return;if(!image){status.textContent="部分图片已在其他页面删除，请刷新列表";return;}const url=URL.createObjectURL(image.thumbnail);urls.add(url);img.src=url;}).catch(error=>{if(current===generation)status.textContent=message(error);});
        card.append(el("small",`${row.width}×${row.height} · ${size(row.size)} · ${new Date(row.createdAt).toLocaleString("zh-CN")}`),el("small",row.labels.join("、")));
        const controls=el("div",undefined,"ms-toolbar");card.append(controls);button(controls,"选用并识别",()=>choose(row));
        button(controls,"重命名",async()=>{const name=prompt("截图名称",row.name);if(name===null)return;try{await rename(row.id,name);await refresh();status.textContent="名称已保存";}catch(error){status.textContent=message(error);}});
      }
    }
    async function refresh() {
      refreshButton.disabled=true;status.textContent="正在读取图片库…";const current=++loadGeneration;
      try{const result=await list();if(!dialog.open||current!==loadGeneration)return;rows=result;for(const id of selected)if(!rows.some(r=>r.id===id))selected.delete(id);status.textContent="";render();}catch(error){if(current===loadGeneration)status.textContent=message(error);}finally{if(current===loadGeneration)refreshButton.disabled=false;}
    }
    search.addEventListener("input",render);
    return {
      register(id,label,select){targets.set(id,{select});const option=el("option",label);option.value=id;target.append(option);},
      open(id){trigger=document.activeElement;if(id&&targets.has(id))target.value=id;selected.clear();search.value="";dialog.showModal();refresh();},
      save:add,
      dispose(){if(dialog.open)dialog.close();release();dialog.remove();}
    };
  }
  window.MSScreenshotLibrary={create,add,list,get,remove,rename,validate,message,limits:{count:MAX_COUNT,bytes:MAX_BYTES,file:MAX_FILE}};
})();
