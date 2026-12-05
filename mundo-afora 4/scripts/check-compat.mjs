// Fails the build if the phone/TV bundles contain syntax that older phones can't run.
// Modern chunks: must not use ES2020+ syntax (optional chaining, ??) — iOS 12/13 would show a blank page.
// Legacy chunks: must parse as ES2015 (iOS 10+, Android 5+ WebView).
import fs from 'node:fs';
import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
const dir = new URL('../dist/assets/', import.meta.url);
let bad = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js'))) {
  const src = fs.readFileSync(new URL(f, dir), 'utf8');
  const legacy = f.includes('legacy');
  try {
    const ast = acorn.parse(src, { ecmaVersion: legacy ? 2015 : 2020, sourceType: legacy ? 'script' : 'module' });
    const found = new Set();
    walk.full(ast, (n) => {
      if (n.type === 'ChainExpression') found.add('optional chaining');
      if (n.type === 'LogicalExpression' && n.operator === '??') found.add('nullish ??');
      if (n.type === 'Literal' && n.bigint) found.add('BigInt');
    });
    if (/\(\?<[=!]/.test(src)) found.add('regex lookbehind');
    if (found.size) { bad++; console.log('✗', f, [...found].join(', ')); } else console.log('✓', f);
  } catch (e) { bad++; console.log('✗', f, e.message); }
}
process.exit(bad ? 1 : 0);
