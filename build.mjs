import fs from 'fs';
import path from 'path';

const distDir = path.resolve('dist');
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

const items = ['index.html', 'storybook.js', 'lib', '_headers'];
for (const item of items) {
  if (fs.existsSync(item)) {
    fs.cpSync(item, path.join(distDir, item), { recursive: true });
  }
}

const MAX_BYTES = 25 * 1024 * 1024;
function auditSize(dir) {
  for (const entry of fs.readdirSync(dir)) {
    const p = path.join(dir, entry);
    const st = fs.statSync(p);
    if (st.isDirectory()) auditSize(p);
    else if (st.statSync(p).size >= MAX_BYTES) {
      throw new Error(`Cloudflare 25 MiB limit exceeded: ${p}`);
    }
  }
}
auditSize(distDir);
console.log('dist/ build and 25 MiB audit OK');
