# PaddleOCR 浏览器组件

截图在浏览器本机识别，不上传到第三方识图服务。页面首次使用时才加载组件；模型和运行时均由本站提供。

本目录使用官方公开 API `PaddleOCR.create({worker:true, ...})`，保留官方 Worker，没有复制或调用私有消息协议。SDK 的主线程入口按浏览器 ESM 打包，Worker 保持 npm 原文件。推理使用单线程 WASM，避免依赖跨源隔离响应头。

| 组件 | 固定版本 / 来源 | 许可 |
| --- | --- | --- |
| `@paddleocr/paddleocr-js` | 0.4.2，PaddleOCR commit `e5046169b225bcdfbe25d45b4e809ff0f1a69c2c` | Apache-2.0 |
| PP-OCRv5 mobile det / rec | PaddlePaddle 官方 ONNX 推理模型；归档校验值见 `sources.json` | Apache-2.0 |
| ONNX Runtime Web | 1.24.3，与官方预构建 Worker 对齐 | MIT，内嵌组件声明保留在文件中 |
| OpenCV.js | `@techstark/opencv-js` 4.10.0-release.1 | Apache-2.0 |
| js-yaml | 4.1.1 | MIT |
| clipper-lib | 6.4.2（内部标记 6.4.2.2） | Boost-1.0；JSBN 声明另附 |
| esbuild（仅构建） | 0.27.0 | MIT |

逐文件字节数、SHA-256、模型下载地址见 `sources.json`。npm 包和构建工具完整锁定在 `build-lock.json`。许可正文为 `LICENSE-*.txt`；SDK 的内嵌注释也保留。`fs` / `path` 仅是 OpenCV 非浏览器分支的不可达调用，没有引入浏览器垫片。

在仓库根目录运行 `node scripts/vendor-paddle.mjs`，脚本在系统临时目录安装固定依赖并重建；不会把 `node_modules` 写入仓库。可用 `--workspace PATH` 复用已安装且版本匹配的临时目录。模型必须匹配脚本固定的 SHA-256，变化时中止。请在构建与浏览器验收后提交资产更新。

调用示例（`base` 为本目录 URL）：

```js
const {PaddleOCR} = await import(new URL("paddleocr.js", base));
const ocr = await PaddleOCR.create({
  textDetectionModelName: "PP-OCRv5_mobile_det",
  textRecognitionModelName: "PP-OCRv5_mobile_rec",
  textDetectionModelAsset: {url:new URL("PP-OCRv5_mobile_det.tar", base).href},
  textRecognitionModelAsset: {url:new URL("PP-OCRv5_mobile_rec.tar", base).href},
  worker:true,
  ortOptions:{backend:"wasm", wasmPaths:base.href, numThreads:1}
});
const [result] = await ocr.predict(blob);
// 重用实例；不用时 await ocr.dispose()。
```

官方资料：[浏览器部署](https://paddlepaddle.github.io/PaddleOCR/latest/en/version3.x/inference_deployment/cross_platform/browser.html)、[SDK 源码](https://github.com/PaddlePaddle/PaddleOCR/tree/e5046169b225bcdfbe25d45b4e809ff0f1a69c2c/paddleocr-js)、[npm 0.4.2](https://www.npmjs.com/package/@paddleocr/paddleocr-js/v/0.4.2)。
