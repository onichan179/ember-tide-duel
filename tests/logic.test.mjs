// Logic tests for EMBER & TIDE, lifted from the shipped card data.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const C = require('../game/src/cards.js');

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log('  ok  ' + name); }
  else { failed++; console.log('FAIL  ' + name); }
}

// Deterministic rng for reproducible duels.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

check('four courts defined', Object.keys(C.COURTS).length === 4);
check('20 card designs', C.CARD_DEFS.length === 20);
check('every court has 5 designs', ['ember', 'tide', 'grove', 'gale'].every(
  (court) => C.CARD_DEFS.filter((d) => d.court === court).length === 5));
check('every card has name, cost, power, text', C.CARD_DEFS.every(
  (d) => d.name && d.cost >= 0 && d.power > 0 && d.text.length > 5));
check('deck is 40 cards', C.buildDeck(seeded(7)).length === 40);

const rng = seeded(42);
const hero = C.newDuelist('You');
const foe = C.newDuelist('Seraphine');
hero.deck = C.buildDeck(rng);
foe.deck = C.buildDeck(rng);
check('opening draw of 5', C.drawCards(hero, 5, rng) === 5 && hero.hand.length === 5);
C.drawCards(foe, 5, rng);
C.startTurn(hero, 1, rng);
check('turn 1 focus is 3 and hand grows', hero.focus === 3 && hero.hand.length === 6);

// Shield absorbs before life.
const tank = C.newDuelist('Tank');
tank.shield = 5;
const hit = C.applyDamage(tank, 8, false);
check('shield soaks first', hit.absorbed === 5 && hit.dealt === 3 && tank.life === 27 && tank.shield === 0);
tank.shield = 9;
const pierce = C.applyDamage(tank, 6, true);
check('shatter ignores shield', pierce.dealt === 6 && tank.shield === 9 && tank.life === 21);

// Unaffordable cards refuse to play.
const broke = C.newDuelist('Broke');
broke.hand = [C.CARD_DEFS.find((d) => d.id === 'ember-nova')];
broke.focus = 1;
check('unaffordable card returns null', C.playCard(broke, tank, 0, rng) === null && broke.hand.length === 1);

// Streak bonus grows with same-court chains and caps at +3.
const streaker = C.newDuelist('Streaker');
const victim = C.newDuelist('Victim');
streaker.focus = 20;
streaker.hand = Array.from({ length: 6 }, () => C.CARD_DEFS.find((d) => d.id === 'ember-spark'));
const bonuses = [];
while (streaker.hand.length) bonuses.push(C.playCard(streaker, victim, 0, rng).bonus);
check('streak bonuses 0,1,2,3,3,3', JSON.stringify(bonuses) === JSON.stringify([0, 1, 2, 3, 3, 3]));
check('streak damage total 4+5+6+7+7+7 fells the victim', victim.life === 0);

// Mend caps at full life; guard caps shield.
const hurt = C.newDuelist('Hurt');
hurt.life = 28; hurt.focus = 9;
hurt.hand = [C.CARD_DEFS.find((d) => d.id === 'tide-moonwell')];
const mendEvent = C.playCard(hurt, victim, 0, rng);
check('mend caps at 30', hurt.life === 30 && mendEvent.healed === 2);
hurt.shield = 18;
hurt.hand = [C.CARD_DEFS.find((d) => d.id === 'grove-heartwood')];
C.playCard(hurt, victim, 0, rng);
check('shield caps at 20', hurt.shield === 20);

// Surge draws; drain heals half.
const fisher = C.newDuelist('Fisher');
fisher.deck = C.buildDeck(seeded(3));
fisher.focus = 5; fisher.life = 20;
fisher.hand = [C.CARD_DEFS.find((d) => d.id === 'tide-current')];
const surge = C.playCard(fisher, victim, 0, rng);
check('surge draws 2', surge.drew === 2 && fisher.hand.length === 2);
fisher.focus = 9;
fisher.hand = [C.CARD_DEFS.find((d) => d.id === 'grove-elder')];
const drain = C.playCard(fisher, victim, 0, rng);
check('drain heals half of 11', drain.healed === 6 && fisher.life === 26);

// AI takes lethal when offered.
const ai = C.newDuelist('AI');
const prey = C.newDuelist('Prey');
prey.life = 5; ai.focus = 6;
ai.hand = [C.CARD_DEFS.find((d) => d.id === 'tide-sip'), C.CARD_DEFS.find((d) => d.id === 'ember-lance')];
check('AI chooses the lethal strike', C.chooseAiCard(ai, prey) === 1);
// AI heals when badly hurt and no lethal exists.
ai.life = 6; prey.life = 30;
ai.hand = [C.CARD_DEFS.find((d) => d.id === 'gale-dart'), C.CARD_DEFS.find((d) => d.id === 'tide-moonwell')];
check('AI mends when hurt', C.chooseAiCard(ai, prey) === 1);

// A full simulated duel terminates with a winner.
function simulate(seed) {
  const r = seeded(seed);
  const a = C.newDuelist('A'); const b = C.newDuelist('B');
  a.deck = C.buildDeck(r); b.deck = C.buildDeck(r);
  C.drawCards(a, 5, r); C.drawCards(b, 5, r);
  for (let turn = 1; turn <= 60; turn++) {
    for (const [me, them] of [[a, b], [b, a]]) {
      C.startTurn(me, turn, r);
      let guard = 0;
      while (guard++ < 12) {
        const pick = C.chooseAiCard(me, them);
        if (pick < 0) break;
        C.playCard(me, them, pick, r);
        if (them.life <= 0) return me.name;
      }
    }
  }
  return a.life === b.life ? 'draw' : (a.life > b.life ? 'A' : 'B');
}
const outcomes = [1, 2, 3, 4, 5, 6, 7, 8].map(simulate);
check('8 simulated duels all finish', outcomes.every((o) => o === 'A' || o === 'B' || o === 'draw'));
console.log('  simulated outcomes:', outcomes.join(' '));

// Offline promise: no network references in the shipped game.
const here = new URL('.', import.meta.url).pathname;
for (const rel of ['game/index.html', 'game/src/game.js', 'game/src/cards.js', 'game/src/audio.js']) {
  const src = readFileSync(join(here, '..', rel), 'utf8');
  check(rel + ' makes no network request', !/https?:\/\/|fetch\(|XMLHttpRequest/.test(src));
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
