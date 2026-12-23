// فحص ثابت بلا اعتماديات لصفحات موقع عبو: روابط داخلية موجودة،
// ووسوم أساسية في كل صفحة، ولا زر داخل رابط.
// التشغيل: node tests/site-check.mjs
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = ['index.html', 'register.html', 'delete-account.html', 'privacy.html', 'terms.html', '404.html'];
let failures = 0;

for (const page of pages) {
  const path = join(root, page);
  if (!existsSync(path)) {
    console.error(`missing page: ${page}`);
    failures++;
    continue;
  }
  const html = readFileSync(path, 'utf8');
  for (const needle of ['lang="ar"', 'dir="rtl"', '<title>', 'name="viewport"']) {
    if (!html.includes(needle)) {
      console.error(`${page}: missing ${needle}`);
      failures++;
    }
  }
  if (/<a\b[^>]*>\s*<button\b/i.test(html)) {
    console.error(`${page}: button nested inside link`);
    failures++;
  }
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(https?:|mailto:|tel:|data:|#)/.test(ref)) continue;
    const clean = ref.split(/[?#]/)[0].replace(/^\//, '');
    if (!clean) continue;
    if (!existsSync(join(root, clean))) {
      console.error(`${page}: broken internal reference ${ref}`);
      failures++;
    }
  }
}

if (failures) {
  console.error(`site-check: ${failures} failure(s)`);
  process.exit(1);
}
console.log('site-check: ok');
