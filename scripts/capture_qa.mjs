import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(process.cwd());
const OUT_DIR = path.join(ROOT, 'screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PORT = 4178;
const URL = `http://127.0.0.1:${PORT}/`;

function startPreviewServer() {
  const viteBin = process.platform === 'win32'
    ? path.join(ROOT, 'node_modules', '.bin', 'vite.cmd')
    : path.join(ROOT, 'node_modules', '.bin', 'vite');

  const proc = spawn(viteBin, ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Preview server timeout')), 15000);
    proc.stdout.on('data', (chunk) => {
      if (String(chunk).includes(String(PORT))) {
        clearTimeout(timeout);
        resolve(proc);
      }
    });
    proc.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Preview server exited with ${code}`));
    });
  });
}

function resolveChromePath() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (process.platform === 'darwin' && fs.existsSync(macChrome)) {
    return macChrome;
  }
  return undefined;
}

async function run() {
  const server = await startPreviewServer();
  const executablePath = resolveChromePath();
  const launchArgs = [
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
    '--no-sandbox'
  ];
  if (process.platform === 'darwin') {
    launchArgs.push('--use-gl=angle', '--use-angle=metal');
  }

  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: launchArgs
  });

  const errors = [];
  const shaderWarnings = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('console', (msg) => {
      const txt = msg.text();
      if (msg.type() === 'error') errors.push(txt);
      if (txt.includes('THREE.WebGLProgram') || txt.includes('Shader Error')) shaderWarnings.push(txt);
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => Boolean(window.__MONACO__), { timeout: 15000 });
    await page.waitForTimeout(600);

    const fps = await page.evaluate(async () => {
      let frames = 0;
      const start = performance.now();
      return await new Promise((resolve) => {
        const tick = (now) => {
          frames++;
          if (now - start >= 1200) {
            resolve(Number(((frames * 1000) / (now - start)).toFixed(1)));
          } else {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      });
    });

    const uiCheck = await page.evaluate(() => ({
      buttons: document.querySelectorAll('button, [role="button"]').length,
      textLength: document.body.innerText.trim().length,
      audioState: window.__MONACO__.getAudioState()
    }));

    const checkpoints = [
      { t: 3.2,  name: '01-portier-pack.png' },
      { t: 14.2, name: '02-larvotto-tunnel.png' },
      { t: 24.4, name: '03-nouvelle-chicane.png' },
      { t: 33.5, name: '04-port-hercule-cloudburst.png' },
      { t: 42.0, name: '05-finish-gantry-storm.png' }
    ];

    const shots = [];
    for (const cp of checkpoints) {
      await page.evaluate((sec) => window.__MONACO__.seek(sec), cp.t);
      await page.waitForTimeout(180);
      const stats = await page.evaluate(() => window.__MONACO__.getStats());
      await page.screenshot({ path: path.join(OUT_DIR, cp.name) });
      shots.push({ name: cp.name, ...stats });
    }

    console.log(JSON.stringify({ fps, uiCheck, errorCount: errors.length, errors, shaderWarnings, shots }, null, 2));
  } finally {
    await browser.close();
    server.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
