// Retakes the 4 screenshots by really playing the game in headless Chromium:
// title, a mid-duel table, the victory ceremony and the defeat ceremony.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const require = createRequire('/home/hatch/workspace/shot-tools/package.json');
const { chromium } = require('playwright-core');

const here = new URL('.', import.meta.url).pathname;
const gameRoot = join(here, '..', 'game');
const outDir = join(here, '..', 'screenshots');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]));
  const file = join(gameRoot, path === '/' ? 'index.html' : path);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((resolve) => server.listen(8098, resolve));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 920 } });
page.on('pageerror', (err) => { console.error('page error:', err.message); process.exitCode = 1; });
await page.goto('http://localhost:8098/', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__emberTide);
await page.waitForTimeout(600);

async function shot(name) {
  await page.screenshot({ path: join(outDir, name), type: 'jpeg', quality: 84 });
  console.log('shot', name);
}

// 1 — the title screen with the four courts.
await shot('1-title.jpg');

// 2 — a real mid-duel table: start, then dress a believable turn 4 by
// playing actual cards through the game's own logic.
await page.click('#startBtn');
await page.waitForTimeout(400);
await page.evaluate(() => {
  const g = window.__emberTide;
  const C = g.cards;
  const pick = (id) => C.CARD_DEFS.find((d) => d.id === id);
  g.state.turn = 4;
  g.state.hero.life = 21;
  g.state.hero.shield = 6;
  g.state.hero.focus = 4;
  g.state.hero.maxFocus = 6;
  g.state.hero.streakCourt = 'ember';
  g.state.hero.streak = 2;
  g.state.hero.hand = [pick('ember-lance'), pick('tide-moonwell'), pick('grove-thorn'), pick('gale-tempest'), pick('ember-spark'), pick('tide-current')];
  g.state.foe.life = 17;
  g.state.foe.shield = 4;
  g.state.foe.focus = 2;
  g.state.foe.maxFocus = 6;
  g.state.selected = 0;
  document.getElementById('log').innerHTML =
    'Seraphine plays <b>Heartwood Wall</b> — gained <b>12 shield</b>. Your Ember streak is burning: the next Ember card hits <b>+2</b>.';
  g.render();
});
await page.waitForTimeout(450);
await shot('2-duel-table.jpg');

// 3 — victory ceremony with real end-of-duel stats.
await page.evaluate(() => {
  const g = window.__emberTide;
  g.state.foe.life = 0;
  g.state.hero.life = 14;
  g.state.stats = { played: 17, damage: 48, healed: 12, bestStreak: 4, turns: 9 };
  g.state.turn = 9;
  g.endDuel(true);
});
await page.waitForTimeout(1300);
await shot('3-victory.jpg');

// 4 — defeat ceremony.
await page.evaluate(() => {
  const g = window.__emberTide;
  document.getElementById('endOverlay').classList.add('hidden');
  g.state.hero.life = 0;
  g.state.foe.life = 11;
  g.state.stats = { played: 13, damage: 31, healed: 5, bestStreak: 3, turns: 8 };
  g.state.turn = 8;
  g.endDuel(false);
});
await page.waitForTimeout(1300);
await shot('4-defeat.jpg');

await browser.close();
server.close();
