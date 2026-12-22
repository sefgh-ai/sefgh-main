// R-262: react-markdown 9 and later no longer pass `inline` to the `code`
// component, so MarkdownRenderer drew every `inline code` span as a code
// block: a <div> inside a <p>, which is invalid HTML and a hydration error.
// A block (fenced or indented) names a language, spans several source lines,
// or ends with a newline, which Markdown adds to every block's text; an
// inline span does none of these.
export function isInlineCode({ inline, node, className } = {}) {
  if (typeof inline === "boolean") return inline;
  if (/\blanguage-/.test(className || "")) return false;
  const start = node?.position?.start?.line;
  const end = node?.position?.end?.line;
  if (start == null || end == null || start !== end) return false;
  return !textOf(node).endsWith("\n");
}

/** The source text of a Markdown node, whatever a highlighter wrapped it in. */
export function textOf(node) {
  if (!node) return "";
  if (typeof node.value === "string") return node.value;
  return Array.isArray(node.children) ? node.children.map(textOf).join("") : "";
}
