// Rebuild the pinned official browser SDK in a temporary npm workspace.
// Usage: node scripts/vendor-paddle.mjs
// Or reuse an installed matching workspace: --workspace C:/path/to/workspace
import {mkdir, mkdtemp, readFile, writeFile, copyFile, readdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";

const root = new URL("../docs/assets/vendor/paddle/", import.meta.url);
await mkdir(root, {recursive:true});
const workspaceAt = process.argv.indexOf("--workspace");
const workspace = workspaceAt >= 0 ? process.argv[workspaceAt + 1] : await mkdtemp(join(tmpdir(), "mswiki-paddle-build-"));
if (!workspace) throw new Error("--workspace needs a path");
const lock = JSON.parse(await readFile(new URL("build-lock.json", root), "utf8"));
if (workspaceAt < 0) {
  await writeFile(join(workspace, "package.json"), JSON.stringify({private:true, dependencies:lock.packages[""].dependencies}, null, 2));
  await writeFile(join(workspace, "package-lock.json"), JSON.stringify(lock, null, 2));
  execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["ci", "--no-audit", "--no-fund", "--registry=https://registry.npmjs.org"], {cwd:workspace, stdio:"inherit", shell:process.platform === "win32"});
}
const modules = join(workspace, "node_modules");
for (const [name, version] of Object.entries(lock.packages[""].dependencies)) {
  const pkg = JSON.parse(await readFile(join(modules, name, "package.json"), "utf8"));
  if (pkg.version !== version) throw new Error(`${name}: expected ${version}, got ${pkg.version}`);
}
const {build} = await import(pathToFileURL(join(modules, "esbuild/lib/main.js")));
await build({
  entryPoints:[join(modules, "@paddleocr/paddleocr-js/dist/index.mjs")],
  outdir:fileURLToPath(root), entryNames:"paddleocr", bundle:true, format:"esm", platform:"browser",
  // These require() calls belong to OpenCV's inactive Node branch. No browser shims are needed.
  external:["fs", "path"], splitting:true, minify:true, legalComments:"linked", logLevel:"info"
});
await mkdir(new URL("assets/", root), {recursive:true});
const sdk = join(modules, "@paddleocr/paddleocr-js/dist");
const worker = (await readdir(join(sdk, "assets"))).find(name => /^worker-entry-.+\.js$/.test(name));
if (!worker) throw new Error("Official SDK worker was not found");
await copyFile(join(sdk, "assets", worker), new URL(`assets/${worker}`, root));
for (const name of ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"])
  await copyFile(join(modules, "onnxruntime-web/dist", name), new URL(name, root));
await copyFile(join(modules, "@techstark/opencv-js/LICENSE"), new URL("LICENSE-opencv.txt", root));
await copyFile(join(modules, "js-yaml/LICENSE"), new URL("LICENSE-js-yaml.txt", root));

const remoteFiles = [
  ["PP-OCRv5_mobile_det.tar", "https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv5_mobile_det_onnx_infer.tar", "781056046c9ed77a15c94681605db6a0f62317c2e9cce6931c71da2478d4bc30"],
  ["PP-OCRv5_mobile_rec.tar", "https://paddle-model-ecology.bj.bcebos.com/paddlex/official_inference_model/paddle3.0.0/PP-OCRv5_mobile_rec_onnx_infer.tar", "f7e792bc836f36e7ef895ad47c426d75b0b75b1650caa6d63fe9418441ffba8c"]
];
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
for (const [name, url, checksum] of remoteFiles) {
  let bytes;
  try { const local = await readFile(new URL(name, root)); if (sha256(local) === checksum) bytes = local; } catch {}
  if (!bytes) {
    const response = await fetch(url, {signal:AbortSignal.timeout(120000)});
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    bytes = new Uint8Array(await response.arrayBuffer());
    if (sha256(bytes) !== checksum) throw new Error(`${name}: upstream checksum changed`);
    await writeFile(new URL(name, root), bytes);
  }
}
const files = [];
async function inventory(relative = "") {
  for (const item of await readdir(new URL(relative, root), {withFileTypes:true})) {
    const name = relative + item.name;
    if (item.isDirectory()) { await inventory(`${name}/`); continue; }
    if (["sources.json", "README.md", "build-lock.json"].includes(name)) continue;
    const bytes = await readFile(new URL(name, root));
    const remote = remoteFiles.find(([file]) => file === name);
    const source = remote?.[1] || (name.startsWith("assets/") ? `npm:@paddleocr/paddleocr-js@0.4.2/dist/${name}` : name.startsWith("ort-wasm-") ? `npm:onnxruntime-web@1.24.3/dist/${name}` : "See README.md and scripts/vendor-paddle.mjs");
    files.push({file:name, source, bytes:bytes.length, sha256:sha256(bytes)});
  }
}
await inventory();
await writeFile(new URL("sources.json", root), JSON.stringify({sdk:"@paddleocr/paddleocr-js@0.4.2", upstreamCommit:"e5046169b225bcdfbe25d45b4e809ff0f1a69c2c", runtime:"onnxruntime-web@1.24.3", models:"PP-OCRv5_mobile_det + PP-OCRv5_mobile_rec", files:files.sort((a,b)=>a.file.localeCompare(b.file))}, null, 2) + "\n");
console.log("Pinned PaddleOCR browser assets rebuilt. npm workspace:", workspace);
