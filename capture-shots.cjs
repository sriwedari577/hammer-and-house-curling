// capture-shots.cjs — renders the four staged scenes (?shot=1..4) in
// headless Chrome at 1280x720 and saves them as JPEGs under screenshots/,
// quality-stepped down until each is <= 240 KiB. The images are real
// renders of the game; only format conversion touches them.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawn } = require('node:child_process');
const run = (cmd, args) => new Promise((resolve, reject) => {
  const child = spawn(cmd, args, { stdio: 'pipe' });
  const kill = setTimeout(() => child.kill('SIGKILL'), 30000);
  child.on('error', reject);
  child.on('close', (code) => { clearTimeout(kill); code === 0 ? resolve() : reject(new Error(cmd + ' exit ' + code)); });
});

const ROOT = __dirname;
const GAME = path.join(ROOT, 'game');
const SHOTS = JSON.parse(fs.readFileSync(path.join(ROOT, 'shots.json'), 'utf8'));
const CHROME = process.env.CHROME ||
  path.join(process.env.HOME,
    '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const file = path.join(GAME, rel);
  if (!file.startsWith(GAME) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  fs.mkdirSync(path.join(ROOT, 'screenshots'), { recursive: true });
  try {
    for (const shot of SHOTS) {
      const png = path.join(ROOT, 'screenshots', shot.name.replace(/\.jpg$/, '.png'));
      await run(CHROME, [
        '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
        '--no-first-run', `--user-data-dir=/tmp/curling-shots-${process.pid}`,
        '--window-size=1280,720',
        `--screenshot=${png}`, `http://127.0.0.1:${port}/${shot.query}`,
      ]);
      // PNG -> JPEG via PIL, stepping quality down to fit 240 KiB.
      const jpg = path.join(ROOT, 'screenshots', shot.name);
      execFileSync('python3', ['-c', `
from PIL import Image
import sys
img = Image.open(sys.argv[1]).convert('RGB')
for q in (90, 84, 78, 72, 66, 60, 54, 48):
    img.save(sys.argv[2], 'JPEG', quality=q)
    import os
    if os.path.getsize(sys.argv[2]) <= 240 * 1024:
        print(f'{sys.argv[2]} quality={q} size={img.size}')
        break
`, png, jpg], { stdio: 'inherit' });
      fs.unlinkSync(png);
      const bytes = fs.statSync(jpg).size;
      console.log(`${shot.name}: ${bytes} bytes`);
      if (bytes > 240 * 1024) throw new Error(`${shot.name} over 240 KiB`);
    }
  } finally {
    server.close();
  }
});
