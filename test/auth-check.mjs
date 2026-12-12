import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.mkdirSync(path.join(root, 'test', 'out'), { recursive: true });
const checks = [];
let failed = 0;
const check = (name, pass, detail = '') => {
  checks.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!pass) failed += 1;
};

const contentType = (file) => file.endsWith('.webp') ? 'image/webp'
  : file.endsWith('.css') ? 'text/css'
    : file.endsWith('.js') || file.endsWith('.mjs') ? 'text/javascript'
      : file.endsWith('.html') ? 'text/html; charset=utf-8'
        : 'application/octet-stream';

const server = http.createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://127.0.0.1').pathname);
  const candidate = path.resolve(root, `.${pathname === '/' ? '/demo.html' : pathname}`);
  if (!candidate.startsWith(root + path.sep) && candidate !== path.join(root, 'demo.html')) {
    response.writeHead(403).end('Forbidden');
    return;
  }
  fs.readFile(candidate, (error, data) => {
    if (error) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, { 'content-type': contentType(candidate), 'cache-control': 'no-store' });
    response.end(data);
  });
});

const candidates = [
  process.env.CHROME_PATH,
  '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = candidates.find((candidate) => fs.existsSync(candidate));
let browser;

try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  browser = await chromium.launch({
    ...(executablePath ? { executablePath } : { channel: 'chrome' }),
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  const base = `http://127.0.0.1:${server.address().port}`;
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const desktop = await desktopContext.newPage();
  const pageErrors = [];
  const assetResponses = [];
  desktop.on('pageerror', (error) => pageErrors.push(String(error)));
  desktop.on('response', (response) => {
    if (response.url().includes('/dist-demo/auth-assets/')) assetResponses.push({ url: response.url(), status: response.status() });
  });
  await desktop.route('https://services.arcgisonline.com/**', (route) => route.abort());
  await desktop.route('https://s3.amazonaws.com/**', (route) => route.abort());
  await desktop.goto(base, { waitUntil: 'domcontentloaded' });
  await desktop.locator('.arid-auth-root').waitFor();
  // The component keeps both responsive layouts in the DOM; scope selectors
  // to the active desktop layout so hidden mobile controls are not matched.
  const desktopAuth = desktop.locator('.arid-auth-desktop');

  check('Desktop viewport renders the split authentication layout', await desktop.locator('.arid-auth-desktop').isVisible() && !(await desktop.locator('.arid-auth-mobile').isVisible()));
  check('Desktop login starts with the Welcome back form', (await desktopAuth.locator('.arid-auth-heading h1').innerText()) === 'Welcome back');
  const desktopBackground = await desktopAuth.locator('.arid-auth-visual').evaluate((element) => getComputedStyle(element).backgroundImage);
  check('Desktop uses the supplied dark campus photo asset', desktopBackground.includes('campus-auth-dark.webp') && assetResponses.some((item) => item.url.endsWith('/campus-auth-dark.webp') && item.status === 200), desktopBackground);

  await desktopAuth.getByRole('button', { name: 'Create account' }).click();
  check('Desktop can switch from login to signup', (await desktopAuth.locator('.arid-auth-heading h1').innerText()) === 'Create your account');
  await desktopAuth.getByRole('button', { name: 'Staff' }).click();
  check('Signup role selector updates the active role', await desktopAuth.getByRole('button', { name: 'Staff' }).evaluate((element) => element.classList.contains('is-active')));
  await desktopAuth.locator('input[autocomplete="name"]').fill('Campus Test User');
  await desktopAuth.locator('input[type="email"]').fill('test@mekelle.edu.et');
  await desktopAuth.locator('input[autocomplete="new-password"]').fill('StrongPass!2026');
  await desktopAuth.locator('input[type="checkbox"]').check();
  await desktopAuth.getByRole('button', { name: 'Create account', exact: true }).click();
  check('Signup validates and reports that a real account handler is not configured', (await desktopAuth.locator('.arid-auth-error').innerText()).includes('Account creation is not connected yet'));

  await desktopAuth.getByRole('button', { name: 'Sign in', exact: true }).click();
  await desktopAuth.locator('input[type="email"]').fill('test@mekelle.edu.et');
  await desktopAuth.locator('input[autocomplete="current-password"]').fill('ExamplePass!');
  const passwordInput = desktopAuth.locator('input[autocomplete="current-password"]');
  await desktopAuth.getByRole('button', { name: 'Show password' }).click();
  check('Password visibility control reveals the password', await passwordInput.getAttribute('type') === 'text');
  await desktopAuth.getByRole('button', { name: 'Hide password' }).click();
  check('Password visibility control can hide the password again', await passwordInput.getAttribute('type') === 'password');
  await desktopAuth.getByRole('button', { name: 'Forgot password?' }).click();
  check('Forgot-password action reports missing recovery integration honestly', (await desktopAuth.locator('.arid-auth-error').innerText()).includes('Password recovery is not connected yet'));
  await desktop.screenshot({ path: path.join(root, 'test/out/auth-desktop.png'), fullPage: true });

  await desktopAuth.getByRole('button', { name: 'Skip for now' }).click();
  check('Skip for now opens the existing public campus map', await desktop.locator('.arid-app-shell').count() === 1);

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' });
  const mobile = await mobileContext.newPage();
  mobile.on('pageerror', (error) => pageErrors.push(String(error)));
  await mobile.route('https://services.arcgisonline.com/**', (route) => route.abort());
  await mobile.route('https://s3.amazonaws.com/**', (route) => route.abort());
  await mobile.goto(base, { waitUntil: 'domcontentloaded' });
  await mobile.locator('.arid-auth-root').waitFor();
  // Likewise, query only the mobile layout rather than its hidden desktop twin.
  const mobileAuth = mobile.locator('.arid-auth-mobile');
  check('Mobile viewport renders the compact authentication sheet', await mobile.locator('.arid-auth-mobile').isVisible() && !(await mobile.locator('.arid-auth-desktop').isVisible()));
  check('Mobile respects the light theme preference', (await mobile.locator('.arid-auth-root').getAttribute('class')).includes('theme-light'));
  check('Mobile login includes the visitor skip action', await mobileAuth.getByRole('button', { name: 'Skip for now' }).isVisible());
  await mobileAuth.getByRole('button', { name: 'Create account' }).click();
  check('Mobile signup uses the short map header and shows Sign in in its top bar', (await mobile.locator('.arid-auth-root').getAttribute('class')).includes('mode-signup') && await mobileAuth.locator('.arid-auth-mobile-top-action').isVisible());
  await mobile.screenshot({ path: path.join(root, 'test/out/auth-mobile-signup.png'), fullPage: true });
  await mobileAuth.locator('.arid-auth-mobile-top-action').click();
  check('Mobile can return from signup to login', (await mobileAuth.locator('.arid-auth-heading h1').innerText()) === 'Welcome back');
  check('Authentication screens load without JavaScript errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

  await mobileContext.close();
  await desktopContext.close();
} catch (error) {
  check('Authentication browser test completes without an exception', false, error instanceof Error ? error.stack ?? error.message : String(error));
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}

console.log(checks.join('\n'));
console.log(failed ? `\n${failed} FAILED` : `\nALL ${checks.length} AUTH CHECKS PASSED`);
process.exit(failed ? 1 : 0);
