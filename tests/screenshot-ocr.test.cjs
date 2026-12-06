const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const filename=path.join(__dirname,'../docs/assets/screenshot-ocr.js');
const context={window:{},document:{currentScript:{src:'https://example.invalid/assets/screenshot-ocr.js'}},URL};
vm.runInNewContext(fs.readFileSync(filename,'utf8').replace('window.MSScreenshotOCR={version,','window.__readOcr=reading;window.__tooltipRow=tooltipRow;window.__boxes=boxes;window.__rows=rows;window.MSScreenshotOCR={version,'),context);
const read=context.window.__readOcr;
test('OCR numeric readings reject wrong labels, levels and negative values',()=>{
 for(const text of ['Lv.289 ▲78.35%','魔法攻擊力 +11','-11','物理攻擊力 -11','HP 999'])assert.equal(read(text,'物理攻擊力',false,false),null,text);
 assert.equal(read('Lv.289 ▲78.35%','爆擊傷害',true,true),null);
 assert.equal(read('物理攻擎力 +11','物理攻擊力',false,false).value,11);
 assert.equal(read('▲4, 280','攻擊力',false,true).value,4280);
 assert.equal(read('爆擊傷害 👍78.35%','爆擊傷害',true,true).value,78.35);
 assert.equal(read('爆擊傷害 78.35','爆擊傷害',true,true).value,78.35);
 assert.equal(read('BOSS怪物傷害 +35','BOSS怪物傷害',true,false).valid,false);
});

test('tooltip row keeps split digits nearby and excludes distant background numbers',()=>{
 const row=context.window.__tooltipRow;
 const label={x:34,y:165,right:113,bottom:179},colon={x:108,y:167,right:125,bottom:178},value={x:124,y:166,right:159,bottom:177},background={x:309,y:165,right:331,bottom:176};
 assert.deepEqual(Array.from(row([label,background,value,colon],label)),[label,colon,value]);
 const combined={x:49,y:184,right:163,bottom:203},other={x:309,y:182,right:331,bottom:193};
 assert.deepEqual(Array.from(row([combined,other],combined)),[combined]);
 const boxes=context.window.__boxes({items:[{text:'%未套用數值:240 109',poly:[[0,0],[100,0],[100,12],[0,12]]}]});
 assert.equal(context.window.__rows(boxes,true)[0].text,'%未套用數值:240 109');
});
test('pinned PaddleOCR assets retain their source checksums',()=>{
 const root=path.join(__dirname,'../docs/assets/vendor/paddle'),manifest=JSON.parse(fs.readFileSync(path.join(root,'sources.json'),'utf8'));
 assert.equal(manifest.sdk,'@paddleocr/paddleocr-js@0.4.2');
 for(const item of manifest.files){const bytes=fs.readFileSync(path.join(root,item.file));assert.equal(bytes.length,item.bytes,item.file);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),item.sha256,item.file);}
});
