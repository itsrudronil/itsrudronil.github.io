/* Interactive demo on the client page.
   The scene reacts to W A S D, Space, 1-9, C and mouse clicks, and the menu mirrors the real 2X Client menu. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const scene = $('#scene');
  if (!scene) return;

  /* ---------- tiny pixel icons (8x8) ---------- */
  const PAL = {
    d: '#4aedd9', D: '#1fa89a', h: '#b8fff4',
    s: '#dfe5ef', S: '#9aa4b5', b: '#8a5a2b',
    g: '#3bd6a8', G: '#14705a', y: '#ffd23f', Y: '#c9972b', n: '#5b3b1d'
  };
  const MAPS = {
    helmet: ['..dddd..', '.dhdddd.', '.dddddd.', '.dd..dd.', '.dd..dd.', '........', '........', '........'],
    chest: ['dd....dd', 'dddddddd', 'dhddddDd', '.dddddd.', '.dddddd.', '.dddddd.', '.DDDDDD.', '........'],
    legs: ['dddddddd', 'dhddddDd', 'dddddddd', 'ddd..ddd', 'dd....dd', 'dd....dd', 'DD....DD', '........'],
    boots: ['........', '........', 'dd....dd', 'dd....dd', 'ddd..ddd', 'dhd..dDd', 'DDD..DDD', '........'],
    sword: ['.......s', '......ss', '.....ss.', 's...ss..', 'ss.ss...', '.sss....', '..sb....', '.b.b....'],
    pearl: ['..gggg..', '.gGGGGg.', 'gGGggGGg', 'gGggggGg', 'gGggggGg', 'gGGggGGg', '.gGGGGg.', '..gggg..'],
    apple: ['...n.g..', '..ngg...', '.yyyyyy.', 'yyhyyyYy', 'yyyyyyYy', 'yyyyyYYy', '.yyyYYy.', '..yyyy..']
  };
  const icon = (map) => {
    let rects = '';
    map.forEach((row, y) => [...row].forEach((c, x) => {
      if (PAL[c]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${PAL[c]}"/>`;
    }));
    return `<svg viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  };

  $('#h-armor').innerHTML = ['helmet', 'chest', 'legs', 'boots', 'sword'].map((k) => icon(MAPS[k])).join('');

  const hotbar = $('#h-hotbar');
  const slotIcons = ['sword', 'pearl', 'apple'];
  let selected = 0;
  for (let i = 0; i < 9; i++) {
    const slot = document.createElement('div');
    slot.className = 'slot';
    if (slotIcons[i]) slot.innerHTML = icon(MAPS[slotIcons[i]]);
    hotbar.appendChild(slot);
  }
  const paintHotbar = () => [...hotbar.children].forEach((s, i) => s.classList.toggle('sel', i === selected));
  paintHotbar();

  /* ---------- modules: [name, hud element id or null, on by default, inverted?] ---------- */
  const CATS = {
    HUD: [
      ['FPS', 'fps', 1], ['Ping', 'ping', 1], ['Coordinates', 'xyz', 1], ['Direction', 'facing', 1],
      ['Speed', 'speed', 0], ['Server IP', 'server', 0], ['Real Time', 'clock', 0], ['CPS', 'cps', 1],
      ['Armor Status', 'armor', 1], ['Item Info', 'item', 0], ['Potion Status', 'potions', 1], ['Keystrokes', 'keys', 1]
    ],
    Combat: [['Reach Display', 'reach', 0], ['Jump Reset Tracker', 'jump', 0], ['Attack & Cooldowns', 'attack', 1]],
    Visual: [
      ['Fullbright', null, 0], ['Custom Crosshair', 'crosshair', 1], ['Zoom', 'zoom', 1], ['Mini F3', 'minif3', 0],
      ['Hide Scoreboard', 'scoreboard', 0, true], ['Hide Boss Bar', 'bossbar', 0, true],
      ['Nametag Icon', null, 1], ['Icon Test Mode', null, 0]
    ],
    Utility: [['Toggle Sprint', null, 0], ['Waypoints', 'waypoints', 1], ['FPS Boost', null, 0]]
  };
  const state = {};
  Object.values(CATS).flat().forEach(([name, , def]) => { state[name] = !!def; });

  const applyHud = () => {
    Object.values(CATS).flat().forEach(([name, id, , invert]) => {
      if (!id || id === 'zoom') return;
      const show = invert ? !state[name] : state[name];
      scene.querySelectorAll(`[data-hud="${id}"]`).forEach((el) => { el.hidden = !show; });
    });
  };

  /* ---------- menu ---------- */
  const menu = $('#menu');
  const toggleBtn = $('#menu-toggle');
  const tabs = $('#menu-tabs');
  const grid = $('#menu-grid');
  let cat = 'HUD';

  const paintMenu = () => {
    tabs.innerHTML = '';
    Object.keys(CATS).forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = c;
      b.setAttribute('aria-selected', String(c === cat));
      b.addEventListener('click', () => { cat = c; paintMenu(); });
      tabs.appendChild(b);
    });
    grid.innerHTML = '';
    CATS[cat].forEach(([name]) => {
      const b = document.createElement('button');
      b.type = 'button';
      const on = state[name];
      b.setAttribute('aria-pressed', String(on));
      b.append(name);
      const s = document.createElement('span');
      s.className = on ? 'on' : 'off'; s.textContent = on ? 'ON' : 'OFF';
      b.appendChild(s);
      b.addEventListener('click', () => { state[name] = !state[name]; applyHud(); paintMenu(); });
      grid.appendChild(b);
    });
  };

  const hint = $('#scene-hint');
  const hideHint = () => { if (hint) hint.hidden = true; };

  const setMenu = (open) => {
    menu.hidden = !open;
    toggleBtn.setAttribute('aria-expanded', String(open));
    scene.classList.toggle('dim', open);
    if (open) { paintMenu(); hideHint(); }
  };
  toggleBtn.addEventListener('click', () => setMenu(menu.hidden));

  /* ---------- keyboard ---------- */
  const down = new Set();
  let active = false;
  scene.addEventListener('pointerenter', () => { active = true; });
  scene.addEventListener('pointerleave', () => { active = false; });
  scene.addEventListener('focus', () => { active = true; });
  scene.addEventListener('blur', () => { active = false; down.clear(); paintKeys(); });

  const keyEls = [...scene.querySelectorAll('[data-key]')];
  const paintKeys = () => {
    keyEls.forEach((el) => el.classList.toggle('on', down.has(el.dataset.key)));
    scene.classList.toggle('zoom', down.has('KeyC') && state.Zoom);
  };
  const sceneVisible = () => {
    const r = scene.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'ShiftRight' && !e.repeat && sceneVisible()) { setMenu(menu.hidden); return; }
    if (e.code === 'Escape' && !menu.hidden) { setMenu(false); return; }
    if (!active || !menu.hidden) return;
    const game = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'];
    if (game.includes(e.code)) {
      e.preventDefault();
      down.add(e.code); hideHint(); paintKeys();
    } else if (/^Digit[1-9]$/.test(e.code)) {
      selected = Number(e.code.slice(5)) - 1; paintHotbar();
    }
  });
  window.addEventListener('keyup', (e) => { if (down.delete(e.code)) paintKeys(); });
  window.addEventListener('blur', () => { down.clear(); paintKeys(); });

  /* ---------- mouse and CPS ---------- */
  const clicks = { l: [], r: [] };
  let attack = 1;
  scene.addEventListener('contextmenu', (e) => e.preventDefault());
  scene.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.menu, .menu-toggle')) return;
    hideHint();
    const now = performance.now();
    if (e.button === 2) {
      clicks.r.push(now); $('#k-r').classList.add('on');
    } else if (e.button === 0) {
      clicks.l.push(now); $('#k-l').classList.add('on');
      attack = 0;
      $('#h-reach').textContent = 'Reach: ' + (2.4 + Math.random() * 0.6).toFixed(2);
    }
  });
  const release = () => { $('#k-l').classList.remove('on'); $('#k-r').classList.remove('on'); };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  /* ---------- live numbers ---------- */
  let x = 26.8, z = 5.6, speed = 0;
  const setText = (id, text) => { const el = $(id); if (el && el.textContent !== text) el.textContent = text; };

  setInterval(() => {
    const now = performance.now();
    clicks.l = clicks.l.filter((t) => now - t <= 1000);
    clicks.r = clicks.r.filter((t) => now - t <= 1000);
    setText('#h-cps', `CPS: ${clicks.l.length} | ${clicks.r.length}`);
    setText('#k-l-n', `${clicks.l.length} CPS`);
    setText('#k-r-n', `${clicks.r.length} CPS`);
  }, 100);

  setInterval(() => {
    const dz = (down.has('KeyS') ? 1 : 0) - (down.has('KeyW') ? 1 : 0);
    const dx = (down.has('KeyD') ? 1 : 0) - (down.has('KeyA') ? 1 : 0);
    const moving = dx !== 0 || dz !== 0;
    speed += ((moving ? 4.3 : 0) - speed) * 0.3;
    if (speed < 0.01) speed = 0;
    const n = Math.hypot(dx, dz) || 1;
    x += (dx / n) * speed * 0.05;
    z += (dz / n) * speed * 0.05;
    setText('#h-xyz', `XYZ: ${x.toFixed(1)} / 64.0 / ${z.toFixed(1)}`);
    setText('#h-speed', `Speed: ${speed.toFixed(2)} b/s`);
    if (attack < 1) attack = Math.min(1, attack + 0.08);
    setText('#h-attack', `Attack: ${Math.round(attack * 100)}%`);
  }, 50);

  setInterval(() => setText('#h-fps', `${138 + Math.floor(Math.random() * 15)} FPS`), 700);
  setInterval(() => setText('#h-ping', `Ping: ${12 + Math.floor(Math.random() * 5)} ms`), 2000);
  const clock = () => setText('#h-clock', new Date().toLocaleTimeString('en-US'));
  clock(); setInterval(clock, 1000);

  /* ---------- potion timers ---------- */
  const effects = [
    { n: 'Speed II', start: 62, left: 62, good: true },
    { n: 'Strength I', start: 95, left: 95, good: true },
    { n: 'Slowness', start: 38, left: 38, good: false }
  ];
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const paintPotions = () => {
    $('#h-potions').innerHTML = effects
      .map((e) => `<div class="${e.good ? 'eff-good' : 'eff-bad'}">${e.n} ${fmt(e.left)}</div>`).join('');
  };
  paintPotions();
  setInterval(() => {
    effects.forEach((e) => { e.left = e.left > 0 ? e.left - 1 : e.start; });
    paintPotions();
  }, 1000);

  applyHud();
})();
