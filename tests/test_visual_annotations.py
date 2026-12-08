import importlib.util
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).parents[1]
spec = importlib.util.spec_from_file_location("annotate", ROOT / "scripts/annotate-article-visuals.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ExactVisualIdentity(unittest.TestCase):
    def test_page_scoped_aliases_exclusions_and_repeat_runs(self):
        with tempfile.TemporaryDirectory() as folder:
            docs = Path(folder)
            page = docs / "page.md"
            original = '# 真・希拉\n\n真・希拉、希拉。永恒米特拉的愤怒选择箱。可爱小精灵。\n[希拉](https://example.test/希拉) `希拉`\n'
            page.write_text(original, encoding="utf-8")
            usage = {"page.md": {"entities": [{"kind": "boss", "key": "希拉"}, {"kind": "item", "key": "米特拉的愤怒选择箱"}], "exclude": ["永恒米特拉的愤怒选择箱", "可爱小精灵"]}}
            aliases = {"aliases": [{"pages": ["page.md"], "text": "真・希拉", "kind": "boss", "key": "真希拉"}]}
            previous = module.DOCS
            try:
                module.DOCS = docs
                self.assertEqual(module.annotate(page, {}, aliases, usage), 2)
                text = page.read_text(encoding="utf-8")
                self.assertIn('<span data-ms-boss="真希拉"></span>真・希拉', text)
                self.assertNotIn('data-ms-item=', text)
                self.assertIn('[希拉](https://example.test/希拉) `希拉`', text)
                self.assertTrue(text.startswith('# 真・希拉\n'))
                self.assertEqual(module.annotate(page, {}, aliases, usage), 0)
            finally:
                module.DOCS = previous


if __name__ == "__main__":
    unittest.main()
