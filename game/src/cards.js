// EMBER & TIDE — card definitions and pure duel logic.
// Four original courts, each with its own temper:
//   Ember strikes hard, Tide heals and draws, Grove armours, Gale is cheap and swift.
// A card's cost is paid in Focus; its power is what it does when played.
(function (global) {
  'use strict';

  const COURTS = {
    ember: { name: 'Ember', glyph: '◆', colour: '#ff7a45', deep: '#7a2410', motto: 'Burn first, ask later' },
    tide:  { name: 'Tide',  glyph: '●', colour: '#3ec6e0', deep: '#0d4a63', motto: 'The sea gives back' },
    grove: { name: 'Grove', glyph: '▲', colour: '#7ed957', deep: '#245c1e', motto: 'Roots hold the line' },
    gale:  { name: 'Gale',  glyph: '✦', colour: '#c9a7ff', deep: '#43256e', motto: 'Never where you aimed' },
  };

  // kind: strike (damage), guard (shield), mend (heal), surge (draw + focus),
  //       drain (damage + heal), shatter (damage through shield), ward (shield + draw)
  const CARD_DEFS = [
    // Ember — raw damage, a little self-harm for big numbers
    { id: 'ember-spark',   court: 'ember', name: 'Cinder Spark',    cost: 1, power: 4,  kind: 'strike',  text: 'Deal 4 damage.' },
    { id: 'ember-lance',   court: 'ember', name: 'Magma Lance',     cost: 2, power: 7,  kind: 'strike',  text: 'Deal 7 damage.' },
    { id: 'ember-nova',    court: 'ember', name: 'Little Nova',     cost: 4, power: 13, kind: 'strike',  text: 'Deal 13 damage.' },
    { id: 'ember-ash',     court: 'ember', name: 'Ashen Tithe',     cost: 2, power: 6,  kind: 'drain',   text: 'Deal 6 damage, mend 3.' },
    { id: 'ember-pierce',  court: 'ember', name: 'Glassfire Shard', cost: 3, power: 6,  kind: 'shatter', text: 'Deal 6 damage through shield.' },
    // Tide — mend, draw, patience
    { id: 'tide-sip',      court: 'tide',  name: 'Brine Sip',       cost: 1, power: 5,  kind: 'mend',    text: 'Mend 5 life.' },
    { id: 'tide-undertow', court: 'tide',  name: 'Undertow',        cost: 2, power: 5,  kind: 'strike',  text: 'Deal 5 damage.' },
    { id: 'tide-moonwell', court: 'tide',  name: 'Moonwell',        cost: 3, power: 10, kind: 'mend',    text: 'Mend 10 life.' },
    { id: 'tide-current',  court: 'tide',  name: 'Kind Current',    cost: 1, power: 1,  kind: 'surge',   text: 'Draw 2 cards.' },
    { id: 'tide-leviathan',court: 'tide',  name: 'Pocket Leviathan',cost: 5, power: 14, kind: 'strike',  text: 'Deal 14 damage.' },
    // Grove — shield walls that punish attackers by outlasting them
    { id: 'grove-bark',    court: 'grove', name: 'Barkskin',        cost: 1, power: 6,  kind: 'guard',   text: 'Gain 6 shield.' },
    { id: 'grove-thorn',   court: 'grove', name: 'Thorn Volley',    cost: 2, power: 6,  kind: 'strike',  text: 'Deal 6 damage.' },
    { id: 'grove-heartwood',court:'grove', name: 'Heartwood Wall',  cost: 3, power: 12, kind: 'guard',   text: 'Gain 12 shield.' },
    { id: 'grove-seed',    court: 'grove', name: 'Seed of Return',  cost: 2, power: 4,  kind: 'ward',    text: 'Gain 4 shield, draw 1.' },
    { id: 'grove-elder',   court: 'grove', name: 'Elder of Roots',  cost: 5, power: 11, kind: 'drain',   text: 'Deal 11 damage, mend 5.' },
    // Gale — cheap, quick, combo-friendly
    { id: 'gale-dart',     court: 'gale',  name: 'Zephyr Dart',     cost: 0, power: 2,  kind: 'strike',  text: 'Deal 2 damage. Free!' },
    { id: 'gale-cut',      court: 'gale',  name: 'Crosswind Cut',   cost: 1, power: 4,  kind: 'strike',  text: 'Deal 4 damage.' },
    { id: 'gale-veil',     court: 'gale',  name: 'Mist Veil',       cost: 1, power: 5,  kind: 'guard',   text: 'Gain 5 shield.' },
    { id: 'gale-gust',     court: 'gale',  name: 'Second Gust',     cost: 2, power: 1,  kind: 'surge',   text: 'Draw 2, gain 1 Focus.' },
    { id: 'gale-tempest',  court: 'gale',  name: 'Pet Tempest',     cost: 4, power: 11, kind: 'strike',  text: 'Deal 11 damage.' },
  ];

  const MAX_LIFE = 30;
  const MAX_SHIELD = 20;
  const HAND_LIMIT = 7;

  function buildDeck(rng) {
    // Two copies of every card = a 40-card court deck, shuffled.
    const deck = [];
    for (const def of CARD_DEFS) deck.push(def, def);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function newDuelist(name) {
    return { name, life: MAX_LIFE, shield: 0, focus: 0, maxFocus: 0, hand: [], deck: [], discard: [], streakCourt: null, streak: 0 };
  }

  function drawCards(duelist, count, rng) {
    let drawn = 0;
    for (let i = 0; i < count; i++) {
      if (duelist.hand.length >= HAND_LIMIT) break;
      if (duelist.deck.length === 0) {
        if (duelist.discard.length === 0) break;
        duelist.deck = duelist.discard;
        duelist.discard = [];
        for (let k = duelist.deck.length - 1; k > 0; k--) {
          const j = Math.floor(rng() * (k + 1));
          [duelist.deck[k], duelist.deck[j]] = [duelist.deck[j], duelist.deck[k]];
        }
      }
      duelist.hand.push(duelist.deck.pop());
      drawn++;
    }
    return drawn;
  }

  // Court streak: playing cards of the same court back-to-back builds a
  // resonance bonus — +1 power per streak step, capped at +3.
  function streakBonus(duelist, card) {
    if (duelist.streakCourt !== card.court) return 0;
    return Math.min(3, duelist.streak);
  }

  function applyDamage(target, amount, throughShield) {
    let remaining = amount;
    let absorbed = 0;
    if (!throughShield && target.shield > 0) {
      absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    target.life = Math.max(0, target.life - remaining);
    return { absorbed, dealt: remaining };
  }

  // Plays hand[index] for `actor` against `foe`. Returns an event log entry
  // or null when the card is unaffordable / missing.
  function playCard(actor, foe, index, rng) {
    const card = actor.hand[index];
    if (!card || card.cost > actor.focus) return null;
    actor.hand.splice(index, 1);
    actor.focus -= card.cost;
    const bonus = streakBonus(actor, card);
    const power = card.power + bonus;
    if (actor.streakCourt === card.court) actor.streak += 1;
    else { actor.streakCourt = card.court; actor.streak = 1; }
    const event = { card, bonus, damage: 0, absorbed: 0, healed: 0, shielded: 0, drew: 0 };
    switch (card.kind) {
      case 'strike': {
        const hit = applyDamage(foe, power, false);
        event.damage = hit.dealt; event.absorbed = hit.absorbed;
        break;
      }
      case 'shatter': {
        const hit = applyDamage(foe, power, true);
        event.damage = hit.dealt;
        break;
      }
      case 'drain': {
        const hit = applyDamage(foe, power, false);
        event.damage = hit.dealt; event.absorbed = hit.absorbed;
        const mend = Math.ceil(power / 2);
        event.healed = Math.min(MAX_LIFE - actor.life, mend);
        actor.life += event.healed;
        break;
      }
      case 'guard': {
        event.shielded = Math.min(MAX_SHIELD - actor.shield, power);
        actor.shield += event.shielded;
        break;
      }
      case 'ward': {
        event.shielded = Math.min(MAX_SHIELD - actor.shield, power);
        actor.shield += event.shielded;
        event.drew = drawCards(actor, 1, rng);
        break;
      }
      case 'mend': {
        event.healed = Math.min(MAX_LIFE - actor.life, power);
        actor.life += event.healed;
        break;
      }
      case 'surge': {
        event.drew = drawCards(actor, 2, rng);
        if (card.id === 'gale-gust') actor.focus += 1;
        break;
      }
      default:
        break;
    }
    actor.discard.push(card);
    return event;
  }

  function startTurn(duelist, turnNumber, rng) {
    duelist.maxFocus = Math.min(8, 2 + turnNumber);
    duelist.focus = duelist.maxFocus;
    duelist.streakCourt = null;
    duelist.streak = 0;
    return drawCards(duelist, 1, rng);
  }

  // The rival's brain: a greedy scorer with a survival instinct. It values
  // lethal first, then healing when hurt, shielding when exposed, and raw
  // damage per Focus otherwise — with a nudge toward court streaks.
  function chooseAiCard(ai, foe) {
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < ai.hand.length; i++) {
      const card = ai.hand[i];
      if (card.cost > ai.focus) continue;
      const power = card.power + streakBonus(ai, card);
      let score = 0;
      if (card.kind === 'strike' || card.kind === 'shatter' || card.kind === 'drain') {
        const through = card.kind === 'shatter' ? power : Math.max(0, power - foe.shield);
        score = through * 2 + Math.min(power, foe.shield) * 0.6;
        if (through >= foe.life) score += 1000;
      } else if (card.kind === 'mend') {
        const missing = MAX_LIFE - ai.life;
        score = Math.min(power, missing) * (ai.life <= 12 ? 2.2 : 0.7);
        if (missing === 0) score = -5;
      } else if (card.kind === 'guard' || card.kind === 'ward') {
        score = Math.min(power, MAX_SHIELD - ai.shield) * (ai.shield < 4 ? 1.1 : 0.45);
        if (card.kind === 'ward') score += 2;
      } else if (card.kind === 'surge') {
        score = ai.hand.length <= 3 ? 7 : 2.5;
      }
      if (ai.streakCourt === card.court) score += 1.5;
      score -= card.cost * 0.35;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return bestScore > 0.5 ? best : -1;
  }

  const api = { COURTS, CARD_DEFS, MAX_LIFE, MAX_SHIELD, HAND_LIMIT, buildDeck, newDuelist, drawCards, streakBonus, applyDamage, playCard, startTurn, chooseAiCard };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.EmberTideCards = api;
})(typeof window !== 'undefined' ? window : globalThis);
