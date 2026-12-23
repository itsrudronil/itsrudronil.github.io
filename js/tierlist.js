/* Tier list page. All data comes from data/players.json, so updating the list means editing that one file. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  const TIER_RE = /^(HT|LT)([1-5])$/;
  const NAME_RE = /^[A-Za-z0-9_]{1,16}$/;
  const DEFAULT_REGIONS = ['AS', 'EU', 'NA', 'OCE', 'SA', 'AF'];

  let data = null;
  let ranks = new Map();
  const state = { mode: 'overall', q: '', region: 'all' };

  /* ---------- helpers ---------- */
  const parseTier = (t) => {
    const m = TIER_RE.exec(t || '');
    return m ? { half: m[1], n: Number(m[2]) } : null;
  };
  const points = (t) => (data.points && data.points[t]) || 0;
  const total = (p) => Object.values(p.tiers || {}).reduce((s, t) => s + points(t), 0);
  const modeName = (id) => (data.modes.find((m) => m.id === id) || { name: id }).name;

  const tierBadge = (t) => {
    const p = parseTier(t);
    if (!p) return el('span', 'dash', '-');
    const b = el('span', 'tier ' + (p.half === 'HT' ? 'ht' : 'lt'), t);
    b.dataset.n = String(p.n);
    return b;
  };

  const avatar = (name, size) => {
    const wrap = el('span', 'avatar');
    const letter = (name || '?').charAt(0).toUpperCase();
    if (NAME_RE.test(name)) {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.width = size;
      img.height = size;
      img.src = `https://mc-heads.net/avatar/${name}/${size * 2}`;
      img.addEventListener('error', () => { img.remove(); wrap.textContent = letter; });
      wrap.appendChild(img);
    } else {
      wrap.textContent = letter;
    }
    return wrap;
  };

  const computeRanks = () => {
    const sorted = [...data.players].sort((a, b) => total(b) - total(a) || a.name.localeCompare(b.name));
    ranks = new Map();
    sorted.forEach((p, i) => {
      const prev = sorted[i - 1];
      ranks.set(p, prev && total(prev) === total(p) ? ranks.get(prev) : i + 1);
    });
    return sorted;
  };

  const matches = (p) => {
    if (state.region !== 'all' && p.region !== state.region) return false;
    return !state.q || p.name.toLowerCase().includes(state.q.toLowerCase());
  };

  const playerButton = (p) => {
    const b = el('button', 'player');
    b.type = 'button';
    b.append(avatar(p.name, 32), el('span', 'nm', p.name));
    if (p.region) b.appendChild(el('span', 'region', p.region));
    b.addEventListener('click', () => openDialog(p));
    return b;
  };

  const emptyMessage = () => el('p', 'empty', 'No players match. Clear the search or choose another region.');

  /* ---------- views ---------- */
  const renderOverall = (sorted) => {
    const list = sorted.filter(matches);
    const view = $('#view');
    view.replaceChildren();
    $('#status').textContent = `Showing ${list.length} of ${data.players.length} players`;
    if (!list.length) { view.appendChild(emptyMessage()); return; }

    const ol = el('ol', 'board');
    list.forEach((p) => {
      const rank = ranks.get(p);
      const li = el('li', rank <= 3 ? 'r' + rank : '');
      li.appendChild(el('span', 'rank', String(rank)));
      li.appendChild(playerButton(p));

      const chips = el('div', 'chips');
      data.modes.forEach((m) => {
        const t = p.tiers && p.tiers[m.id];
        if (!parseTier(t)) return;
        const chip = el('span', 'chip');
        chip.append(m.name, tierBadge(t));
        chips.appendChild(chip);
      });
      li.appendChild(chips);

      const pts = el('div', 'pts', String(total(p)));
      pts.appendChild(el('small', '', 'points'));
      li.appendChild(pts);
      ol.appendChild(li);
    });
    view.appendChild(ol);
  };

  const renderMode = (modeId) => {
    const inMode = data.players.filter((p) => parseTier(p.tiers && p.tiers[modeId]));
    const list = inMode.filter(matches);
    const view = $('#view');
    view.replaceChildren();
    $('#status').textContent = `Showing ${list.length} of ${inMode.length} players in ${modeName(modeId)}`;
    if (!list.length) { view.appendChild(emptyMessage()); return; }

    const cols = el('div', 'cols');
    for (let n = 1; n <= 5; n++) {
      const col = el('section', 'col');
      col.dataset.n = String(n);
      const inTier = list.filter((p) => parseTier(p.tiers[modeId]).n === n);
      const h = el('h3', '', `Tier ${n}`);
      h.appendChild(el('small', '', String(inTier.length)));
      col.appendChild(h);

      if (!inTier.length) col.appendChild(el('p', 'empty', 'No players'));
      [['HT', 'High tier'], ['LT', 'Low tier']].forEach(([half, label]) => {
        const group = inTier
          .filter((p) => parseTier(p.tiers[modeId]).half === half)
          .sort((a, b) => a.name.localeCompare(b.name));
        if (!group.length) return;
        col.appendChild(el('h4', '', label));
        const ul = el('ul');
        group.forEach((p) => { const li = el('li'); li.appendChild(playerButton(p)); ul.appendChild(li); });
        col.appendChild(ul);
      });
      cols.appendChild(col);
    }
    view.appendChild(cols);
  };

  const render = () => {
    const sorted = computeRanks();
    if (state.mode === 'overall') renderOverall(sorted);
    else renderMode(state.mode);
  };

  /* ---------- tabs, filters, hash ---------- */
  const renderTabs = () => {
    const tabs = $('#tabs');
    tabs.replaceChildren();
    [{ id: 'overall', name: 'Overall' }, ...data.modes].forEach((m) => {
      const b = el('button', '', m.name);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(m.id === state.mode));
      b.addEventListener('click', () => { location.hash = m.id; });
      tabs.appendChild(b);
    });
  };

  const readHash = () => {
    const id = decodeURIComponent(location.hash.replace('#', ''));
    state.mode = id === 'overall' || data.modes.some((m) => m.id === id) ? id : 'overall';
    renderTabs();
    render();
  };

  const setupFilters = () => {
    const regions = [...new Set(data.players.map((p) => p.region).filter(Boolean))].sort();
    const sel = $('#region');
    regions.forEach((r) => { const o = el('option', '', r); o.value = r; sel.appendChild(o); });
    sel.addEventListener('change', () => { state.region = sel.value; render(); });
    $('#search').addEventListener('input', (e) => { state.q = e.target.value.trim(); render(); });
  };

  /* ---------- player dialog ---------- */
  const dlg = $('#dlg');
  const openDialog = (p) => {
    $('#dlg-avatar').replaceWith(Object.assign(avatar(p.name, 64), { id: 'dlg-avatar' }));
    $('#dlg-name').textContent = p.name;
    $('#dlg-sub').textContent = `${p.region ? p.region + ' region. ' : ''}Rank ${ranks.get(p)} with ${total(p)} points`;
    const body = $('#dlg-body');
    body.replaceChildren();
    data.modes.forEach((m) => {
      const row = el('div', 'row');
      row.appendChild(el('span', '', m.name));
      row.appendChild(tierBadge(p.tiers && p.tiers[m.id]));
      body.appendChild(row);
    });
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  };
  $('#dlg-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  /* ---------- staff tool ---------- */
  const setupTool = () => {
    const regionSel = $('#t-region');
    const regions = [...new Set([...DEFAULT_REGIONS, ...data.players.map((p) => p.region).filter(Boolean)])];
    regions.forEach((r) => { const o = el('option', '', r); o.value = r; regionSel.appendChild(o); });

    const box = $('#t-modes');
    const tiers = ['HT1', 'LT1', 'HT2', 'LT2', 'HT3', 'LT3', 'HT4', 'LT4', 'HT5', 'LT5'];
    data.modes.forEach((m) => {
      const label = el('label', '', m.name);
      const s = document.createElement('select');
      s.dataset.mode = m.id;
      const none = el('option', '', 'Not tested'); none.value = ''; s.appendChild(none);
      tiers.forEach((t) => { const o = el('option', '', t); o.value = t; s.appendChild(o); });
      s.addEventListener('change', update);
      label.appendChild(s);
      box.appendChild(label);
    });
    $('#t-name').addEventListener('input', update);
    regionSel.addEventListener('change', update);

    $('#t-copy').addEventListener('click', async () => {
      const text = $('#t-out').textContent;
      const btn = $('#t-copy');
      try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; }
      catch { btn.textContent = 'Select and copy the text below'; }
      setTimeout(() => { btn.textContent = 'Copy JSON entry'; }, 2000);
    });
  };

  const update = () => {
    const name = $('#t-name').value.trim();
    const out = $('#t-out');
    if (!NAME_RE.test(name)) { out.textContent = 'Enter a valid username (letters, numbers and underscores, up to 16 characters).'; return; }
    const tiers = {};
    document.querySelectorAll('#t-modes select').forEach((s) => { if (s.value) tiers[s.dataset.mode] = s.value; });
    out.textContent = JSON.stringify({ name, region: $('#t-region').value, tiers }, null, 2) + ',';
  };

  /* ---------- start ---------- */
  fetch('data/players.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((json) => {
      data = json;
      data.players = data.players || [];
      $('#demo-notice').hidden = !data.demo;
      setupFilters();
      setupTool();
      readHash();
      window.addEventListener('hashchange', readHash);
    })
    .catch(() => {
      $('#view').replaceChildren(el('p', 'notice',
        'Could not load data/players.json. If you opened this page straight from your computer, publish the site or run a local web server instead. Also check that the file is valid JSON.'));
    });
})();
