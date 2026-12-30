// Renders home/tools/covers.html to home/covers/*.webp (640x800). Needs Playwright and ImageMagick.
// Usage: node home/tools/covers.cjs [name ...]
const { chromium } = require('playwright');
const { execFile } = require('child_process');
const fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const { promisify } = require('util');

const run = promisify(execFile);
const root = path.resolve(__dirname, '../..');
const only = process.argv.slice(2);

(async () => {
  // Served over HTTP because CSS masks are blocked on file: pages.
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const type = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' }[path.extname(file)] || 'application/octet-stream';
    fs.readFile(file, (err, data) => err ? res.writeHead(404).end() : res.writeHead(200, { 'content-type': type }).end(data));
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'covers-'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1340, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${server.address().port}/home/tools/covers.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const jobs = [];
  for (const cover of await page.$$('.c')) {
    const id = await cover.getAttribute('id');
    if (only.length && !only.includes(id)) continue;
    const png = path.join(tmp, `${id}.png`);
    await cover.screenshot({ path: png });
    jobs.push(run('convert', [png, '-resize', '640x800!', '-quality', '82', path.join(root, 'home/covers', `${id}.webp`)]));
  }
  await Promise.all(jobs);
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true });
})();
