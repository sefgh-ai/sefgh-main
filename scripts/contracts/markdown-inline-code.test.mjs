// R-262: inline `code` must stay inline. react-markdown 9+ dropped the
// `inline` prop, so MarkdownRenderer drew every inline span as a code block
// (a <div> inside a <p>, a hydration error in Chat and on shared chats).
// This runs the real react-markdown to pin the source-position rule.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { isInlineCode, textOf } from '../../src/lib/markdown/inline-code.js';

function kinds(markdown) {
  const seen = [];
  renderToStaticMarkup(createElement(ReactMarkdown, {
    remarkPlugins: [remarkGfm],
    components: { code: (props) => { seen.push(isInlineCode(props) ? 'inline' : 'block'); return null; } },
  }, markdown));
  return seen;
}

test('inline spans are inline; fenced and indented blocks are blocks', () => {
  assert.deepEqual(kinds('Use `SKIP LOCKED` here.'), ['inline']);
  assert.deepEqual(kinds('```\none line\n```'), ['block']);
  assert.deepEqual(kinds('```go\nfunc main() {}\n```'), ['block']);
  assert.deepEqual(kinds('Text\n\n    indented code\n'), ['block']);
  assert.deepEqual(kinds('A `b` and `c`.\n\n```sh\nrun\n```'), ['inline', 'inline', 'block']);
});

test('R-302: Copy and Open in Canvas get the code, not the highlighter\'s elements', () => {
  const code = 'const a = 1;\nreturn <Board id="x" />;\n';
  let source, children;
  renderToStaticMarkup(createElement(ReactMarkdown, {
    rehypePlugins: [rehypeHighlight],
    components: { code: (props) => { source = textOf(props.node); children = props.children; return null; } },
  }, '```jsx\n' + code + '```'));
  assert.match(String(children), /\[object Object\]/, 'highlighted children cannot be stringified');
  assert.equal(source, code);
  const src = readFileSync(new URL('../../src/components/MarkdownRenderer.jsx', import.meta.url), 'utf8');
  assert.match(src, /source=\{textOf\(node\)\}/);
});

test('an explicit inline prop still wins, and MarkdownRenderer uses the rule', () => {
  assert.equal(isInlineCode({ inline: true, className: 'language-go' }), true);
  assert.equal(isInlineCode({}), false);
  const src = readFileSync(new URL('../../src/components/MarkdownRenderer.jsx', import.meta.url), 'utf8');
  assert.match(src, /inline=\{isInlineCode\(\{ inline, node, className \}\)\}/);
});
