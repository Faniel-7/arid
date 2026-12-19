// Builds the existing public/admin HTML pages and stages a minimal Cloudflare
// Workers Static Assets directory. The local demo build remains unchanged.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const build = spawnSync(process.execPath, ['tools/build-demo.mjs'], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);

const output = 'dist';
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const file of ['demo.html', 'admin.html', 'maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
  if (!fs.existsSync(file)) throw new Error(`Expected build output is missing: ${file}`);
  fs.copyFileSync(file, path.join(output, file));
}
fs.copyFileSync('demo.html', path.join(output, 'index.html'));
// Static Assets with auto-trailing-slash resolve /admin/ and /demo/ through
// their index files. Keep the dashboard separate from the public bundle.
fs.mkdirSync(path.join(output, 'admin'), { recursive: true });
fs.copyFileSync('admin.html', path.join(output, 'admin', 'index.html'));
fs.mkdirSync(path.join(output, 'demo'), { recursive: true });
fs.copyFileSync('demo.html', path.join(output, 'demo', 'index.html'));
if (fs.existsSync(path.join('dist-demo', 'auth-assets'))) {
  fs.cpSync(path.join('dist-demo', 'auth-assets'), path.join(output, 'dist-demo', 'auth-assets'), { recursive: true });
}
if (fs.existsSync('brand')) {
  fs.cpSync('brand', path.join(output, 'brand'), { recursive: true });
}
fs.writeFileSync(path.join(output, '_headers'), `/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=(self)\n\n/maplibre-gl-*.mjs\n  Cache-Control: public, max-age=31536000, immutable\n\n/admin.html\n  X-Robots-Tag: noindex, nofollow\n`);
fs.writeFileSync(path.join(output, '.assetsignore'), '_headers\n.assetsignore\n');
console.log(`Cloudflare assets staged in ${output}/`);
console.log('Routes: / and /demo/ (public guide), /admin/ (admin dashboard), /api/* (Worker API)');
