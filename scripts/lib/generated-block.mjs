// Replacements must fail loudly when an author removes or duplicates a marker.
export function replaceBlock(text, name, content) {
  const start = `<!-- ${name}-start -->`, end = `<!-- ${name}-end -->`;
  const from = text.indexOf(start), to = text.indexOf(end);
  if (from < 0 || to < from || text.indexOf(start, from + start.length) >= 0 || text.indexOf(end, to + end.length) >= 0) {
    throw new Error(`Missing, duplicated or reversed generated block: ${name}`);
  }
  return text.slice(0, from) + content + text.slice(to + end.length);
}
