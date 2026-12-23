// App-Zustand, Screens und Persistenz (localStorage).
(() => {
  const KEY = 'party-einladungsliste-v1';
  const $ = id => document.getElementById(id);

  // state.contacts: [{id, name, tel[], email[]}], state.decisions: {id: 'yes'|'no'}, state.history: [id]
  let state = load();
  let summaryTab = 'yes';

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.contacts)) return s;
    } catch { /* ignorieren */ }
    return { contacts: [], decisions: {}, history: [] };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

  // ---------- Kontakte hinzufügen ----------
  // Letzte 9 Ziffern: "0151 9876543" und "+49 151 9876543" gelten als gleich
  const normTel = t => t.replace(/\D/g, '').slice(-9);
  const keyOf = c => c.name.toLowerCase().trim() + '|' + (c.tel[0] ? normTel(c.tel[0]) : (c.email[0] || '').toLowerCase());

  function addContacts(list) {
    const known = new Set(state.contacts.map(keyOf));
    // Namen-Index, damit Kontakte nur mit Namen (z. B. aus WhatsApp Web) nicht doppelt landen
    const normName = n => n.toLowerCase().replace(/\s+/g, ' ').trim();
    const byName = new Map();
    for (const c of state.contacts) if (!byName.has(normName(c.name))) byName.set(normName(c.name), c);
    let added = 0;
    for (const raw of list) {
      const c = {
        name: (raw.name || '').trim(),
        tel: (raw.tel || []).map(t => t.trim()).filter(Boolean),
        email: (raw.email || []).map(e => e.trim()).filter(Boolean),
      };
      if (!c.name) c.name = c.tel[0] || c.email[0] || '';
      if (!c.name) continue;
      const sameName = byName.get(normName(c.name));
      const nameOnly = x => !x.tel.length && !x.email.length;
      if (sameName && nameOnly(c)) continue;             // nur Name, Person schon da
      if (sameName && nameOnly(sameName)) {               // vorhandener Eintrag nur mit Namen → Daten ergänzen
        sameName.tel = c.tel;
        sameName.email = c.email;
        known.add(keyOf(sameName));
        continue;
      }
      const k = keyOf(c);
      if (known.has(k)) continue;
      known.add(k);
      byName.set(normName(c.name), c);
      c.id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      state.contacts.push(c);
      added++;
    }
    state.contacts.sort((a, b) => a.name.localeCompare(b.name, 'de', { sensitivity: 'base' }));
    save();
    return added;
  }

  async function pickContacts() {
    try {
      const res = await navigator.contacts.select(['name', 'tel', 'email'], { multiple: true });
      const list = res.map(r => ({ name: (r.name || [])[0] || '', tel: r.tel || [], email: r.email || [] }));
      afterImport(addContacts(list), list.length);
    } catch (e) {
      $('start-msg').textContent = 'Kontaktauswahl abgebrochen oder nicht möglich.';
    }
  }

  async function importVcf(file) {
    const text = await file.text();
    const list = VCard.parse(text);
    afterImport(addContacts(list), list.length);
  }

  function afterImport(added, total) {
    if (!total) {
      $('start-msg').textContent = 'Keine Kontakte gefunden.';
      return;
    }
    const dup = total - added;
    toast(`${added} Kontakte hinzugefügt` + (dup ? ` (${dup} doppelt/übersprungen)` : ''));
    show('swipe');
  }

  // ---------- Navigation ----------
  function show(name) {
    for (const s of ['start', 'swipe', 'summary']) $('screen-' + s).hidden = s !== name;
    if (name === 'start') renderStart();
    if (name === 'swipe') renderDeck();
    if (name === 'summary') renderSummary();
  }

  function renderStart() {
    const supported = 'contacts' in navigator && 'select' in navigator.contacts;
    $('btn-picker').hidden = !supported;
    $('picker-hint').hidden = !supported;
    $('btn-resume').hidden = state.contacts.length === 0;
    if (state.contacts.length) {
      $('btn-resume').textContent = `▶ Weitermachen (${decidedCount()} / ${state.contacts.length})`;
    }
  }

  // ---------- Swipe ----------
  const decidedCount = () => state.contacts.filter(c => state.decisions[c.id]).length;
  const pending = () => state.contacts.filter(c => !state.decisions[c.id]);

  const COLORS = ['#a855f7', '#ec4899', '#f97316', '#14b8a6', '#3b82f6', '#6366f1', '#84cc16', '#e11d48'];
  function colorOf(name) {
    let h = 0;
    for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    return COLORS[h % COLORS.length];
  }
  function initials(name) {
    const parts = name.replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  const esc = s => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function cardEl(c) {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <div class="stamp yes">EINLADEN</div>
      <div class="stamp no">NEIN</div>
      <div class="avatar" style="background:${colorOf(c.name)}">${esc(initials(c.name))}</div>
      <p class="name">${esc(c.name)}</p>
      ${c.tel.map(t => `<p class="detail">📞 ${esc(t)}</p>`).join('')}
      ${c.email.map(e => `<p class="detail">✉️ ${esc(e)}</p>`).join('')}`;
    return el;
  }

  function renderDeck() {
    const deck = $('deck');
    const flying = [...deck.querySelectorAll('.card[data-gone]')];
    deck.innerHTML = '';
    const keepFlying = () => flying.forEach(f => deck.appendChild(f));
    const rest = pending();
    const total = state.contacts.length;
    const done = total - rest.length;
    $('prog-count').textContent = `${done} / ${total}`;
    $('prog-fill').style.width = total ? (done / total * 100) + '%' : '0';
    $('cnt-yes').textContent = state.contacts.filter(c => state.decisions[c.id] === 'yes').length;
    $('cnt-no').textContent = state.contacts.filter(c => state.decisions[c.id] === 'no').length;
    $('btn-undo').disabled = state.history.length === 0;
    $('btn-yes').disabled = $('btn-no').disabled = rest.length === 0;

    if (!rest.length) {
      deck.innerHTML = `<div class="done"><div class="big">🥳</div>
        <h2>Alle Kontakte durch!</h2>
        <button class="btn primary" id="done-summary">📋 Zur Zusammenfassung</button></div>`;
      $('done-summary').onclick = () => show('summary');
      keepFlying();
      return;
    }
    // Nächste Karte dahinter, aktuelle oben
    if (rest[1]) {
      const behind = cardEl(rest[1]);
      behind.classList.add('behind');
      deck.appendChild(behind);
    }
    const top = cardEl(rest[0]);
    top.dataset.id = rest[0].id;
    deck.appendChild(top);
    Swipe.attach(top, d => decide(rest[0].id, d));
    keepFlying();
  }

  function decide(id, decision) {
    state.decisions[id] = decision;
    state.history.push(id);
    save();
    renderDeck();
  }

  function decideTop(decision) {
    const top = $('deck').querySelector('.card[data-id]:not([data-gone])');
    if (top) Swipe.fling(top, decision, d => decide(top.dataset.id, d));
  }

  function undo() {
    const id = state.history.pop();
    if (!id) return;
    delete state.decisions[id];
    save();
    // Rückgängig gemachter Kontakt kommt wieder nach oben: vorne in die Reihenfolge holen
    const idx = state.contacts.findIndex(c => c.id === id);
    if (idx >= 0) {
      const [c] = state.contacts.splice(idx, 1);
      const firstPending = state.contacts.findIndex(x => !state.decisions[x.id]);
      state.contacts.splice(firstPending < 0 ? state.contacts.length : firstPending, 0, c);
      save();
    }
    renderDeck();
  }

  // ---------- Zusammenfassung ----------
  const byDecision = d => state.contacts.filter(c => state.decisions[c.id] === d);

  function renderSummary() {
    const yes = byDecision('yes'), no = byDecision('no');
    $('sum-yes').textContent = yes.length;
    $('sum-no').textContent = no.length;
    const open = pending().length;
    $('summary-open').textContent = open ? `Noch ${open} Kontakte offen – die kommen nicht in die Excel.` : '';
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === summaryTab));
    const list = summaryTab === 'yes' ? yes : no;
    const ul = $('sum-list');
    if (!list.length) {
      ul.innerHTML = '<li class="empty">Noch niemand in dieser Liste.</li>';
      return;
    }
    ul.innerHTML = list.map(c => `
      <li>
        <span class="mini" style="background:${colorOf(c.name)}">${esc(initials(c.name))}</span>
        <span class="info"><b>${esc(c.name)}</b><small>${esc(c.tel[0] || c.email[0] || '')}</small></span>
        <button class="flip" data-id="${c.id}">${summaryTab === 'yes' ? '✕ Ausladen' : '✓ Einladen'}</button>
      </li>`).join('');
  }

  function flip(id) {
    state.decisions[id] = state.decisions[id] === 'yes' ? 'no' : 'yes';
    save();
    renderSummary();
  }

  async function doExport(mode) {
    const file = Export.build(byDecision('yes'), byDecision('no'));
    if (mode === 'download') {
      Export.download(file);
      toast('Excel heruntergeladen');
    } else {
      const r = await Export.share(file);
      if (r === 'downloaded') toast('Teilen nicht verfügbar – Excel wurde heruntergeladen');
    }
  }

  // ---------- Toast ----------
  function toast(text) {
    $('start-msg').textContent = '';
    let t = document.querySelector('.toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'toast';
      Object.assign(t.style, {
        position: 'fixed', left: '50%', top: 'calc(70px + env(safe-area-inset-top))', transform: 'translateX(-50%)',
        background: 'rgba(0,0,0,.85)', color: '#fff', padding: '10px 16px', borderRadius: '12px',
        fontSize: '14px', zIndex: 99, transition: 'opacity .3s', maxWidth: '90vw', textAlign: 'center',
      });
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.style.opacity = 1;
    clearTimeout(t._h);
    t._h = setTimeout(() => (t.style.opacity = 0), 2500);
  }

  // ---------- Events ----------
  $('btn-picker').onclick = pickContacts;
  $('file-vcf').onchange = e => {
    const f = e.target.files[0];
    if (f) importVcf(f);
    e.target.value = '';
  };
  $('btn-resume').onclick = () => show('swipe');
  $('btn-yes').onclick = () => decideTop('yes');
  $('btn-no').onclick = () => decideTop('no');
  $('btn-undo').onclick = undo;
  $('btn-to-summary').onclick = () => show('summary');
  $('btn-back').onclick = () => show('swipe');
  $('btn-share').onclick = () => doExport('share');
  $('btn-download').onclick = () => doExport('download');
  document.querySelectorAll('.tab').forEach(t => (t.onclick = () => { summaryTab = t.dataset.tab; renderSummary(); }));
  $('sum-list').onclick = e => {
    const b = e.target.closest('.flip');
    if (b) flip(b.dataset.id);
  };
  $('btn-menu').onclick = () => $('menu').showModal();
  $('m-close').onclick = () => $('menu').close();
  $('m-add').onclick = () => { $('menu').close(); show('start'); };
  $('m-reset').onclick = () => {
    const b = $('m-reset');
    if (b.dataset.confirm) {
      state = { contacts: [], decisions: {}, history: [] };
      save();
      delete b.dataset.confirm;
      b.textContent = '🗑 Alles zurücksetzen';
      $('menu').close();
      show('start');
    } else {
      b.dataset.confirm = '1';
      b.textContent = '⚠ Wirklich alles löschen? Nochmal tippen';
    }
  };
  $('menu').addEventListener('close', () => {
    delete $('m-reset').dataset.confirm;
    $('m-reset').textContent = '🗑 Alles zurücksetzen';
  });
  document.addEventListener('keydown', e => {
    if ($('screen-swipe').hidden) return;
    if (e.key === 'ArrowRight') decideTop('yes');
    else if (e.key === 'ArrowLeft') decideTop('no');
    else if (e.key === 'Backspace' || (e.key === 'z' && e.ctrlKey)) undo();
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  show(state.contacts.length ? 'swipe' : 'start');
})();
