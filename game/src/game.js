// EMBER & TIDE — duel controller: state, rendering, input, rival turns,
// particle backdrop and the win / loss ceremonies.
(function () {
  'use strict';
  const C = window.EmberTideCards;
  const Sfx = window.EmberTideSfx;
  const $ = (id) => document.getElementById(id);
  const rng = Math.random;

  const state = {
    hero: null, foe: null, turn: 1, phase: 'title', // title | hero | foe | over
    selected: -1, busy: false,
    stats: { played: 0, damage: 0, healed: 0, bestStreak: 0, turns: 0 },
  };

  /* ---------------- backdrop: drifting court embers ---------------- */
  const bg = $('bg');
  const bctx = bg.getContext('2d');
  let motes = [];
  function sizeBg() {
    bg.width = window.innerWidth;
    bg.height = window.innerHeight;
    const colours = ['#ff7a45', '#3ec6e0', '#7ed957', '#c9a7ff', '#ffd98a'];
    motes = Array.from({ length: 90 }, () => ({
      x: rng() * bg.width, y: rng() * bg.height,
      r: 0.8 + rng() * 2.4, vy: -(0.12 + rng() * 0.4), vx: (rng() - 0.5) * 0.25,
      colour: colours[Math.floor(rng() * colours.length)], a: 0.25 + rng() * 0.6,
    }));
  }
  function paintBg() {
    const g = bctx.createRadialGradient(bg.width / 2, bg.height * 0.42, 80, bg.width / 2, bg.height * 0.5, bg.width * 0.75);
    g.addColorStop(0, '#232a4d');
    g.addColorStop(0.55, '#141830');
    g.addColorStop(1, '#0a0c18');
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, bg.width, bg.height);
    // the duelling table
    bctx.save();
    bctx.translate(bg.width / 2, bg.height / 2 + 6);
    bctx.scale(1, 0.42);
    const table = bctx.createRadialGradient(0, 0, 40, 0, 0, bg.width * 0.46);
    table.addColorStop(0, 'rgba(74,52,32,0.85)');
    table.addColorStop(0.8, 'rgba(46,32,22,0.9)');
    table.addColorStop(1, 'rgba(30,20,14,0)');
    bctx.fillStyle = table;
    bctx.beginPath();
    bctx.arc(0, 0, bg.width * 0.46, 0, Math.PI * 2);
    bctx.fill();
    bctx.strokeStyle = 'rgba(255,217,138,0.35)';
    bctx.lineWidth = 3;
    bctx.beginPath();
    bctx.arc(0, 0, bg.width * 0.40, 0, Math.PI * 2);
    bctx.stroke();
    bctx.restore();
    for (const m of motes) {
      m.x += m.vx; m.y += m.vy;
      if (m.y < -6) { m.y = bg.height + 6; m.x = rng() * bg.width; }
      if (m.x < -6) m.x = bg.width + 6;
      if (m.x > bg.width + 6) m.x = -6;
      bctx.globalAlpha = m.a;
      bctx.fillStyle = m.colour;
      bctx.beginPath();
      bctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      bctx.fill();
    }
    bctx.globalAlpha = 1;
    requestAnimationFrame(paintBg);
  }
  window.addEventListener('resize', sizeBg);
  sizeBg();
  paintBg();

  /* ---------------- rendering ---------------- */
  function cardFace(card, index, playable) {
    const court = C.COURTS[card.court];
    const el = document.createElement('div');
    el.className = 'card' + (playable && card.cost > state.hero.focus ? ' unaffordable' : '');
    if (index === state.selected) el.classList.add('selected');
    el.style.background = 'linear-gradient(165deg, ' + court.colour + ' 0%, ' + court.deep + ' 78%)';
    const bonus = playable ? C.streakBonus(state.hero, card) : 0;
    el.innerHTML =
      '<div class="cost" title="Focus cost">' + card.cost + '</div>' +
      '<div class="power" title="Power">' + (card.power + bonus) + (bonus ? '★' : '') + '</div>' +
      '<div class="art">' + court.glyph + '</div>' +
      '<div class="name">' + card.name + '</div>' +
      '<div class="court">' + court.name + ' court · ' + card.kind + '</div>' +
      '<div class="text">' + card.text + (bonus ? '<br><b>Streak +' + bonus + '!</b>' : '') + '</div>' +
      (playable ? '<div class="key">' + (index + 1) + '</div>' : '');
    return el;
  }

  function render() {
    const { hero, foe } = state;
    if (!hero) return;
    $('turnNum').textContent = state.turn;
    $('phaseText').textContent =
      state.phase === 'hero' ? 'Your move' :
      state.phase === 'foe' ? 'Seraphine is thinking…' :
      state.phase === 'over' ? 'The duel is decided' : 'The courts await';
    $('foeLifeFill').style.width = (foe.life / C.MAX_LIFE * 100) + '%';
    $('heroLifeFill').style.width = (hero.life / C.MAX_LIFE * 100) + '%';
    $('foeLifeNum').textContent = foe.life + ' / ' + C.MAX_LIFE;
    $('heroLifeNum').textContent = hero.life + ' / ' + C.MAX_LIFE;
    $('foeShield').textContent = '🛡 Shield ' + foe.shield;
    $('heroShield').textContent = '🛡 Shield ' + hero.shield;
    $('foeFocus').textContent = '✦ Focus ' + foe.focus + '/' + foe.maxFocus;
    $('heroFocus').textContent = '✦ Focus ' + hero.focus + '/' + hero.maxFocus;
    $('foeDeck').textContent = 'Deck ' + foe.deck.length + ' · Hand ' + foe.hand.length;
    $('heroDeck').textContent = 'Deck ' + hero.deck.length;
    $('heroStreak').textContent = hero.streakCourt
      ? C.COURTS[hero.streakCourt].glyph + ' ' + C.COURTS[hero.streakCourt].name + ' streak ×' + hero.streak
      : 'Streak —';

    const foeHand = $('foeHand');
    foeHand.innerHTML = '';
    foe.hand.forEach(() => {
      const back = document.createElement('div');
      back.className = 'card back';
      back.textContent = '♞';
      foeHand.appendChild(back);
    });

    const heroHand = $('heroHand');
    heroHand.innerHTML = '';
    hero.hand.forEach((card, i) => {
      const el = cardFace(card, i, state.phase === 'hero');
      el.addEventListener('click', () => onCardClicked(i));
      heroHand.appendChild(el);
    });
    $('endTurnBtn').disabled = state.phase !== 'hero' || state.busy;
  }

  function log(html) { $('log').innerHTML = html; }

  function floatNum(anchorId, text, colour) {
    const anchor = $(anchorId).getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'floatNum';
    el.textContent = text;
    el.style.color = colour;
    el.style.left = (anchor.left + anchor.width / 2 - 24) + 'px';
    el.style.top = (anchor.top - 6) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  function describe(actorName, event) {
    const bits = [];
    if (event.damage) bits.push('<b>' + event.damage + ' damage</b>');
    if (event.absorbed) bits.push(event.absorbed + ' soaked by shield');
    if (event.healed) bits.push('mended <b>' + event.healed + '</b>');
    if (event.shielded) bits.push('gained <b>' + event.shielded + ' shield</b>');
    if (event.drew) bits.push('drew ' + event.drew);
    const bonus = event.bonus ? ' <b>(streak +' + event.bonus + ')</b>' : '';
    return actorName + ' plays <b>' + event.card.name + '</b>' + bonus + (bits.length ? ' — ' + bits.join(', ') + '.' : '.');
  }

  function playSoundFor(event) {
    if (event.card.kind === 'shatter') Sfx.shatter();
    else if (event.damage || event.absorbed) Sfx.strike();
    else if (event.healed) Sfx.mend();
    else if (event.shielded) Sfx.guard();
    else if (event.drew) Sfx.surge();
    else Sfx.play();
  }

  function checkEnd() {
    if (state.foe.life <= 0) { endDuel(true); return true; }
    if (state.hero.life <= 0) { endDuel(false); return true; }
    return false;
  }

  /* ---------------- flow ---------------- */
  function newDuel() {
    state.hero = C.newDuelist('You');
    state.foe = C.newDuelist('Seraphine');
    state.hero.deck = C.buildDeck(rng);
    state.foe.deck = C.buildDeck(rng);
    C.drawCards(state.hero, 5, rng);
    C.drawCards(state.foe, 5, rng);
    state.foe.shield = 5; // second-duelist compensation: the queen starts warded
    state.turn = 1;
    state.phase = 'hero';
    state.selected = -1;
    state.busy = false;
    state.stats = { played: 0, damage: 0, healed: 0, bestStreak: 0, turns: 0 };
    C.startTurn(state.hero, state.turn, rng);
    $('titleOverlay').classList.add('hidden');
    $('endOverlay').classList.add('hidden');
    log('The duel begins. You hold <b>' + state.hero.hand.length + ' cards</b> and <b>' + state.hero.focus + ' Focus</b> — strike first, challenger.');
    Sfx.turn();
    render();
  }

  function onCardClicked(index) {
    Sfx.unlock();
    if (state.phase !== 'hero' || state.busy) return;
    if (state.selected === index) { playHeroCard(index); return; }
    state.selected = index;
    Sfx.select();
    render();
  }

  function playHeroCard(index) {
    const card = state.hero.hand[index];
    if (!card) return;
    if (card.cost > state.hero.focus) {
      Sfx.denied();
      log('<b>' + card.name + '</b> costs ' + card.cost + ' Focus — you have ' + state.hero.focus + '. End the turn to refill.');
      const el = $('heroHand').children[index];
      if (el) { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 500); }
      return;
    }
    const event = C.playCard(state.hero, state.foe, index, rng);
    state.selected = -1;
    state.stats.played += 1;
    state.stats.damage += event.damage + event.absorbed;
    state.stats.healed += event.healed;
    state.stats.bestStreak = Math.max(state.stats.bestStreak, state.hero.streak);
    playSoundFor(event);
    if (event.damage) { floatNum('foePortrait', '−' + event.damage, '#ff8fa3'); $('foePortrait').classList.add('shake'); setTimeout(() => $('foePortrait').classList.remove('shake'), 500); }
    if (event.healed) floatNum('heroPortrait', '+' + event.healed, '#a8ffb0');
    if (event.shielded) floatNum('heroPortrait', '🛡+' + event.shielded, '#a8d8ff');
    log(describe('You', event));
    render();
    checkEnd();
  }

  function endHeroTurn() {
    if (state.phase !== 'hero' || state.busy) return;
    state.phase = 'foe';
    state.selected = -1;
    state.stats.turns = state.turn;
    C.startTurn(state.foe, state.turn, rng);
    log('Seraphine draws, and the courts lean in…');
    Sfx.draw();
    render();
    setTimeout(foeStep, 750);
  }

  function foeStep() {
    if (state.phase !== 'foe') return;
    const pick = C.chooseAiCard(state.foe, state.hero);
    if (pick < 0) {
      state.turn += 1;
      state.phase = 'hero';
      C.startTurn(state.hero, state.turn, rng);
      log('Seraphine lowers her hand. <b>Turn ' + state.turn + '</b> — your Focus refills to ' + state.hero.focus + '.');
      Sfx.turn();
      render();
      return;
    }
    const event = C.playCard(state.foe, state.hero, pick, rng);
    playSoundFor(event);
    if (event.damage) { floatNum('heroPortrait', '−' + event.damage, '#ff8fa3'); $('heroPortrait').classList.add('shake'); setTimeout(() => $('heroPortrait').classList.remove('shake'), 500); }
    if (event.healed) floatNum('foePortrait', '+' + event.healed, '#a8ffb0');
    if (event.shielded) floatNum('foePortrait', '🛡+' + event.shielded, '#a8d8ff');
    log(describe('Seraphine', event));
    render();
    if (checkEnd()) return;
    setTimeout(foeStep, 950);
  }

  function endDuel(won) {
    state.phase = 'over';
    state.stats.turns = state.turn;
    const title = $('endTitle');
    title.textContent = won ? 'VICTORY' : 'DEFEAT';
    title.className = won ? 'win' : 'lose';
    $('endSub').textContent = won ? 'THE CROWN IS YOURS' : 'SERAPHINE KEEPS HER THRONE';
    $('endText').innerHTML = won
      ? 'The four courts bow as one. Ember, Tide, Grove and Gale all answer to <b>you</b> now, challenger — at least until Seraphine shuffles again.'
      : 'Your last card flutters to the table. Seraphine smiles the smile of a queen who has seen a thousand challengers. <b>Shuffle, and try again.</b>';
    const s = state.stats;
    $('endStats').innerHTML =
      '<div class="statBox"><div class="v">' + s.turns + '</div><div class="k">TURNS</div></div>' +
      '<div class="statBox"><div class="v">' + s.played + '</div><div class="k">CARDS PLAYED</div></div>' +
      '<div class="statBox"><div class="v">' + s.damage + '</div><div class="k">DAMAGE DEALT</div></div>' +
      '<div class="statBox"><div class="v">×' + Math.max(1, s.bestStreak) + '</div><div class="k">BEST STREAK</div></div>' +
      '<div class="statBox"><div class="v">' + state.hero.life + '</div><div class="k">LIFE LEFT</div></div>';
    if (won) Sfx.win(); else Sfx.lose();
    render();
    setTimeout(() => $('endOverlay').classList.remove('hidden'), 900);
  }

  /* ---------------- input ---------------- */
  $('startBtn').addEventListener('click', () => { Sfx.unlock(); newDuel(); });
  $('againBtn').addEventListener('click', () => { Sfx.unlock(); newDuel(); });
  $('newBtn').addEventListener('click', () => { Sfx.unlock(); newDuel(); });
  $('endTurnBtn').addEventListener('click', () => { Sfx.unlock(); endHeroTurn(); });
  $('soundBtn').addEventListener('click', () => {
    const muted = Sfx.toggleMute();
    $('soundBtn').textContent = muted ? '♪ Muted' : '♪ Sound';
  });

  document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (!$('titleOverlay').classList.contains('hidden')) {
      if (key === 'enter' || key === ' ') { e.preventDefault(); Sfx.unlock(); newDuel(); }
      return;
    }
    if (!$('endOverlay').classList.contains('hidden')) {
      if (key === 'enter' || key === 'n') { Sfx.unlock(); newDuel(); }
      return;
    }
    if (key >= '1' && key <= '7') {
      const i = Number(key) - 1;
      if (i < state.hero.hand.length && state.phase === 'hero') {
        state.selected = state.selected === i ? state.selected : i;
        Sfx.select();
        render();
      }
    } else if (key === 'enter') {
      if (state.selected >= 0 && state.phase === 'hero') playHeroCard(state.selected);
      else endHeroTurn();
    } else if (key === 'e') {
      endHeroTurn();
    } else if (key === 'm') {
      $('soundBtn').click();
    } else if (key === 'n') {
      newDuel();
    } else if (key === 'arrowright' || key === 'arrowleft') {
      if (state.phase !== 'hero' || state.hero.hand.length === 0) return;
      const dir = key === 'arrowright' ? 1 : -1;
      state.selected = ((state.selected + dir) % state.hero.hand.length + state.hero.hand.length) % state.hero.hand.length;
      Sfx.select();
      render();
    }
  });

  /* ---------------- title court cards + first paint ---------------- */
  $('courtCards').innerHTML = Object.values(C.COURTS).map((court) =>
    '<div class="courtCard" style="background:linear-gradient(165deg,' + court.colour + '33,' + court.deep + 'cc)">' +
    '<div class="g" style="color:' + court.colour + '">' + court.glyph + '</div>' +
    '<div class="n">' + court.name.toUpperCase() + '</div>' +
    '<div class="m">“' + court.motto + '”</div></div>'
  ).join('');

  // A dressed table behind the title, so the first paint already looks like a duel.
  state.hero = C.newDuelist('You');
  state.foe = C.newDuelist('Seraphine');
  state.hero.deck = C.buildDeck(rng);
  state.foe.deck = C.buildDeck(rng);
  C.drawCards(state.hero, 5, rng);
  C.drawCards(state.foe, 5, rng);
  C.startTurn(state.hero, 1, rng);
  render();

  // Hooks for the screenshot script and curious challengers.
  window.__emberTide = { state, newDuel, playHeroCard, endHeroTurn, render, endDuel, cards: C };
})();
