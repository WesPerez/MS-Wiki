# 项目架构与维护入口

本项目采用 **MkDocs + Material 文档站，加原生 ES 模块交互**。不引入 React，不另写路由、文章布局、目录或主题组件。资料、生成器和交互都有明确所有者；公共 URL 继续保持。

## 框架负责什么

MkDocs 把 Markdown 变成静态 HTML；Material 提供页面骨架、响应式导航、正文目录、即时切页、主题和内容组件。`overrides/main.html` 继承 `base.html` 并调用 `super()`，只加入统一快捷入口。`overrides/partials/nav.html` 继续使用 Material 的 `nav-item`，自定义部分是菜单过滤和全站正文搜索。

正文优先复用 Material 的提示框、默认展开折叠块、标签页和 `.md-button`。无需额外引入 Bootstrap、Tailwind 或另一套全局 CSS 重置。计算器的表单、侧面板和图标详情属于本站业务交互。

普通业务按钮也通过统一 `ui.button()` 使用 Material `.md-button`，只覆盖本站紧凑尺寸及暖色；图片库注入同一个 UI 工厂，不再复制元素／按钮函数。侧栏使用浏览器原生 `dialog.show()` 非模态能力，图片库使用 `dialog.showModal()` 模态能力；焦点隔离由浏览器实现。重命名与删除沿用原生 `prompt` / `confirm`。截图裁剪、游戏提示与业务状态才需要项目代码。

## 内容与数据流

```mermaid
flowchart TD
  A[docs 手写文章] --> H[MkDocs Material]
  B[content/datasets 版本化资料] --> C[资料编译与校验]
  D[content/visuals 图片身份和来源] --> C
  C --> E[docs/assets/data 发布数据]
  E --> F[正文生成器与实体引用]
  F --> H
  G[templates/fragments 共用内容片段] --> H
  I[frontend 交互和分层样式] --> J[内容哈希模块及兼容入口]
  J --> H
  H --> K[全文索引 浏览器验收 Pages]
```

| 要改什么 | 唯一编辑入口 | 自动生成或读取的位置 |
|---|---|---|
| 菜单与层级、常用工具入口 | `mkdocs.yml` 的 `nav` / `extra.quick_links` | Material 页面模板、构建产物检查 |
| 普通文章 | `docs/<分类>/<主题>.md` | 页面、正文目录、全文搜索 |
| BOSS、怪物、经验、消耗品、拼图、配装案例、显示别名 | `content/datasets/*.json` | 同名 `docs/assets/data/*.json`，公共路径不变 |
| 图片、身份、图像来源、实体说明 | `content/visuals/<类型>/*.json` | `docs/assets/data/visuals.json`、图标详情、文字图鉴 |
| 134 项消耗品的效果、持续时间、获取和冲突 | `content/datasets/consumables.json` | 表格和实体详情同时生成；视觉源仅保留图片及 `sourceRef` |
| 逐页图像范围与缺口 | `content/visual-usage.json` | 配图审查页与机器清单 |
| 逐页资料审查结论 | `content/page-reviews.json` | 资料核查记录及 `audit-coverage.json` |
| 同一段跨页说明 | `templates/fragments/*.md` | PyMdown Snippets 在构建时展开，进入全文索引 |
| 页面壳与 HTML 局部 | `overrides/` 的 Jinja 模板 | 框架继承，保留上游功能 |
| 业务交互 | `frontend/*.js` | `docs/assets/frontend/<内容哈希>/*.js` |
| 样式、配色 | `frontend/styles/` | `docs/assets/calculators.css` |

`combat/items.md`、`combat/bosses.md`、`grinding/monsters-260-plus.md`、`reference/entities.md`、两张审查页由生成器整体拥有，不直接编辑生成结果。`combat/consumables.md` 的 `consumables` 区块、`grinding/exp-meso.md` 的 `exp-reference` / `meso-reference` 区块由生成器拥有，其余正文可写。`character/puzzles.md` 的五个 `puzzle-*` 表格区块由 `content/datasets/puzzles.json` 生成，规则正文手写。区块标记缺失、重复或倒置会报错。

名称、图片和规则的证据仍按字段分别记录。多来源不等于多份可编辑事实；同一事实先确定所有者，其余页面引用。`sourceRef` 编译时检查 ID 和名称一致，不按近似名称猜测。

## 模板怎么用

- **普通专题**：复制 `templates/article.md`，填写结论、步骤、条件、数值与来源。注册一次主菜单，相关页用链接关联。
- **模块片段**：正文单独一行写 `--8<-- "entity-details.md"`。片段位于 `templates/fragments/`，统一修改后所有引用页更新；缺少文件会使构建失败。不要在片段里执行 JavaScript。
- **数据型页面**：更新专题 JSON；运行统一生成命令，表格、图标详情与可搜索文字同步更新。生成器只组织数据，不另维护同一套数值。
- **交互模块**：正文放 `<div data-ms-tool="damage"></div>` 等挂载点；无需复制计算器 HTML。图标用 `<span data-ms-item="准确名称"></span>`，其他类型同理。
- **主题内容组件**：参考 `templates/components.md`，复用现有提示、折叠、标签和按钮；不逐页写 CSS。

## 前端模块边界

| 模块 | 职责 |
|---|---|
| `app.js` | 唯一挂载入口，订阅 Material `document$`，清理离开页面的资源 |
| `runtime.js` / `data.js` | 资源基址、版本、数据缓存、15 秒超时及失败后重试 |
| `ui.js` / `panels.js` | 元素、表单、按钮、表格、默认展开详情、非模态侧面板 |
| `entities.js` | 共用图标、预览与固定详情，分字段来源 |
| `image-import.js` / `damage.js` | 导入草稿、裁剪、填写和换装界面 |
| `farm.js` / `monsters.js` | 收益计算及怪物选择 |
| `bosses.js` / `items.js` | BOSS 和道具查询 |
| `lifecycle.js` | Object URL、图片库等资源释放 |
| `docs/assets/calculator-core.js` | 纯公式与文本解析，独立测试和 CommonJS 兼容 |
| `docs/assets/screenshot-ocr.js` / `screenshot-library.js` | OCR SDK 适配与 IndexedDB 存储，保留现有兼容契约 |

依赖方向为入口 → 业务 → UI／数据／生命周期；业务模块不能互相操作对方 DOM。新增异步挂载在请求完成后检查 `root.isConnected`；离页释放 Blob URL 和本页资源。图片库原生 `<dialog>` 是模态，侧边编辑面板是非模态，图标预览与固定详情另有明确语义；不要给非模态侧栏添加全页焦点锁。

浏览器使用原生 ES 模块，不需要 npm 应用构建。`build-frontend.py` 校验模块依赖，按模块和资料内容生成哈希目录，自动刷新入口 JS/CSS 的查询版本，避免新入口读取缓存旧模块。只清理前一清单拥有的文件。OCR 兼容版本独立，不因改样式升级。

样式顺序为 `tokens → tools → entities → library → theme`；通用颜色在 `tokens.css`，Material 全站排版调整在 `theme.css`，不得混入某个业务模块。不同用途的组件可有差别，但同类按钮、表单和图标共用规则。

## 分类与 URL

39 个菜单页面均有唯一主入口。`mkdocs.yml` 是菜单层级的唯一来源，构建检查从中生成页面清单，拒绝遗漏文章、重复入口及不存在的快捷入口。历史路径与菜单分类可以不同，例如 `pets/grinding-videos.md` 属于练级刷图、`cash-shop/death-and-wheel.md` 属于战斗生存；不为目录整齐而破坏旧链接。

## 开发与发布

```sh
python scripts/generate.py
python scripts/check-project-structure.py
python scripts/check-generated-content.py
node --test tests/calculator-core.test.cjs tests/screenshot-ocr.test.cjs tests/generated-block.test.cjs
```

生成步骤只维护在 `scripts/content-pipeline.json`；生成与漂移检查共用同一清单。`requirements.txt` 固定已通过发布的渲染基线，升级由 CI 验证。完整依赖安装与 `mkdocs build --strict` 仅在 GitHub-hosted CI 执行；复用同一产物发布。

CI 检查导航、源／生成一致性、实体身份及哈希、公式与 OCR、全文搜索、模板展开、截图存取、全部图标和全部菜单页面。额外覆盖即时导航反复进出、异步离页、清理与重新挂载。发布以完整 commit SHA 和产物哈希核对。

## 审查结论与边界

本次解决：交互大文件耦合、工具与主题样式混放、消费品双份事实、静默丢失生成区块、审查结论硬编码在程序、CI 手写重复页面清单、依赖基线漂移、运行时模块缓存及离页处理不一致。

继续维护的边界：部分计算器内部表达仍紧凑，可随功能修改逐段改进；OCR 和图片库保留独立兼容入口；游戏资料仍有已登记证据缺口。架构校验通过不等于每条游戏事实已取得现行实机证据。只有未来出现跨页复杂状态、独立账号应用等需求时，才重新评估局部 React，不重写百科。

参考官方：[Material 模板继承](https://squidfunk.github.io/mkdocs-material/customization/#overriding-blocks)、[即时导航 JS 生命周期](https://squidfunk.github.io/mkdocs-material/customization/#additional-javascript)、[内容按钮](https://squidfunk.github.io/mkdocs-material/reference/buttons/)、[PyMdown Snippets](https://facelessuser.github.io/pymdown-extensions/extensions/snippets/)、[React 局部接入定位](https://react.dev/learn/add-react-to-an-existing-project#using-react-for-a-part-of-your-existing-page)。
