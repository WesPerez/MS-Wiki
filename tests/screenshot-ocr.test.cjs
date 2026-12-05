const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const filename=path.join(__dirname,'../docs/assets/screenshot-ocr.js');
const context={window:{},document:{currentScript:{src:'https://example.invalid/assets/screenshot-ocr.js'}},URL};
vm.runInNewContext(fs.readFileSync(filename,'utf8').replace('window.MSScreenshotOCR={version,','window.__readOcr=reading;window.MSScreenshotOCR={version,'),context);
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
test('pinned PaddleOCR assets retain their source checksums',()=>{
 const root=path.join(__dirname,'../docs/assets/vendor/paddle'),manifest=JSON.parse(fs.readFileSync(path.join(root,'sources.json'),'utf8'));
 assert.equal(manifest.sdk,'@paddleocr/paddleocr-js@0.4.2');
 for(const item of manifest.files){const bytes=fs.readFileSync(path.join(root,item.file));assert.equal(bytes.length,item.bytes,item.file);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),item.sha256,item.file);}
});
