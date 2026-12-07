import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("fulltext", Path(__file__).parents[1] / "scripts/build-fulltext-index.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class FulltextCoverage(unittest.TestCase):
    def test_all_article_content_and_inline_boundaries(self):
        parser = module.ArticleIndex("any-new-page/")
        parser.feed('''<nav>导航不要索引</nav><article><h1 id="name">任意新专题<a class="headerlink">¶</a></h1>
          <p>未登记的词汇：主<strong>卧</strong><a href="#">室</a>。</p>
          <h2 id="table">数据</h2><table><tr><td>攻击力</td><td>+37</td></tr></table>
          <details><summary>隐藏说明</summary><p>折叠正文也要搜索</p></details>
          <div class="tabbed-labels"><label>从未登记过的标签页标题</label></div>
          <pre><code>x &lt; 3 &amp;&amp; y &gt; 1</code></pre><img alt="装备截图说明">
          <script>不要索引代码</script><style>不要索引样式</style></article><footer>页脚</footer>''')
        docs = parser.result()
        self.assertEqual(len(docs), 2)
        self.assertIn("主卧室", docs[0]["text"])
        self.assertEqual(docs[1]["location"], "any-new-page/#table")
        for text in ["攻击力 +37", "隐藏说明", "折叠正文也要搜索", "从未登记过的标签页标题", "x < 3 && y > 1", "装备截图说明"]:
            self.assertIn(text, docs[1]["text"])
        self.assertNotIn("不要索引", str(docs))
        self.assertNotIn("页脚", str(docs))


if __name__ == "__main__":
    unittest.main()
