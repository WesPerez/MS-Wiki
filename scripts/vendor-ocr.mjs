// Reproducible browser OCR assets; no npm install or server component required.
import {mkdir, writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const root = new URL("../docs/assets/vendor/ocr/", import.meta.url);
await mkdir(root, {recursive:true});
const files = [
  ["tesseract.min.js", "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js"],
  ["worker.min.js", "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js"],
  ["tesseract-core-lstm.wasm.js", "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm.js"],
  ["tesseract-core-lstm.wasm", "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-lstm.wasm"],
  ["tesseract-core-simd-lstm.wasm.js", "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js"],
  ["tesseract-core-simd-lstm.wasm", "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm"],
  ...["eng", "chi_tra", "chi_sim"].map(lang=>[`${lang}.traineddata`, `https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0/${lang}.traineddata`]),
  ["LICENSE-tesseract-js.txt", "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/LICENSE.md"],
  ["LICENSE-tessdata.txt", "https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0/LICENSE"]
];
const manifest = [];
for (const [file, source] of files) {
  const response=await fetch(source,{signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw new Error(`${file}: HTTP ${response.status}`);
  const bytes=new Uint8Array(await response.arrayBuffer());
  await writeFile(new URL(file,root),bytes);
  manifest.push({file,source,bytes:bytes.length,sha256:createHash("sha256").update(bytes).digest("hex")});
  console.log(file,bytes.length);
}
await writeFile(new URL("sources.json",root),JSON.stringify({retrieved:"2026-12-05",files:manifest},null,2)+"\n");
