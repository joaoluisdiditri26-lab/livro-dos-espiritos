// Cepa — as obras básicas de Allan Kardec. Estante, leitura, busca, favoritas, marcador e aulas.
{
const $ = s => document.querySelector(s);
const ev = n => { try { window.ev && window.ev(n); } catch (_) {} };
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nc = c => { const n = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); return n.length === 1 ? n : c.toLowerCase(); };
const norm = s => s.split('').map(nc).join('');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STAR = '<svg viewBox="0 0 20 20"><path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.7l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z"/></svg>';
const RIB = '<svg viewBox="0 0 12 17"><path d="M1 1h10v15l-5-4-5 4z"/></svg>';

const BOOKS = [
  {id:'le',  titulo:'O Livro dos Espíritos', sigla:'LE', ano:1857, cor:'#7a1c3a', info:'1.019 questões', nav:'num', lbl:'questão'},
  {id:'lm',  titulo:'O Livro dos Médiuns', sigla:'LM', ano:1861, cor:'#1f5560', info:'350 itens', nav:'num', lbl:'item'},
  {id:'ese', titulo:'O Evangelho segundo o Espiritismo', sigla:'ESE', ano:1864, cor:'#9a6a12', info:'28 capítulos', nav:'cap', lbl:'item'},
  {id:'ci',  titulo:'O Céu e o Inferno', sigla:'CI', ano:1865, cor:'#283a6b', info:'2 partes', nav:'cap', lbl:'item'},
  {id:'gen', titulo:'A Gênese', sigla:'Gên', ano:1868, cor:'#3f6b26', info:'18 capítulos', nav:'cap', lbl:'item'}
];
const BK = Object.fromEntries(BOOKS.map(b => [b.id, b]));
const LIB = {}; const LOADING = {};
const UNIT = new Map(); // chave -> {b, i}

function loadBook(id) {
  if (LIB[id]) return Promise.resolve(LIB[id]);
  if (LOADING[id]) return LOADING[id];
  return LOADING[id] = fetch('livros/' + id + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
    d.itens.forEach((it, i) => {
      it.i = i; it.b0 = id;
      const cap = d.caps[it.c] || {};
      it._t = norm([cap.t, it.s, it.ss].filter(Boolean).join(' '));
      it._h = norm(it.b[0] ? it.b[0][1] : '');
      it._x = norm(it.b.map(x => x[1]).join(' '));
      UNIT.set(it.k, {b: id, i});
    });
    LIB[id] = d; return d;
  });
}
const loadAll = () => Promise.all(BOOKS.map(b => loadBook(b.id)));
const unitOf = k => { const u = UNIT.get(k); return u ? LIB[u.b].itens[u.i] : null; };
const bookOfKey = k => String(k).split(':')[0];

/* ---------- estado salvo (com migração da versão só com O Livro dos Espíritos) ---------- */
const lsJ = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };
const lsW = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
const okKey = k => typeof k === 'string' && /^(le|lm|ese|ci|gen):/.test(k);
const fromOldN = n => (n >= 1 && n <= 1019) ? 'le:' + n : null;
function migFav(a) { return (Array.isArray(a) ? a : []).map(x => x && (okKey(x.k) ? {k: x.k, t: +x.t || 0} : fromOldN(+x.n) ? {k: fromOldN(+x.n), t: +x.t || 0} : null)).filter(Boolean); }
function migRem(o) { const r = {}; for (const k in (o || {})) { const kk = okKey(k) ? k : fromOldN(+k); if (kk) r[kk] = +o[k] || 0; } return r; }
function migAulas(a) {
  return (Array.isArray(a) ? a : []).filter(x => x && x.id && Array.isArray(x.momentos)).map(x => ({...x, momentos: x.momentos.map(m => ({...m, questoes: (m.questoes || []).map(q => okKey(q.k) ? q : fromOldN(+q.n) ? {k: fromOldN(+q.n), porque: q.porque || ''} : null).filter(Boolean)})).filter(m => m.questoes.length)}));
}
let mark = (() => { const v = lsJ('cepa-marcador', null); if (okKey(v)) return v; try { const o = +localStorage.getItem('le-marcador'); return fromOldN(o); } catch (_) { return null; } })();
let markT = +lsJ('cepa-marcadorT', 0) || +(() => { try { return localStorage.getItem('le-marcadorT'); } catch (_) { return 0; } })() || 0;
let favs = migFav(lsJ('cepa-favoritas', null) || lsJ('le-favoritas', []));
let favRem = migRem(lsJ('cepa-favrem', null) || lsJ('le-favrem', {}));
let aulas = migAulas(lsJ('cepa-aulas', null) || lsJ('le-aulas', []));
let aulasRem = lsJ('cepa-aulasrem', null) || lsJ('le-aulasrem', {});
const SYNC = {push() {}};
function saveLocal() { lsW('cepa-marcador', mark); lsW('cepa-marcadorT', markT); lsW('cepa-favoritas', favs); lsW('cepa-favrem', favRem); lsW('cepa-aulas', aulas); lsW('cepa-aulasrem', aulasRem); }
saveLocal();
const isFav = k => favs.some(f => f.k === k);
function toggleFav(k) {
  if (isFav(k)) { favs = favs.filter(f => f.k !== k); favRem[k] = Date.now(); }
  else { favs = [{k, t: Date.now()}, ...favs]; delete favRem[k]; ev('favoritou'); }
  saveLocal(); SYNC.push(); paintFavs();
}
function paintFavs() {
  document.querySelectorAll('[data-fav]').forEach(b => { const on = isFav(b.dataset.fav); b.setAttribute('aria-pressed', on); b.title = on ? 'Tirar das favoritas' : 'Favoritar'; const s = b.querySelector('span'); if (s) s.textContent = on ? 'Favorita' : 'Favoritar'; });
  document.querySelectorAll('[data-fc]').forEach(e => e.textContent = favs.length || '');
}
function setMark(k) { if (k) ev('marcou-pagina'); mark = k; markT = Date.now(); saveLocal(); SYNC.push(); paintMark(); }
function paintMark() {
  const b = $('#mk'); if (!b || !view.k) return; const on = mark === view.k;
  b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Página marcada' : 'Marcar página';
  const pg = $('.pager'); if (pg) pg.classList.toggle('marked', on);
}

/* sincronização com a conta (conta.js chama estas funções) */
function mergeList(loc, rem, key, ts, tl, tr) {
  const tomb = {...tl}; for (const k in tr) tomb[k] = Math.max(tomb[k] || 0, +tr[k] || 0);
  const m = new Map(); for (const x of [...rem, ...loc]) { const k = x[key], q = m.get(k); if (!q || ts(x) >= ts(q)) m.set(k, x); }
  return {out: [...m.values()].filter(x => !((tomb[x[key]] || 0) >= ts(x))), tomb};
}
const LDE = {
  estado: () => ({marcador2: mark || '', marcadorT2: markT, favoritas2: favs, favRem2: favRem, aulas2: aulas, aulasRem2: aulasRem}),
  setPush: f => { SYNC.push = typeof f === 'function' ? f : () => {}; },
  aplicar(d) {
    d = d || {};
    const rf = d.favoritas2 ? migFav(d.favoritas2) : migFav(d.favoritas);
    const rr = d.favRem2 ? migRem(d.favRem2) : migRem(d.favRem);
    const F = mergeList(favs, rf, 'k', x => x.t || 0, favRem, rr); favs = F.out.sort((a, b) => b.t - a.t); favRem = F.tomb;
    const ra = migAulas(d.aulas2 || d.aulas);
    const A = mergeList(aulas, ra, 'id', x => x.u || x.t || 0, aulasRem, d.aulasRem2 || d.aulasRem || {}); aulas = A.out.sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 30); aulasRem = A.tomb;
    const rmT = d.marcadorT2 != null ? +d.marcadorT2 : +d.marcadorT || 0;
    const rm = d.marcador2 != null ? (okKey(d.marcador2) ? d.marcador2 : null) : fromOldN(+d.marcador);
    if (rmT > markT) { markT = rmT; mark = rm; }
    saveLocal(); paintFavs(); paintMark();
    if (view.name === 'home') renderHome(); if (view.name === 'favs') renderFavs(); if (view.name === 'aula') renderSaved();
    const a = JSON.stringify({m: rm || '', mt: rmT, f: rf, fr: rr, a: ra}), b = JSON.stringify({m: mark || '', mt: markT, f: favs, fr: favRem, a: aulas});
    return !d.favoritas2 || a !== b;
  }
};
window.LDE = LDE;

/* ---------- textos ---------- */
const LAB = {r: 'Resposta dos Espíritos', k: 'Comentário de Kardec'};
function blocks(it, hl = esc) {
  let firstK = true;
  return it.b.map(([t, x], i) => {
    if (t === 'pg') return `<h2 class="qt">${hl(x)}</h2>`;
    if (t === 'r') return `<div class="r${i && it.b[i - 1][0] === 'r' ? ' cont' : ''}">${i && it.b[i - 1][0] === 'r' ? '' : `<span class="lab">${LAB.r}</span>`}${hl(x)}</div>`;
    if (t === 'k') { const l = firstK ? `<span class="lab">${LAB.k}</span>` : ''; firstK = false; return `<p class="k">${l}${hl(x)}</p>`; }
    if (t === 's') return `<p class="sig">${esc(x)}</p>`;
    if (t === 'q') return `<blockquote class="qv">${hl(x)}</blockquote>`;
    return `<p class="tx">${hl(x)}</p>`;
  }).join('');
}
function crumbOf(it) {
  const d = LIB[it.b0], cap = d.caps[it.c] || {}, parte = d.partes[cap.p];
  const capTxt = cap.num ? `Cap. ${cap.num} – ${cap.t}` : cap.t;
  return [parte, capTxt, it.s, it.ss].filter(Boolean).map(esc).join(' · ');
}
function plain(it) {
  const B = BK[it.b0];
  return `${it.ref} — ${B.titulo}, Allan Kardec\n\n` + it.b.map(([t, x]) => t === 's' ? '— ' + x : x).join('\n\n');
}
function numLabel(it) { return it.n || '•'; }
function card(it, hl = esc, mini = false) {
  const B = BK[it.b0];
  return `<article class="item${mini ? ' mini' : ''}" style="--bc:${B.cor}">
    <div class="num">${esc(numLabel(it))}${mini || !it.n ? '' : `<small>${B.lbl}</small>`}</div>
    <div>${mini ? `<button class="star" data-fav="${esc(it.k)}" aria-pressed="${isFav(it.k)}">${STAR}</button>` : ''}
      <p class="crumb">${mini ? `<span class="tag" style="background:${B.cor}">${B.sigla}</span><a href="#ler/${encodeURIComponent(it.k)}" class="refl">${esc(it.ref)}</a> · ` : ''}${crumbOf(it)}</p>
      ${blocks(it, hl)}
    </div></article>`;
}

/* ---------- vistas ---------- */
const out = $('#out');
let view = {name: 'home'};
function setHeader(book) {
  const h = $('#hdr'); const B = book ? BK[book] : null;
  h.style.setProperty('--hc', B ? B.cor : '#6e1834');
  document.querySelector('meta[name=theme-color]').setAttribute('content', B ? B.cor : '#6e1834');
  $('#brand').hidden = !!B; $('#bookhead').hidden = !B;
  if (B) { $('#bt').textContent = B.titulo; $('#bsub').textContent = `Allan Kardec · ${B.ano} · tradução de ${B.id === 'ci' ? 'Manuel Quintão' : 'Guillon Ribeiro'}`; }
  $('#tabs').hidden = !B;
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === view.tab));
  const q = $('#q');
  q.placeholder = !B ? 'Buscar em todos os livros…' : view.tab === 'busca' ? 'Buscar neste livro…' : B.nav === 'num' ? `Número d${B.lbl === 'questão' ? 'a questão' : 'o item'} (1 a ${B.id === 'le' ? 1019 : 350})` : 'Capítulo e item (ex.: 10 4)';
  q.inputMode = B && view.tab === 'ler' && B.nav === 'num' ? 'numeric' : 'text';
}
function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  let m;
  if (!h || h === 'estante') return showHome();
  if ((m = h.match(/^q(\d+)$/))) return openUnit('le:' + m[1]);
  if ((m = h.match(/^ler\/(.+)$/))) return openUnit(m[1]);
  if ((m = h.match(/^livro\/(\w+)$/)) && BK[m[1]]) return showIndex(m[1]);
  if ((m = h.match(/^busca\/(\w+|todos)\/(.*)$/))) return showSearch(m[2], m[1] === 'todos' ? '' : m[1]);
  if (h === 'favoritas') return showFavs();
  if (h === 'aula') return showAula();
  showHome();
}
addEventListener('hashchange', route);

function showHome() {
  view = {name: 'home'}; setHeader(null); $('#q').value = ''; renderHome(); scrollTo(0, 0);
}
function renderHome() {
  const m = mark ? (unitOf(mark) || null) : null;
  const mb = mark ? BK[bookOfKey(mark)] : null;
  out.innerHTML = `
  ${mark && mb ? `<a class="cont" href="#ler/${encodeURIComponent(mark)}" style="--bc:${mb.cor}"><span class="bk"></span><span><small>Continuar de onde parou</small><b>${esc(mb.titulo)} · <span id="mref">${m ? esc(m.ref.replace(/^[^,]+,\s*/, '')) : '…'}</span></b></span></a>` : ''}
  <h2 class="shh">Estante</h2>
  <div class="shelf">${BOOKS.map((b, i) => `<a class="book${i === 0 ? ' wide' : ''}" href="#livro/${b.id}" style="background:${b.cor}"><span class="t">${esc(b.titulo)}</span><span class="m">${b.ano} · ${esc(b.info)}</span></a>`).join('')}</div>
  <h2 class="shh">Meus estudos</h2>
  <div class="studies"><a class="st" href="#favoritas">${STAR}<span>Favoritas</span><b data-fc>${favs.length || ''}</b></a><a class="st" href="#aula"><svg viewBox="0 0 20 20"><path d="M3 4h14v12H3zM6 8h8M6 11h8M6 14h5"/></svg><span>Aulas</span><b>${aulas.length || ''}</b></a></div>`;
  if (mark && !m) loadBook(bookOfKey(mark)).then(() => { const e = $('#mref'), u = unitOf(mark); if (e && u) e.textContent = u.ref.replace(/^[^,]+,\s*/, ''); }).catch(() => {});
}

function loadingMsg(t) { out.innerHTML = `<p class="empty">${esc(t || 'Abrindo o livro…')}</p>`; }
function failMsg() { out.innerHTML = `<p class="empty">Não consegui abrir o livro. Confira a internet e tente de novo.</p>`; }

/* leitura de um item, com arrastar para os lados */
let busy = false;
async function openUnit(k, dir, folha) {
  const bid = bookOfKey(k); if (!BK[bid]) return showHome();
  if (!LIB[bid]) { loadingMsg(); try { await loadBook(bid); } catch (_) { return failMsg(); } }
  const it = unitOf(k); if (!it) { out.innerHTML = `<p class="empty">Não encontrei esse trecho.</p>`; return; }
  const d = LIB[bid], B = BK[bid], prev = d.itens[it.i - 1], next = d.itens[it.i + 1];
  view = {name: 'ler', book: bid, tab: 'ler', k};
  setHeader(bid);
  if (location.hash !== '#ler/' + encodeURIComponent(k)) history.replaceState(null, '', '#ler/' + encodeURIComponent(k));
  $('#q').value = '';
  const lbl = x => x ? (x.n ? (B.nav === 'cap' && x.c !== it.c ? (d.caps[x.c].num || '') + ' · ' + x.n : x.n) : '•') : '';
  out.innerHTML = `<div class="bar"><span class="refbig">${esc(it.ref)}</span><div class="btns">
      <button class="btn" id="pv"${prev ? '' : ' disabled'}>← Anterior</button><button class="btn" id="nx"${next ? '' : ' disabled'}>Próximo →</button>
      <button class="btn mk" id="mk" aria-pressed="false">${RIB}<span>Marcar página</span></button>
      <button class="btn fv" data-fav="${esc(k)}" id="fv" aria-pressed="false">${STAR}<span>Favoritar</span></button>
      <button class="btn" id="cp">Copiar</button></div></div>
    <p class="hint">Arraste para os lados para virar a página.</p>
    <div class="pager">${prev ? `<div class="peek pl">${esc(lbl(prev))}<small>anterior</small></div>` : ''}${next ? `<div class="peek pr">${esc(lbl(next))}<small>próximo</small></div>` : ''}<div class="page">${card(it)}</div></div>`;
  paintFavs(); paintMark();
  $('#pv').onclick = () => turn(-1); $('#nx').onclick = () => turn(1);
  $('#mk').onclick = () => setMark(mark === k ? null : k);
  $('#fv').onclick = () => toggleFav(k);
  $('#cp').onclick = async e => { ev('copiou'); try { await navigator.clipboard.writeText(plain(it)); e.target.textContent = 'Copiado'; } catch (_) { e.target.textContent = 'Não deu'; } setTimeout(() => e.target.textContent = 'Copiar', 1800); };
  const pg = $('.page'), pager = $('.pager'), pl = $('.pl'), pr = $('.pr');
  if (dir) {
    const top = out.getBoundingClientRect().top + scrollY - 12; if (scrollY > top) scrollTo(0, top);
    if (folha && !RM) virarFolha(pager, pg, folha, dir);
  } else scrollTo(0, 0);
  function turn(d1) {
    const tgt = d.itens[it.i + d1]; if (busy || !tgt) return; ev('virou-pagina'); busy = true;
    const ang = parseFloat((pg.style.transform.match(/rotateY\((-?[\d.]+)deg\)/) || [])[1]) || 0;
    const folha = {html: pg.innerHTML, h: pg.offsetHeight, ang, marked: pager.classList.contains('marked')};
    busy = false; openUnit(tgt.k, d1, folha);
  }
  view.turn = turn;
  let x0 = null, y0 = 0, t0 = 0, dx = 0, lock = null;
  pager.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || busy) return; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); dx = 0; lock = null; });
  pager.addEventListener('pointermove', e => {
    if (x0 === null) return; const ax = e.clientX - x0, ay = e.clientY - y0;
    if (!lock && (Math.abs(ax) > 10 || Math.abs(ay) > 10)) { lock = Math.abs(ax) > Math.abs(ay) * 1.2 ? 'x' : 'y'; if (lock === 'x') try { pager.setPointerCapture(e.pointerId); } catch (_) {} }
    if (lock !== 'x') return; dx = ax; if ((!prev && dx > 0) || (!next && dx < 0)) dx *= .25; const W = pg.offsetWidth;
    // a folha levanta pela borda oposta ao dedo
    const ang = Math.max(-75, Math.min(75, dx / W * 95));
    pg.style.transformOrigin = dx < 0 ? 'left center' : 'right center';
    pg.style.transform = RM ? `translateX(${dx}px)` : `perspective(1800px) rotateY(${ang}deg)`;
    pg.style.boxShadow = RM ? '' : `${dx < 0 ? 18 : -18}px 0 40px rgba(0,0,0,${Math.min(Math.abs(ang) / 160, .35)})`;
    if (pl) pl.style.opacity = dx > 0 ? Math.min(dx / (W * .3), 1) : 0; if (pr) pr.style.opacity = dx < 0 ? Math.min(-dx / (W * .3), 1) : 0;
  });
  const end = () => {
    if (x0 === null) return; if (lock !== 'x') { x0 = null; return; }
    const W = pg.offsetWidth, v = dx / (performance.now() - t0), d1 = dx < 0 ? 1 : -1;
    if ((Math.abs(dx) > W * .22 || (Math.abs(v) > .45 && Math.abs(dx) > 50)) && d.itens[it.i + d1]) turn(d1);
    else { const from = pg.style.transform; pg.style.transform = ''; pg.style.boxShadow = ''; if (pl) pl.style.opacity = 0; if (pr) pr.style.opacity = 0; if (!RM && from) pg.animate([{transform: from}, {transform: 'none'}], {duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)'}); }
    x0 = null;
  };
  pager.addEventListener('pointerup', end); pager.addEventListener('pointercancel', end);
}
/* a folha antiga vira por cima da página nova, como num livro */
function virarFolha(pager, pg, f, dir) {
  const sheet = document.createElement('div');
  sheet.className = 'page folha'; sheet.setAttribute('aria-hidden', 'true'); sheet.innerHTML = f.html;
  sheet.style.height = f.h + 'px';
  const sh = document.createElement('div'); sh.className = 'sombra'; sheet.append(sh);
  pager.classList.add('virando'); pager.append(sheet);
  const o = dir > 0 ? 'left center' : 'right center', fim = dir > 0 ? -100 : 100;
  sheet.style.transformOrigin = o;
  const ini = f.ang || 0, dur = 620 * (1 - Math.abs(ini) / 140);
  const a = sheet.animate([
    {transform: `perspective(1800px) rotateY(${ini}deg)`, boxShadow: '0 0 0 rgba(0,0,0,0)'},
    {transform: `perspective(1800px) rotateY(${fim * .55}deg)`, boxShadow: `${dir * 30}px 0 50px rgba(0,0,0,.28)`, offset: .55},
    {transform: `perspective(1800px) rotateY(${fim}deg)`, boxShadow: '0 0 0 rgba(0,0,0,0)'}],
    {duration: dur, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards'});
  sh.animate([{opacity: 0}, {opacity: .55}], {duration: dur, easing: 'ease-in', fill: 'forwards'});
  pg.animate([{filter: 'brightness(.82)'}, {filter: 'none'}], {duration: dur, easing: 'ease-out'});
  a.onfinish = () => { sheet.remove(); pager.classList.remove('virando'); };
}

addEventListener('keydown', e => { if (view.name !== 'ler' || document.activeElement === $('#q') || !view.turn) return; if (e.key === 'ArrowRight') view.turn(1); if (e.key === 'ArrowLeft') view.turn(-1); });

/* sumário do livro */
async function showIndex(bid) {
  view = {name: 'indice', book: bid, tab: 'indice'}; setHeader(bid); $('#q').value = '';
  if (!LIB[bid]) { loadingMsg(); try { await loadBook(bid); } catch (_) { return failMsg(); } }
  const d = LIB[bid];
  const byCap = d.caps.map(() => []); d.itens.forEach(it => byCap[it.c] && byCap[it.c].push(it));
  let html = '', lastP = -2;
  d.caps.forEach((c, ci) => {
    if (c.p !== lastP && d.partes[c.p]) html += `<h2 class="grp">${esc(d.partes[c.p])}</h2>`; lastP = c.p;
    const its = byCap[ci]; if (!its.length) return;
    const sec = []; its.forEach(it => { const t = it.s || ''; const l = sec[sec.length - 1]; if (!l || l.t !== t) sec.push({t, a: it, z: it}); else l.z = it; });
    html += `<details class="capx"${ci === 0 && bid !== 'le' ? '' : ''}><summary><b>${c.num ? 'Cap. ' + esc(c.num) + ' · ' : ''}${esc(c.t)}</b><span>${its.length} ${its.length === 1 ? 'trecho' : 'trechos'}</span></summary>
      <div class="secs">${sec.map(s => `<a href="#ler/${encodeURIComponent(s.a.k)}">${esc(s.t || (c.num ? 'Início do capítulo' : c.t))}<span>${esc(s.a.n || '')}${s.z !== s.a && s.z.n ? '–' + esc(s.z.n) : ''}</span></a>`).join('')}</div></details>`;
  });
  out.innerHTML = `<div class="bar"><span>Toque num capítulo para ver os assuntos. Digite lá em cima ${BK[bid].nav === 'num' ? 'o número' : 'o capítulo e o item'} para ir direto.</span><a class="btn" href="#ler/${encodeURIComponent(d.itens[0].k)}">Começar do início</a></div><div class="idx">${html}</div>`;
  scrollTo(0, 0);
}

/* ir direto: número (LE/LM) ou capítulo + item (ESE/CI/GEN) */
const ROMAN = n => { const r = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]; let s = ''; for (const [v, l] of r) while (n >= v) { s += l; n -= v; } return s; };
function jump(bid, v) {
  const d = LIB[bid]; if (!d) return false;
  if (BK[bid].nav === 'num') { const m = v.match(/^\s*(\d{1,4})\s*$/); if (!m) return false; const it = d.itens.find(x => x.n === String(+m[1])); if (it) { ev('busca-numero'); openUnit(it.k); return true; } out.innerHTML = `<p class="empty">Não encontrei ${BK[bid].lbl === 'questão' ? 'a questão' : 'o item'} ${esc(m[1])}.</p>`; return true; }
  const m = v.match(/^\s*(?:cap[a-z.]*\s*)?([ivxlc]+|\d{1,2})\s*[\s.,:/-]\s*(?:item\s*)?(\d{1,3})\s*$/i) || v.match(/^\s*(?:cap[a-z.]*\s*)?([ivxlc]+|\d{1,2})\s*$/i);
  if (!m) return false;
  const num = /^\d+$/.test(m[1]) ? ROMAN(+m[1]) : m[1].toUpperCase();
  const cands = d.caps.map((c, i) => ({c, i})).filter(x => x.c.num === num);
  if (!cands.length) { out.innerHTML = `<p class="empty">Não encontrei o capítulo ${esc(num)}.</p>`; return true; }
  const ci = cands[0].i, its = d.itens.filter(x => x.c === ci);
  const it = m[2] ? its.find(x => x.n === String(+m[2])) : its[0];
  if (!it) { out.innerHTML = `<p class="empty">O capítulo ${esc(num)} não tem o item ${esc(m[2])}.</p>`; return true; }
  ev('busca-numero'); openUnit(it.k); return true;
}

/* busca */
const STOP = new Set('a o e de da do das dos os as em um uma que para por com no na nos nas se ao aos sobre como mais'.split(' '));
function vars(t) { if (t.length > 4 && t.endsWith('s') && !t.endsWith('oes')) t = t.slice(0, -1); const v = [t]; let m; if ((m = t.match(/^(.{5,})c(ao|oes)$/))) v.push(m[1]); else if ((m = t.match(/^(.{3,})(ao|oes)$/))) v.push(m[1] + 'o'); if ((m = t.match(/^(.{4,})[aei]r$/))) v.push(m[1]); return v; }
function terms(v) { return norm(v).replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(t => t && !STOP.has(t)).map(vars); }
function mkHl(ts) { return s => { const n = norm(s); const mk = new Array(s.length).fill(0); ts.flat().forEach(t => { let i = n.indexOf(t); while (i > -1) { for (let j = i; j < i + t.length; j++) mk[j] = 1; i = n.indexOf(t, i + t.length); } }); let o = '', on = 0; for (let i = 0; i < s.length; i++) { if (mk[i] && !on) { o += '<mark>'; on = 1; } if (!mk[i] && on) { o += '</mark>'; on = 0; } o += esc(s[i]); } return o + (on ? '</mark>' : ''); }; }
function scoreUnits(ts, ids) {
  const res = [];
  for (const id of ids) for (const it of LIB[id].itens) {
    let sc = 0, ok = true;
    for (const vs of ts) { const has = f => vs.some(t => f.includes(t)); let s = 0; if (has(it._t)) s += 6; if (has(it._h)) s += 4; if (has(it._x)) s += 2; if (!s) { ok = false; break; } sc += s; }
    if (ok) res.push({it, sc});
  }
  return res;
}
let shown = 40, sortRel = true;
async function showSearch(v, scope) {
  v = (v || '').trim(); const ts = terms(v);
  view = {name: 'busca', book: scope || null, tab: 'busca', q: v}; setHeader(scope || null); $('#q').value = v;
  if (!ts.length) { out.innerHTML = `<p class="empty">Digite uma palavra para buscar.</p>`; return; }
  ev('busca-assunto');
  const ids = scope ? [scope] : BOOKS.map(b => b.id);
  if (ids.some(id => !LIB[id])) { loadingMsg(scope ? 'Abrindo o livro…' : 'Abrindo os 5 livros…'); try { await Promise.all(ids.map(loadBook)); } catch (_) { return failMsg(); } }
  if (view.name !== 'busca' || view.q !== v) return;
  const all = scoreUnits(ts, ids);
  view.all = all; view.filt = view.filt && ids.includes(view.filt) ? view.filt : ''; shown = 40;
  drawResults(ts);
}
function drawResults(ts) {
  const all = view.all, filt = view.filt, scope = view.book;
  const counts = {}; all.forEach(r => counts[r.it.b0] = (counts[r.it.b0] || 0) + 1);
  let list = filt ? all.filter(r => r.it.b0 === filt) : all.slice();
  const order = Object.fromEntries(BOOKS.map((b, i) => [b.id, i]));
  list.sort(sortRel ? (a, b) => b.sc - a.sc || order[a.it.b0] - order[b.it.b0] || a.it.i - b.it.i : (a, b) => order[a.it.b0] - order[b.it.b0] || a.it.i - b.it.i);
  const hl = mkHl(ts);
  out.innerHTML = `<div class="bar"><span><b class="ink">${all.length}</b> ${all.length === 1 ? 'trecho fala' : 'trechos falam'} sobre “${esc(view.q)}”</span><button class="btn" id="so">${sortRel ? 'Ordem dos livros' : 'Mais relevantes primeiro'}</button></div>
    ${scope ? `<p class="status"><a href="#busca/todos/${encodeURIComponent(view.q)}">Buscar em todos os livros</a></p>` : `<div class="filt"><button data-f="" aria-pressed="${!filt}">Todos · ${all.length}</button>${BOOKS.filter(b => counts[b.id]).map(b => `<button data-f="${b.id}" aria-pressed="${filt === b.id}" style="--bc:${b.cor}">${b.sigla} · ${counts[b.id]}</button>`).join('')}</div>`}
    <div class="res">${list.length ? list.slice(0, shown).map(r => card(r.it, hl, true)).join('') : `<p class="empty">Nada encontrado. Tente uma palavra mais simples, como “perdão” em vez de “perdoar os outros”.</p>`}</div>
    ${list.length > shown ? `<p><button class="btn" id="more">Mostrar mais ${Math.min(40, list.length - shown)} de ${list.length - shown}</button></p>` : ''}`;
  out.querySelectorAll('.filt button').forEach(b => b.onclick = () => { view.filt = b.dataset.f; shown = 40; drawResults(ts); });
  $('#so').onclick = () => { sortRel = !sortRel; drawResults(ts); };
  const mo = $('#more'); if (mo) mo.onclick = () => { shown += 40; const y = scrollY; drawResults(ts); scrollTo(0, y); };
  paintFavs();
}
out.addEventListener('click', e => {
  const b = e.target.closest('.star[data-fav]'); if (!b) return;
  const k = b.dataset.fav; toggleFav(k);
  if (view.name === 'favs' && !isFav(k)) renderFavs();
});

/* favoritas */
let favOrder = 'rec';
async function showFavs() {
  view = {name: 'favs'}; setHeader(null); $('#q').value = '';
  const need = [...new Set(favs.map(f => bookOfKey(f.k)))].filter(id => BK[id] && !LIB[id]);
  if (need.length) { loadingMsg('Abrindo suas favoritas…'); try { await Promise.all(need.map(loadBook)); } catch (_) {} }
  renderFavs(); scrollTo(0, 0);
}
function renderFavs() {
  const order = Object.fromEntries(BOOKS.map((b, i) => [b.id, i]));
  const list = favs.map(f => ({f, it: unitOf(f.k)})).filter(x => x.it).sort(favOrder === 'rec' ? (a, b) => b.f.t - a.f.t : (a, b) => order[a.it.b0] - order[b.it.b0] || a.it.i - b.it.i);
  out.innerHTML = list.length ? `<div class="bar"><span><b class="ink">${list.length}</b> ${list.length === 1 ? 'favorita' : 'favoritas'}</span><div class="btns"><button class="btn" id="fo">${favOrder === 'rec' ? 'Ordem dos livros' : 'Mais recentes primeiro'}</button><button class="btn" id="fcp">Copiar todas</button></div></div><div class="res">${list.map(x => card(x.it, esc, true)).join('')}</div>`
    : `<div class="empty"><p class="big">Nenhuma favorita ainda</p><p>Abra um trecho de qualquer livro e toque em “Favoritar”. Ele aparece aqui.</p></div>`;
  const fo = $('#fo'); if (fo) fo.onclick = () => { favOrder = favOrder === 'rec' ? 'livro' : 'rec'; renderFavs(); };
  const fcp = $('#fcp'); if (fcp) fcp.onclick = async e => { ev('copiou'); try { await navigator.clipboard.writeText(list.map(x => plain(x.it)).join('\n\n———\n\n')); e.target.textContent = 'Copiado'; } catch (_) { e.target.textContent = 'Não deu'; } setTimeout(() => e.target.textContent = 'Copiar todas', 1800); };
}

/* aulas */
const STOP2 = new Set('para pelo pela pelos pelas como mais quando onde isso esse essa este esta estes estas esses essas aquele aquela muito muita sobre depois antes entre tambem porque ainda seus suas pode podem fazer cada todo toda todos todas qual quais tema aula vamos ser sera sao estao tem temos nossa nosso nossas nossos voce voces eles elas dele dela fala falar falamos atividade crianca criancas perguntar historia abertura fechamento conversa momento agora entao assim tudo nada outro outra outros outras alguns algumas mesmo mesma seja ter tinha foram feito'.split(' '));
let aula = null, draft = {r: '', k: '8', scope: ''};
const st = t => { const e = $('#st'); if (e) e.textContent = t; };
function storeAulas() { saveLocal(); SYNC.push(); }
function candidatos(r, ids, lim) {
  const tf = new Map(); norm(r).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 4 && !STOP2.has(w) && !STOP.has(w)).forEach(w => tf.set(w, (tf.get(w) || 0) + 1));
  const pool = ids.flatMap(id => LIB[id].itens); const N = pool.length;
  const tl = [...tf.entries()].map(([w, c]) => { const vs = vars(w); let df = 0; for (const it of pool) if (vs.some(t => it._x.includes(t))) df++; return {vs, df, w: df ? Math.min(c, 3) * Math.log(N / df) : 0}; }).filter(x => x.w > 0 && x.df < N * .25).sort((a, b) => b.w - a.w).slice(0, 40);
  const sc = []; for (const it of pool) { let s = 0; for (const {vs, w} of tl) { const has = f => vs.some(t => f.includes(t)); let x = 0; if (has(it._t)) x += 1.5; if (has(it._h)) x += 2; if (has(it._x)) x += 1; s += x * w; } if (s > 0) sc.push({it, s: s / Math.sqrt(1 + it._x.length / 1500)}); }
  return sc.sort((a, b) => b.s - a.s).slice(0, lim).map(x => x.it);
}
function showAula() {
  view = {name: 'aula'}; setHeader(null); $('#q').value = '';
  out.innerHTML = `<div class="aula-f"><div><h2 class="qt">Montar uma aula</h2><p class="status">Cole o roteiro ou os objetivos da aula. O app procura nos livros os trechos ligados às palavras do roteiro, com a fonte de cada um, para você revisar, tirar o que não servir e salvar.</p><textarea id="rt" placeholder="Ex.: Tema: o perdão. Abertura com a história do filho pródigo. Depois, conversa sobre por que é difícil perdoar. Fechamento com uma prece.">${esc(draft.r)}</textarea></div>
  <div class="side"><label>Buscar em<select id="sc"><option value="">Todos os livros</option>${BOOKS.map(b => `<option value="${b.id}"${draft.scope === b.id ? ' selected' : ''}>${esc(b.titulo)}</option>`).join('')}</select></label><label>Quantos trechos, mais ou menos<select id="qn">${['5','8','12'].map(k => `<option${k === draft.k ? ' selected' : ''}>${k}</option>`).join('')}</select></label><button class="cta" id="go">Buscar trechos</button><p class="status" id="st" aria-live="polite"></p></div></div><div id="ar"></div><div id="sv"></div>`;
  const rt = $('#rt'); rt.oninput = () => { draft.r = rt.value; }; $('#qn').onchange = e => draft.k = e.target.value; $('#sc').onchange = e => draft.scope = e.target.value;
  $('#go').onclick = montar; renderAula(); renderSaved(); scrollTo(0, 0);
}
async function montar() {
  const r = draft.r.trim(); if (r.length < 20) { st('Escreva um pouco mais do roteiro para eu ter o que analisar.'); return; }
  ev('montou-aula'); const ids = draft.scope ? [draft.scope] : BOOKS.map(b => b.id);
  st('Procurando nos livros…'); const g = $('#go'); if (g) g.disabled = true;
  try { await Promise.all(ids.map(loadBook)); } catch (_) { st('Não consegui abrir os livros. Confira a internet.'); if (g) g.disabled = false; return; }
  const order = Object.fromEntries(BOOKS.map((b, i) => [b.id, i]));
  const its = candidatos(r, ids, +draft.k).sort((a, b) => order[a.b0] - order[b.b0] || a.i - b.i);
  aula = {titulo: (r.split('\n')[0].replace(/^\s*(tema|objetivo)s?\s*:\s*/i, '').split(/[.!?]/)[0].trim().slice(0, 70)) || 'Aula', roteiro: r, momentos: [{nome: 'Trechos ligados ao roteiro', questoes: its.map(it => ({k: it.k, porque: ''}))}]};
  st(its.length ? '' : 'Não achei trechos com essas palavras. Tente descrever o tema com outras palavras.'); if (g) g.disabled = false;
  renderAula(); const ar = $('#ar'); if (ar && its.length) ar.scrollIntoView({behavior: RM ? 'auto' : 'smooth'});
}
function aulaTexto(a) { return `${a.titulo}\n\n` + a.momentos.map(m => m.questoes.map(x => { const it = unitOf(x.k); return it ? plain(it) + (x.porque ? `\n\nComo usar: ${x.porque}` : '') : ''; }).filter(Boolean).join('\n\n———\n\n')).join('\n\n'); }
function syncSaved() { if (aula && aula.id) { aula.u = Date.now(); aulas = aulas.map(a => a.id === aula.id ? aula : a); storeAulas(); renderSaved(); } }
async function renderAula() {
  const ar = $('#ar'); if (!ar) return; if (!aula) { ar.innerHTML = ''; return; }
  const need = [...new Set(aula.momentos.flatMap(m => m.questoes.map(q => bookOfKey(q.k))))].filter(id => BK[id] && !LIB[id]);
  if (need.length) { try { await Promise.all(need.map(loadBook)); } catch (_) {} }
  const tot = aula.momentos.reduce((s, m) => s + m.questoes.length, 0);
  ar.innerHTML = `<div class="bar abar"><span><b class="atit">${esc(aula.titulo)}</b><br>${tot} ${tot === 1 ? 'trecho' : 'trechos'}</span><div class="btns"><button class="btn" id="acp">Copiar aula</button><button class="btn" id="afv">Favoritar todos</button><button class="btn" id="asv">${aula.id ? 'Salva' : 'Salvar aula'}</button></div></div>` +
    aula.momentos.map((m, mi) => `<h2 class="mom">${esc(m.nome)}</h2>${m.questoes.map((x, qi) => { const it = unitOf(x.k); return it ? `<div class="lsn res">${x.porque ? `<p class="why"><b>Como usar:</b> ${esc(x.porque)}</p>` : ''}${card(it, esc, true)}<button class="rm" data-rm="${mi}-${qi}">Tirar da aula</button></div>` : ''; }).join('')}`).join('');
  ar.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const [mi, qi] = b.dataset.rm.split('-').map(Number); aula.momentos[mi].questoes.splice(qi, 1); aula.momentos = aula.momentos.filter(m => m.questoes.length); syncSaved(); renderAula(); });
  $('#acp').onclick = async e => { ev('copiou'); try { await navigator.clipboard.writeText(aulaTexto(aula)); e.target.textContent = 'Copiada'; } catch (_) { e.target.textContent = 'Não deu'; } setTimeout(() => e.target.textContent = 'Copiar aula', 1800); };
  $('#afv').onclick = e => { aula.momentos.forEach(m => m.questoes.forEach(x => { if (!isFav(x.k)) toggleFav(x.k); })); e.target.textContent = 'Favoritados'; };
  $('#asv').onclick = () => { if (aula.id) return; ev('salvou-aula'); aula.id = Date.now().toString(36); aula.t = Date.now(); aula.u = aula.t; aulas = [aula, ...aulas].slice(0, 30); storeAulas(); renderAula(); renderSaved(); };
  paintFavs();
}
function renderSaved() {
  const sv = $('#sv'); if (!sv) return; if (!aulas.length) { sv.innerHTML = ''; return; }
  sv.innerHTML = `<h2 class="grp">Aulas salvas</h2>` + aulas.map(a => `<div class="svrow"><div><b>${esc(a.titulo)}</b><span>${esc(new Date(a.t).toLocaleDateString('pt-BR'))} · ${a.momentos.reduce((s, m) => s + m.questoes.length, 0)} trechos</span></div><div class="btns"><button class="btn" data-op="${esc(a.id)}">Abrir</button><button class="btn" data-del="${esc(a.id)}">Apagar</button></div></div>`).join('');
  sv.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { const a = aulas.find(x => x.id === b.dataset.op); if (!a) return; aula = a; draft.r = a.roteiro || ''; showAula(); const ar = $('#ar'); if (ar) ar.scrollIntoView(); });
  sv.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmar'; setTimeout(() => { b.dataset.ok = ''; b.textContent = 'Apagar'; }, 3000); return; } aulasRem[b.dataset.del] = Date.now(); aulas = aulas.filter(x => x.id !== b.dataset.del); if (aula && aula.id === b.dataset.del) aula = {...aula, id: undefined}; storeAulas(); renderSaved(); renderAula(); });
}

/* cabeçalho: busca, abas, voltar */
$('#f').onsubmit = async e => {
  e.preventDefault(); const v = $('#q').value.trim(); if (!v) return;
  const bid = view.book;
  if (bid && view.tab !== 'busca') { if (!LIB[bid]) { try { await loadBook(bid); } catch (_) { return failMsg(); } } if (jump(bid, v)) return; }
  go('#busca/' + (bid || 'todos') + '/' + encodeURIComponent(v));
};
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
  const bid = view.book; if (!bid) return;
  if (b.dataset.t === 'ler') { const k = mark && bookOfKey(mark) === bid ? mark : null; if (k) go('#ler/' + encodeURIComponent(k)); else loadBook(bid).then(d => go('#ler/' + encodeURIComponent(d.itens[0].k))).catch(failMsg); }
  if (b.dataset.t === 'indice') go('#livro/' + bid);
  if (b.dataset.t === 'busca') { view.tab = 'busca'; setHeader(bid); $('#q').focus(); }
});

/* tamanho da letra */
{
  const aa = $('#aa'), box = $('#sizes');
  const cur = () => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--fs')) || 20;
  const paint = () => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.fs === cur()));
  aa.onclick = () => { box.hidden = !box.hidden; aa.setAttribute('aria-expanded', !box.hidden); paint(); };
  box.querySelectorAll('button').forEach(b => b.onclick = () => { document.documentElement.style.setProperty('--fs', b.dataset.fs + 'px'); try { localStorage.setItem('cepa-fonte', b.dataset.fs); } catch (_) {} paint(); ev('mudou-letra'); });
}

/* instalar o app */
{
  let dp = null; const ib = $('#inst'), im = $('#instmsg'); const say = t => { im.textContent = t; im.hidden = false; };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); dp = e; ib.hidden = false; });
  ib.onclick = async () => { if (!dp) return; dp.prompt(); let ok = false; try { ok = (await dp.userChoice).outcome === 'accepted'; } catch (_) {} if (ok) ev('instalou'); dp = null; ib.hidden = true; say(ok ? 'Instalando… Em alguns segundos o ícone “Cepa” aparece na tela inicial ou na lista de apps.' : 'Instalação cancelada. Para instalar depois, use o menu ⋮ do navegador e toque em “Instalar app”.'); };
  addEventListener('appinstalled', () => { ev('instalou'); ib.hidden = true; say('App instalado! Procure o ícone “Cepa” na tela inicial ou na lista de apps.'); });
  if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

route();
if (mark) loadBook(bookOfKey(mark)).catch(() => {});
}
