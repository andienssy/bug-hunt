/* Bug Hunt: UI. The mock booking page below contains eight deliberate bugs (see src/scoring.js). */
(function () {
  'use strict';
  const G = window.BugHunt;
  const $ = (id) => document.getElementById(id);
  const PRICE = 50000;
  const VOUCHERS = { WELCOME20: 20000, GIFT80: 80000 };
  const TAKEN = ['A3', 'A4', 'B5', 'C1', 'C2', 'D6', 'D7'];
  const REASONS = {
    clear: 'Clear seats works as expected.',
    pay: 'The Pay button itself works. If something is wrong, look at what it lets through.',
    name: 'The name field behaves: try leaving it empty and paying.',
    logo: 'The logo is fine.', movie: 'The movie title is fine.', dates: 'The date picker behaves as designed.',
    'showtime-1230': 'That show behaves as designed.', 'showtime-1500': 'That show behaves as designed.', 'showtime-2000': 'That show behaves as designed.',
    code: 'The booking code is fine.',
  };

  let S = G.newState();
  let M = { selected: [], seatTotal: 0, discount: 0 };
  let reporting = false, timer = null, current = null, finishArmed = null, toastTimer = null;

  const fmt = (n) => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(n).toLocaleString('id-ID');
  const mmss = (s) => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  const show = (id) => { ['intro', 'game', 'results'].forEach((x) => { $(x).hidden = x !== id; }); window.scrollTo(0, 0); };

  function toast(text, kind) {
    const t = $('toast');
    t.textContent = text; t.className = 'toast ' + (kind || ''); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
  }

  /* ---------------- mock booking page (with bugs) ---------------- */
  function buildSeats() {
    const box = $('seats'); box.innerHTML = '';
    'ABCD'.split('').forEach((r) => { for (let c = 1; c <= 8; c++) {
      const id = r + c, b = document.createElement('button');
      b.type = 'button'; b.className = 'seat'; b.textContent = id; b.dataset.seat = id;
      b.setAttribute('aria-pressed', 'false');
      if (TAKEN.includes(id)) { b.disabled = true; b.setAttribute('aria-label', 'Seat ' + id + ', taken'); }
      else b.setAttribute('aria-label', 'Seat ' + id + ', available');
      box.appendChild(b);
    } });
  }
  function updateSeats() {
    document.querySelectorAll('.seat').forEach((b) => b.setAttribute('aria-pressed', M.selected.includes(b.dataset.seat) ? 'true' : 'false'));
    $('seat-sum').textContent = M.selected.length ? M.selected.join(', ') + '  \u00b7  ' + fmt(M.seatTotal) : 'No seats selected';
  }
  function go(n) {
    [1, 2, 3, 4].forEach((i) => { $('p' + i).hidden = i !== n; });
    document.querySelectorAll('#progress li').forEach((li, i) => { li.className = i + 1 === n ? 'on' : i + 1 < n ? 'done' : ''; });
    if (n === 3) renderOrder();
    $('seat-msg').textContent = ''; $('pay-msg').textContent = '';
  }
  function totals() { const sub = M.selected.length * PRICE; return { sub, total: sub - M.discount }; } // BUG: voucher is never capped at the subtotal
  function renderOrder() {
    const t = totals();
    $('o-sub').textContent = fmt(t.sub);
    $('o-disc').textContent = M.discount ? '-' + fmt(M.discount).replace('Rp ', 'Rp ') : '\u2013';
    $('o-total').textContent = fmt(t.total);
  }
  function applyVoucher(code) {
    const c = String(code || '').trim().toUpperCase(), box = $('v-msg');
    if (!VOUCHERS[c]) { box.className = 'msg'; box.textContent = 'Code not recognised.'; return; }
    M.discount = VOUCHERS[c]; $('f-code').value = c;
    box.className = 'msg ok'; box.textContent = c + ' applied.'; renderOrder();
  }
  function resetMock() {
    M = { selected: [], seatTotal: 0, discount: 0 };
    ['f-name', 'f-email', 'f-code'].forEach((i) => { $(i).value = ''; });
    $('v-msg').textContent = ''; buildSeats(); updateSeats(); go(1);
  }

  /* ---------------- report mode ---------------- */
  function setReporting(on) {
    reporting = on;
    document.body.classList.toggle('reporting', on);
    $('mode').setAttribute('aria-pressed', String(on));
    $('mode').textContent = on ? 'Report mode: on' : 'Report mode';
    document.querySelectorAll('[data-i]').forEach((el) => { if (on) el.setAttribute('tabindex', '0'); else if (!/^(BUTTON|INPUT|LABEL)$/.test(el.tagName)) el.removeAttribute('tabindex'); });
    const b = $('banner');
    if (on) { b.textContent = 'Report mode is on. Tap the part of the page that looks wrong. Press Esc to turn it off.'; b.hidden = false; }
    else b.hidden = true;
  }
  function openReport(el) {
    current = { target: el.dataset.i, label: el.dataset.label || el.dataset.i };
    $('r-target').textContent = current.label;
    $('report-form').reset(); $('r-err').textContent = '';
    $('report').showModal();
  }
  function interceptClick(e) {
    if (!reporting) return;
    const el = e.target.closest('[data-i]');
    if (!el) return;
    e.preventDefault(); e.stopPropagation(); openReport(el);
  }
  function submitReport(e) {
    e.preventDefault();
    const cat = document.querySelector('input[name=cat]:checked'), sev = document.querySelector('input[name=sev]:checked');
    if (!cat || !sev) { $('r-err').textContent = 'Choose a type and a severity so the report is useful.'; return; }
    const entry = G.submitReport(S, { target: current.target, label: current.label, category: cat.value, severity: sev.value, note: $('r-note').value });
    $('report').close(); updateHud(); renderLog(entry);
    const bug = entry.bugId && G.BUGS.find((b) => b.id === entry.bugId);
    if (entry.result === 'confirmed') toast('Confirmed: ' + bug.title + '  (+' + entry.points + ')', 'good');
    else if (entry.result === 'duplicate') toast('You already reported that one.');
    else toast('Not a bug. ' + (REASONS[current.target] || 'That part behaves as designed.') + '  (-' + G.FALSE_REPORT + ')', 'bad');
    if (G.isComplete(S)) setTimeout(finish, 1800);
  }
  function renderLog() {
    $('log-empty').hidden = S.reports.length > 0;
    $('log').innerHTML = S.reports.slice().reverse().map((r) => {
      const bug = r.bugId && G.BUGS.find((b) => b.id === r.bugId);
      const cls = r.result === 'confirmed' ? 'ok' : r.result === 'duplicate' ? 'dup' : 'no';
      const ic = r.result === 'confirmed' ? '\u2713' : r.result === 'duplicate' ? '=' : '\u00d7';
      const note = bug ? (r.result === 'duplicate' ? 'Already reported' : bug.title) : 'Not a bug';
      const pts = r.points > 0 ? '+' + r.points : r.points < 0 ? '\u2212' + Math.abs(r.points) : '0';
      return '<li><span class="ic ' + cls + '">' + ic + '</span><span>' + r.label + '<small>' + note + '</small></span><span class="pts">' + pts + '</span></li>';
    }).join('');
  }
  function updateHud() {
    $('s-found').textContent = S.found.length + '/' + G.BUGS.length;
    $('s-score').textContent = Math.max(0, S.score);
  }

  /* ---------------- flow ---------------- */
  function start() {
    S = G.newState(); S.startedAt = Date.now();
    setReporting(false); resetMock(); updateHud(); renderLog(); show('game');
    clearInterval(timer);
    timer = setInterval(() => { $('s-time').textContent = mmss(Math.round((Date.now() - S.startedAt) / 1000)); }, 1000);
    $('s-time').textContent = '00:00';
  }
  function finish() {
    clearInterval(timer); S.finishedAt = Date.now(); setReporting(false); $('toast').hidden = true;
    const sum = G.summary(S);
    $('r-rank').textContent = sum.rank + '.';
    $('r-line').textContent = 'You found ' + sum.found + ' of ' + sum.total + ' bugs in ' + mmss(sum.seconds) + ', with ' + sum.wrong + ' false ' + (sum.wrong === 1 ? 'alarm' : 'alarms') + ' and ' + sum.hintsUsed + ' ' + (sum.hintsUsed === 1 ? 'hint' : 'hints') + '.';
    $('r-score').textContent = sum.score; $('r-pct').textContent = sum.percent + '% of the maximum (' + G.maxScore() + ')';
    $('r-found').textContent = sum.found + '/' + sum.total; $('r-time').textContent = mmss(sum.seconds);
    $('r-profile').textContent = sum.profile; $('r-extra').textContent = 'your strongest trait';
    $('traits').innerHTML = [['Thoroughness', 'Found how many of the bugs', sum.traits.thoroughness], ['Precision', 'Reports that were real bugs', sum.traits.precision], ['Reporting', 'Right type, severity and detail', sum.traits.reporting]]
      .map((t) => '<div class="trait"><div><span>' + t[0] + ' <small>' + t[1] + '</small></span><b>' + t[2] + '%</b></div><i style="--w:' + t[2] + '%"></i></div>').join('');
    $('reveal').innerHTML = G.BUGS.map((b) => {
      const got = S.found.includes(b.id);
      return '<article class="bug' + (got ? '' : ' missed') + '"><h3>' + b.title + ' <span class="pill">' + b.severity + '</span> <span class="pill ' + (got ? 'fnd' : 'miss') + '">' + (got ? 'You found it' : 'Missed') + '</span></h3>' +
        '<dl><dt>What was wrong</dt><dd>' + b.what + '</dd><dt>How to find it</dt><dd>' + b.how + '</dd><dt>Why it matters</dt><dd>' + b.why + '</dd></dl></article>';
    }).join('');
    show('results');
  }

  /* ---------------- wiring ---------------- */
  function init() {
    $('opt-cat').innerHTML = G.CATEGORIES.map((c) => '<label><input type="radio" name="cat" value="' + c + '"><span>' + c + '</span></label>').join('');
    $('opt-sev').innerHTML = G.SEVERITIES.map((c) => '<label><input type="radio" name="sev" value="' + c + '"><span>' + c + '</span></label>').join('');
    $('start').addEventListener('click', start);
    $('again2').addEventListener('click', start);
    $('mode').addEventListener('click', () => setReporting(!reporting));
    $('hint').addEventListener('click', () => {
      const h = G.useHint(S);
      if (!h) { toast('No hints left: you found everything.'); return; }
      updateHud(); const b = $('banner'); b.textContent = 'Hint (\u22123 points): ' + h; b.hidden = false;
    });
    $('finish').addEventListener('click', () => {
      if (S.found.length === G.BUGS.length || finishArmed) { clearTimeout(finishArmed); finishArmed = null; $('finish').textContent = 'Finish'; finish(); return; }
      $('finish').textContent = 'Sure? Tap again';
      finishArmed = setTimeout(() => { finishArmed = null; $('finish').textContent = 'Finish'; }, 3500);
    });
    $('copy').addEventListener('click', () => {
      const s = G.summary(S);
      const text = 'I scored ' + s.score + ' on Bug Hunt (' + s.rank + '): ' + s.found + '/' + s.total + ' bugs found in ' + mmss(s.seconds) + '. Try it: ' + location.href.split('#')[0];
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Result copied.', 'good'), () => toast(text));
    });
    $('report-form').addEventListener('submit', submitReport);
    $('r-cancel').addEventListener('click', () => $('report').close());
    const app = $('app');
    app.addEventListener('click', interceptClick, true);
    app.addEventListener('keydown', (e) => {
      if (!reporting || (e.key !== 'Enter' && e.key !== ' ')) return;
      const el = e.target.closest && e.target.closest('[data-i]');
      if (el && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); openReport(el); }
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && reporting && !$('report').open) setReporting(false); });

    // mock page behaviour
    app.addEventListener('click', (e) => {
      if (reporting) return;
      const t = e.target;
      if (t.dataset.go) { go(Number(t.dataset.go)); return; } // BUG: nothing checks whether the show is sold out
      if (t.classList.contains('seat')) {
        const id = t.dataset.seat, i = M.selected.indexOf(id);
        if (i >= 0) M.selected.splice(i, 1); // BUG: the seat total is not reduced
        else if (M.selected.length >= 7) { $('seat-msg').textContent = 'Maximum 6 seats per booking.'; return; } // BUG: allows 7
        else { M.selected.push(id); M.seatTotal += PRICE; }
        if (M.selected.length < 7) $('seat-msg').textContent = '';
        updateSeats();
      }
      if (t.id === 'clear') { M.selected = []; M.seatTotal = 0; $('seat-msg').textContent = ''; updateSeats(); }
      if (t.id === 'to3') { if (!M.selected.length) $('seat-msg').textContent = 'Select at least one seat.'; else go(3); }
      if (t.id === 'apply') applyVoucher($('f-code').value);
      if (t.dataset.code) applyVoucher(t.dataset.code);
      if (t.classList.contains('chip') && t.closest('#dates')) { document.querySelectorAll('#dates .chip').forEach((c) => c.classList.toggle('on', c === t)); }
      if (t.id === 'pay') {
        const name = $('f-name').value.trim(), email = $('f-email').value.trim(), box = $('pay-msg');
        if (!name) { box.textContent = 'Please enter your name.'; return; }
        if (!email) { box.textContent = 'Please enter your email.'; return; } // BUG: only checks that it is not empty
        const tt = totals(), fee = Math.round(tt.sub * 0.05);
        $('c-seats').textContent = M.selected.join(', ');
        $('c-total').textContent = fmt(tt.total + fee); // BUG: an undisclosed 5% fee is added here
        go(4);
      }
      if (t.id === 'again') resetMock();
    });
    buildSeats(); updateSeats();
  }
  init();
})();
