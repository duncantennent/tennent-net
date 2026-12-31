// Shared engine for the clinical score calculators (Oxford Shoulder, Oxford Instability, WOSI, DASH).
// Each page sets window.SCORE before loading this file. Item wording is not reproduced: items carry short topic labels only.
{
  const C = window.SCORE;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let n = 0;
  const groups = C.groups.map(g => ({ ...g, items: g.items.map(it => ({ label: it[0], hint: it[1] || '', labels: Array.isArray(it[2]) ? it[2] : undefined, id: 'i' + (n++) })) }));
  // Optional wording file (plain text) that the site owner can fill in: numbered questions, each followed by its answers on lines starting with "-"
  function applyWording(txt) {
    const qs = [], extra = {};
    for (const raw of txt.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#') || /^\[.*\]$/.test(line.replace(/^(\d+[.)]|[-*•])\s*/, ''))) continue;
      let m;
      if ((m = line.match(/^(INTRO|NOTE)\s*:\s*(.+)$/i))) { if (!m[2].startsWith('[')) extra[m[1].toUpperCase()] = m[2]; continue; }
      if ((m = line.match(/^\d+\s*[.)]\s*(.+)$/))) { qs.push({ q: m[1], a: [] }); continue; }
      if ((m = line.match(/^[-*•]\s*(.+)$/)) && qs.length) qs[qs.length - 1].a.push(m[1]);
    }
    if (!qs.length) return false;
    const all = groups.flatMap(g => g.items.map(it => [g, it]));
    qs.forEach((w, i) => { if (!all[i]) return; const [g, it] = all[i]; it.label = w.q; it.hint = ''; if (w.a.length) it.labels = w.a.slice(0, g.values.length); });
    const how = document.querySelector('.howto');
    if (how) how.textContent = extra.NOTE || '';
    if (extra.INTRO) groups[0].intro = extra.INTRO;
    return true;
  }

  const itemHTML = (g, it, num) => {
    const ends = g.type === 'vas' && it.hint.includes('|') ? it.hint.split('|') : null;
    const head = `<div class="q"><span class="num">${num}</span><span><b>${esc(it.label)}</b>${it.hint && !ends ? `<small>${esc(it.hint)}</small>` : ''}</span></div>`;
    if (g.type === 'vas') return `<li class="item vas${ends ? ' ends' : ''}">${head}<div class="vasin"><div class="track"><input type="range" min="0" max="100" step="1" value="0" data-for="${it.id}" aria-label="${esc(it.label)} slider"${ends ? ` aria-valuetext="0 (${esc(ends[0])}) to 100 (${esc(ends[1])})"` : ''}>${ends ? `<div class="anch"><span>${esc(ends[0])}</span><span>${esc(ends[1])}</span></div>` : ''}</div><input type="number" id="${it.id}" min="0" max="100" inputmode="numeric" placeholder="mm" aria-label="${esc(it.label)}, 0 to 100"></div></li>`;
    const lab = it.labels || g.labels || [];
    return `<li class="item${lab.length ? ' lab' : ''}">${head}<div class="seg" role="radiogroup" aria-label="Question ${num}: ${esc(it.label)}">${g.values.map((v, k) => `<label><input type="radio" name="${it.id}" value="${v}" aria-label="${v}${lab[k] ? ', ' + esc(lab[k]) : ''}"><span>${v}${lab[k] ? `<em>${esc(lab[k])}</em>` : ''}</span></label>`).join('')}</div></li>`;
  };
  let q = 0;
  const render = () => { q = 0; $('items').innerHTML = groups.map(g => {
    const start = g.restart ? 1 : null; if (g.restart) q = 0;
    return `<section class="grp${g.title ? '' : ' cont'}">${g.title ? `<h2>${esc(g.title)}</h2>` : ''}${g.intro ? `<p class="gintro">${esc(g.intro)}</p>` : ''}${g.note ? `<p class="gnote">${esc(g.note)}</p>` : ''}<ol class="items">${g.items.map(it => itemHTML(g, it, (g.prefix || '') + (++q))).join('')}</ol></section>`;
  }).join(''); };

  const value = it => {
    const r = document.querySelector(`input[name="${it.id}"]:checked`);
    if (r) return Number(r.value);
    const box = $(it.id);
    if (box && box.value !== '') { const v = Number(box.value); return v >= 0 && v <= 100 ? v : null; }
    return null;
  };
  const r1 = x => Math.round(x * 10) / 10;

  function compute() {
    const gv = groups.map(g => g.items.map(value));
    return C.compute(gv, groups);
  }
  function update() {
    const out = compute();
    $('total').firstChild.textContent = out.main ?? (out.partial ?? '–');
    $('total').style.opacity = out.main != null ? 1 : .55;
    $('fill').style.width = (out.main != null ? Math.max(0, Math.min(100, out.fill)) : 0) + '%';
    $('count').textContent = out.count;
    $('extra').innerHTML = (out.lines || []).map(l => `<li><span>${esc(l[0])}</span><b>${esc(l[1])}</b></li>`).join('');
    $('copy').disabled = out.main == null;
    $('status').textContent = out.status || '';
    if ($('miniTotal')) { $('miniTotal').textContent = out.main ?? (out.partial ?? '–'); $('miniCount').textContent = out.mini; }
    window.__last = out;
  }
  // keep each slider and its number box in step
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.type === 'range') { $(t.dataset.for).value = t.value; }
    if (t.type === 'number') { const s = document.querySelector(`input[data-for="${t.id}"]`); if (s && t.value !== '') s.value = Math.max(0, Math.min(100, Number(t.value))); }
    update();
  });
  document.addEventListener('change', update);
  $('reset').addEventListener('click', () => {
    document.querySelectorAll('#items input[type=radio]').forEach(i => i.checked = false);
    document.querySelectorAll('#items input[type=number]').forEach(i => i.value = '');
    document.querySelectorAll('#items input[type=range]').forEach(i => i.value = 0);
    $('side').value = ''; update(); $('status').textContent = 'Cleared.';
  });
  $('copy').addEventListener('click', async () => {
    const out = window.__last, d = new Date();
    const date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const side = $('side').value ? ` (${$('side').value.toLowerCase()})` : '';
    const text = `${C.name}${side}: ${out.copy} (${date}).`;
    try { await navigator.clipboard.writeText(text); $('status').textContent = 'Copied: ' + text; } catch { $('status').textContent = text; }
  });
  window.SCORE.r1 = r1;
  const go = () => { render(); update(); };
  if (C.textFile) fetch(C.textFile, { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').then(t => { if (t) applyWording(t); }).catch(() => {}).finally(go);
  else go();
}
