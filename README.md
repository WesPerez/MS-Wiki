# MS Wiki

台服《新枫之谷》个人实战百科，以开拓者与日常高频问题为主。正文为简体中文，资料范围为 **TMS V283–V284，2026 年 12 月初**。

- **打开百科**：[wesperez.github.io/MS-Wiki](https://wesperez.github.io/MS-Wiki/)
- **查看源码**：[github.com/WesPerez/MS-Wiki](https://github.com/WesPerez/MS-Wiki)
- **框架**：[MkDocs](https://www.mkdocs.org/) + [Material for MkDocs](https://squidfunk.github.io/mkdocs-material/)

新增或更新内容先读 [维护约定](AGENTS.md)，可复制 [条目模板](templates/article.md) 后按需取舍；后续模型在本仓库工作时应沿用同一约定。

架构、源文件所有权、模块边界及更新流程见 [架构说明](ARCHITECTURE.md)。沿用 Material 文档框架，交互使用原生 ES 模块；内容组件示例见 [组件模板](templates/components.md)。统一生成入口：`python scripts/generate.py`。

## 内容分类

| 目录分类 | 内容 |
|---|---|
| 角色养成 | 开拓者内潜、3 级 Link |
| 装备强化 | 伤害边际收益、换装与粘贴截图 OCR、星火选择与留装 |
| 宠物系统 | 登记与共享、P 宠图鉴、续命与剪刀 |
| 练级刷图 | 260+ 怪物、经验与枫币计算、285+ 地图、五宠实测 |
| 商城消费 | 里程商品与结账规则 |
| 战斗生存 | 按难度的 BOSS 血量／奖励／结晶、死亡与复活 |
| 限时活动 | S4 挑战服与装备规划 |
| 资料维护 | 官方／社区／客户端检索入口与历史会话来源方向 |
| 待核实 | 来源空缺、跨版本差异与待实测项目 |

导航使用短名称，左侧分类和正文折叠区默认展开，也可手动收起。文章路径独立于菜单分类，调整导航不会改变已有页面 URL。

- **左侧菜单搜索**：只筛选目录标题，按分类名可显示整组菜单；回车打开首项，清空恢复目录。
- **顶部全站搜索**：对所有正文按文字、数字、符号做子串匹配，多词以空格分隔；点击结果跳到对应段落并高亮命中，自动打开所在折叠区或标签页。按 `/` 可聚焦搜索。

结构参考了[巴哈姆特新枫之谷精华区](https://forum.gamer.com.tw/listG.php?bsn=7650)的角色成长、伤害强化、怪物狩猎、交易与宠物分组。用户提到的大百科 PDF 尚未定位，未声称采用其目录；现行游戏事实仍以各页所列来源为准。

## 仓库结构

本项目是独立仓库；Windows 本地检出在 `E:\Project\Common\MS-Wiki`，其他开发机按实际 clone 路径使用：

| 路径 | 用途 |
|---|---|
| `docs/` | Markdown 正文、SVG 配图；分类由 `mkdocs.yml` 统一定义 |
| `content/visuals/` | 按类型和专题管理的图片、描述、身份与分字段来源；统一编译为前端数据 |
| `content/datasets/` | BOSS、怪物、经验、消耗品及别名的唯一资料源；发布到原有数据 URL |
| `frontend/` | 按业务拆分的原生 JS 模块，以及颜色、工具、实体、图片库、主题五层样式 |
| `templates/fragments/` | 构建时展开的跨页共用内容片段 |
| `ARCHITECTURE.md` | 架构边界、文件所有权、模板用法与审查结论 |
| `content/visual-usage.json` | 全部菜单页面的实体引用、同名排除和待补配图清单 |
| `mkdocs.yml` | 左侧目录、主题、搜索与 Markdown 设置 |
| `overrides/` | 基于 Material 主题定制的菜单和全站搜索模板 |
| `docs/assets/*search*` | 菜单过滤、全文匹配、高亮与搜索样式 |
| `.github/workflows/pages.yml` | GitHub 托管 CI 构建、校验与发布 |
| `requirements.txt` | 文档构建依赖 |
| `README.md` | 仓库说明 |
| `AGENTS.md`、`templates/article.md` | 后续模型的维护规则与新增条目模板 |
| `venv/`、`site/` | 本地依赖或生成目录，均不提交 |

## 发布与地址

`master` 推送后，GitHub Actions 执行一次 `mkdocs build --strict`，校验页面与 SVG，复用同一产物发布到 **GitHub Pages**。源码保留在仓库，网页由 GitHub 托管，不依赖此服务器持续运行。

Pages 地址没有临时预览的倒计时；只要仓库、账号与 Pages 设置保持有效、服务正常，就可持续访问。删除或改名仓库、关闭 Pages、账号限制、平台规则变化或服务故障都可能影响访问，不能承诺永久必定可用。

在其他开发机预览：

```sh
pip install -r requirements.txt
mkdocs serve
```

本服务器遵循上层 AGENTS.md：仅做轻量静态与 HTTP 检查，依赖安装和站点构建放在 GitHub-hosted CI。

## 计算工具与资料更新

配图维护流程见 [实体资料说明](content/visuals/README.md)：编辑分类源 → `python scripts/build-visual-catalog.py` → 运行相关正文生成器 → `python scripts/render-entity-catalog.py` → `python scripts/annotate-article-visuals.py` → `python scripts/audit-visual-coverage.py`。CI 用 `--check` 检查源与生成数据、引用、校验值及菜单覆盖；既有图片路径保留，新图按类型／版本目录存放。

- 计算核心为 `docs/assets/calculator-core.js`，界面用游戏能力值／装备提示的字段。`node --test tests/calculator-core.test.cjs` 验证公式边界与替换可逆性。
- OCR 使用本地托管 PaddleOCR 浏览器SDK及PP-OCRv5模型，浏览器内处理图片，不发送到识别服务；资源及校验记录在 `docs/assets/vendor/paddle/`。
- `docs/assets/screenshot-library.js` 使用IndexedDB保存原图、缩略图及元数据，支持去重、预览、重命名和删除。每浏览器配置独立，无账号或云同步；限制100张／200 MB，不自动淘汰旧图片。UI版本与OCR兼容版本分开管理，避免修改无关界面后阻断识图。
- 版本数据编辑于 `content/datasets/`，发布副本在 `docs/assets/data/`；统一生成命令会同步可搜索正文、图标详情和审查清单。数值缺口及海外范围须与[待核实清单](docs/reference/pending-verification.md)同步，不能因有数字就称为台服现行官方值。
- [检索指引](docs/reference/research-guide.md)记录官方公告、TMS Open API、版本化客户端与社区源码入口；每次更新仍核对区服和日期。
