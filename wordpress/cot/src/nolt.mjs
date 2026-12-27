// Minify a script and take every "<" out of it, so WordPress's text filters cannot touch it. usage: node nolt.mjs in.js out.js
import fs from 'fs'; import * as esbuild from 'esbuild'; import * as acorn from 'acorn'; import * as walk from 'acorn-walk'; import MagicString from 'magic-string';
const [, , inp, out] = process.argv;
let src = (await esbuild.transform(fs.readFileSync(inp, 'utf8'), { minify: true, target: 'es2018', charset: 'utf8' })).code.trim();
for (let pass = 0; pass < 20 && src.includes('<'); pass++) {
  const ast = acorn.parse(src, { ecmaVersion: 2022 }), ms = new MagicString(src); let done = false;
  walk.full(ast, n => {
    if (done && n.type === 'BinaryExpression') return;
    if (n.type === 'BinaryExpression' && (n.operator === '<' || n.operator === '<=')) { ms.overwrite(n.start, n.end, `((${src.slice(n.right.start, n.right.end)})${n.operator === '<' ? '>' : '>='}(${src.slice(n.left.start, n.left.end)}))`); done = true }
    if (n.type === 'BinaryExpression' && n.operator === '<<') throw new Error('shift left at ' + src.slice(n.start, n.end));
  });
  if (!done) walk.full(ast, n => {
    if (n.type === 'Literal' && typeof n.value === 'string' && n.raw.includes('<')) ms.overwrite(n.start, n.end, n.raw.replace(/</g, '\\x3c'));
    if (n.type === 'Literal' && n.regex && n.raw.includes('<')) ms.overwrite(n.start, n.end, n.raw.replace(/</g, '\\x3c'));
    if (n.type === 'TemplateElement' && src.slice(n.start, n.end).includes('<')) ms.overwrite(n.start, n.end, src.slice(n.start, n.end).replace(/</g, '\\x3c'));
  });
  src = ms.toString();
}
if (src.includes('<')) throw new Error('still a < in the script: ' + src.slice(src.indexOf('<') - 40, src.indexOf('<') + 40));
if (src.includes(']]>')) throw new Error(']]> in the script');
acorn.parse(src, { ecmaVersion: 2022 });
fs.writeFileSync(out, src); console.log('script', src.length, 'bytes');
