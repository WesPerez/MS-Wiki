# 图片与实体资料

这里是名称、图片、说明和来源的编辑入口；按 `items / skills / npcs / bosses / monsters / jobs / systems` 分类，分类内再按专题拆文件。每个实体只保留一份记录，页面以 `data-ms-item="名称"` 等类型引用。不同版本、不同用途的同名物品保留各自身份，不能借相似图补位。

- `metadata.json`：整体日期与来源边界。
- `*.json`：沿用既有实体字段；图片必须含本地相对路径、原始地址、来源页面、区服版本、尺寸和 SHA256。描述来源与图片来源不同时分字段记录；旧图不证明现行属性。
- 新图片按 `docs/assets/entities/<类型>/<区服版本>/` 保存。既有图片路径保持，避免无意义搬迁和旧链接失效。
- 简称与歧义限定放 `docs/assets/data/visual-aliases.json`，只在已确认的页面生效；不做全站模糊猜测。
- `python scripts/build-visual-catalog.py` 合并生成浏览器兼容的 `docs/assets/data/visuals.json`；`--check` 会阻止重复身份、失效图片、校验值不符和生成文件漂移。
- 执行相关内容生成器后，运行 `python scripts/annotate-article-visuals.py` 添加就近图标。标题、链接、代码和原有行内图不会被覆盖。配图审查表逐页记录用途、缺口与来源范围，数量不代表内容已经全面核实。

原始复合图继续保留在各专题来源清单；裁图必须另记来源图和裁切范围。实体描述用于详情与搜索镜像，页面正文保留实际操作、条件与版本限制。
