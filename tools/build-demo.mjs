// Builds separate public and admin applications plus MapLibre's matching
// worker assets. Each HTML page gets its own React entry bundle so clean URL
// aliases such as /admin cannot accidentally mount the public map screen.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

async function buildApplication(entryPoint, outdir) {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    minifyWhitespace: true,
    minifyIdentifiers: false,
    minifySyntax: false,
    write: false,
    outdir,
    format: 'iife',
    loader: { '.css': 'css', '.webp': 'file', '.png': 'file', '.webm': 'file' },
    assetNames: 'dist-demo/auth-assets/[name]',
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'error',
  });

  const jsFile = result.outputFiles.find((file) => file.path.endsWith('.js'));
  const cssFile = result.outputFiles.find((file) => file.path.endsWith('.css'));
  if (!jsFile || !cssFile) throw new Error(`Could not build application entry: ${entryPoint}`);

  return {
    js: jsFile.text.replace(/<\/script/gi, '<\\/script'),
    css: cssFile.text.replace(/<\/style/gi, '<\\/style'),
    assets: result.outputFiles.filter((file) => !file.path.endsWith('.js') && !file.path.endsWith('.css')),
  };
}

const [publicApp, adminApp] = await Promise.all([
  buildApplication('demo/entry.tsx', 'dist-demo-public'),
  buildApplication('admin/entry.tsx', 'dist-demo-admin'),
]);

// MapLibre's worker imports this matching shared runtime, so serve both files
// alongside the public map. The admin application doesn't initialize a map.
for (const file of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
  fs.copyFileSync(`node_modules/maplibre-gl/dist/${file}`, file);
}

// The desktop auth layout uses the supplied campus-photo crop in both themes.
for (const asset of publicApp.assets) {
  const target = path.join('dist-demo', 'auth-assets', path.basename(asset.path));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, asset.contents);
}

// Keep both prepared desktop campus-photo themes beside the app even when
// a particular theme is selected through CSS and is not imported by esbuild.
for (const filename of ['campus-auth-dark.webp', 'campus-auth-light.webp']) {
  const source = path.join('src', 'screens', 'auth', 'assets', filename);
  if (fs.existsSync(source)) {
    const target = path.join('dist-demo', 'auth-assets', filename);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
}

const html = (title, background, app) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#00000E"><link rel="icon" href="data:,"><meta name="description" content="${title}"><title>${title}</title><style>html,body,#root{margin:0;min-height:100%;background:${background}}${app.css}</style></head><body><div id="root"></div><script>${app.js}</script></body></html>`;

fs.writeFileSync('demo.html', html('ARID — Endayesus Campus Guide', '#F7F8F2', publicApp));
fs.writeFileSync('admin.html', html('ARID Admin — Campus Data Console', '#EEF2DF', adminApp));
console.log('demo.html', Math.round(fs.statSync('demo.html').size / 1024), 'KB (public auth + campus map)');
console.log('admin.html', Math.round(fs.statSync('admin.html').size / 1024), 'KB (AdminApp)');
