/* ================= Aulas: os objetivos da pessoa e as melhores referências para cada um =================
   A pessoa escreve o tema e os objetivos (ou o roteiro) do jeito dela. A Cepa separa em partes e, para cada
   parte, escolhe nas 5 obras os trechos que mais servem, dizendo para qual parte cada um serve e por quê
   (as palavras do trecho que ligam com aquele objetivo). Nada é escrito por IA: só o texto da pessoa e o de Kardec. */

const PALAVRAS_DE_AULA = new Set('aula aulas tema temas objetivo objetivos abertura fechamento atividade atividades crianca criancas jovens turma momento momentos conversa historia perguntar pergunta roteiro dinamica explicar mostrar falar sobre vamos depois antes inicio final encerramento inicial desenvolvimento minutos min estudo palestra grupo participantes levar fazer entender compreender refletir reflexao trabalhar abordar apresentar discutir'.split(' '));
let aulas = (() => { try { return JSON.parse(localStorage.getItem('pv-aulas3')) || []; } catch (_) { return []; } })();
const gravaAulas = () => { try { localStorage.setItem('pv-aulas3', JSON.stringify(aulas)); } catch (_) {} };
let aula = null, rascAula = {r: '', livro: '', n: 3};
const maiuscula = t => t ? t[0].toUpperCase() + t.slice(1) : t;
const consultaDe = txt => semAcento(txt).split(/[^a-z0-9]+/).filter(w => w && !PALAVRAS_DE_AULA.has(w)).join(' ');

/* separa o texto em tema + partes (linhas, itens ou frases) */
function separarPartes(r) {
  let txt = r.trim(), titulo = '';
  const m = txt.match(/^\s*(tema|t[ií]tulo|assunto)\s*:\s*([^\n.!?]+)[.!?]?\s*/i);
  if (m) { titulo = m[2].trim(); txt = txt.slice(m[0].length); }
  let partes = txt.split(/\n+/).map(s => s.replace(/^\s*([-–•*]|\d+[.)])\s*/, '').trim()).filter(Boolean);
  if (partes.length <= 1) partes = (partes[0] || '').split(/(?<=[.!?;])\s+/).map(s => s.trim()).filter(Boolean);
  partes = partes.map(s => s.replace(/^\s*(objetivos?|meta)\s*:\s*/i, '').trim()).filter(s => consultaDe(s).length > 2);
  if (!titulo) titulo = partes.length > 1 ? partes.shift().replace(/[.!?;]+$/, '') : (partes[0] || 'Aula').replace(/[.!?;]+$/, '');
  if (!partes.length) partes = [titulo];
  return {titulo: maiuscula(titulo.replace(/[.!?;]+$/, '')), partes: partes.slice(0, 8)};
}
/* as palavras do próprio trecho que ligam com o objetivo (o "por que" de cada referência) */
function porQue(it, destaque) {
  const set = new Set(destaque || []), vistas = new Map();
  for (const [t, x] of it.b) for (const w of x.match(/[A-Za-zÀ-ÿ]{4,}/g) || []) { const r = BuscaCepa.radical(semAcento(w)); if (set.has(r) && !vistas.has(r)) vistas.set(r, w.toLowerCase()); }
  return [...vistas.values()].slice(0, 4);
}
async function montarAula() {
  const r = rascAula.r.trim(), st = $('#st'), g = $('#go');
  if (r.length < 15) { st.textContent = 'Escreva o tema e os objetivos para eu saber o que procurar.'; st.classList.add('erro'); return; }
  st.classList.remove('erro'); g.disabled = true; g.innerHTML = '<span class="spin"></span>Procurando nas 5 obras…';
  const {titulo, partes} = separarPartes(r), usados = new Set(), out = [];
  for (const texto of partes) {
    const q = consultaDe(texto + ' ' + (partes.length > 1 ? titulo : ''));
    const res = await Motor.consultar(q, {livre: true, limite: 14, livro: rascAula.livro || undefined});
    const cand = (res.resultados || []).filter(x => !usados.has(x.k)).map(x => ({k: x.k, bid: x.livro, nivel: x.nivel}));
    await Promise.all([...new Set(cand.map(x => x.bid))].map(carregar));
    const escolhidas = cand.slice(0, rascAula.n); escolhidas.forEach(x => usados.add(x.k));
    out.push({texto, refs: escolhidas.map(x => ({...x, por: porQue(itemDe(x.bid, x.k), res.destaque)})), reserva: cand.slice(rascAula.n).map(x => ({...x, por: porQue(itemDe(x.bid, x.k), res.destaque)})), destaque: res.destaque || []});
  }
  g.disabled = false; g.textContent = 'Buscar referências';
  if (!out.some(p => p.refs.length)) { st.textContent = 'Não achei trechos ligados a esses objetivos. Tente descrever com outras palavras.'; st.classList.add('erro'); return; }
  st.textContent = '';
  aula = {titulo, roteiro: r, partes: out};
  pintarAula();
  const ar = $('#ar'); if (ar) ar.scrollIntoView({behavior: RM ? 'auto' : 'smooth', block: 'start'});
}
function salvarAulaAtual() { if (aula && aula.id) { aula.u = Date.now(); aulas = aulas.map(a => a.id === aula.id ? aula : a); gravaAulas(); pintarSalvas(); } }
const refCurta = x => { const it = itemDe(x.bid, x.k); return it ? `${BK[x.bid].sig} · ${rotulo(it)}` : x.k; };

/* ---------- tela ---------- */
async function mostrarAulas(semAnimar) {
  const desenha = () => {
    estado = {tela: 'aulas'};
    topo.className = 'band'; topo.style.removeProperty('--cor');
    topo.innerHTML = `<div class="linha"><button class="voltar" id="vt">${SVGVOLTA}Início</button></div><p class="ltit">Aulas</p><p class="lsub">As melhores referências das 5 obras para cada objetivo da sua aula</p>`;
    $('#vt').onclick = () => trocar(() => { mostrarInicio(true); scrollTo(0, 0); }, true);
    tela.className = 'band';
    tela.innerHTML = `<div class="aulas entra">
      <section class="montar" style="--i:0">
        <h2 class="sec" style="margin-top:0">Preparar uma aula</h2>
        <p class="ex-a">Escreva o tema e os objetivos (ou o roteiro) do seu jeito, um por linha se quiser. A Cepa escolhe nas obras básicas os trechos que mais servem para cada parte e mostra para que cada um serve. Como usar na aula fica com você.</p>
        <textarea id="rt" rows="7" placeholder="Ex.:\nTema: o perdão\nMostrar por que perdoar faz bem a quem perdoa\nEntender a diferença entre perdoar e esquecer\nComo lidar com quem nos ofendeu">${esc(rascAula.r)}</textarea>
        <p class="lb-t">Procurar em</p>
        <div class="chips" id="ch-l"><button data-l="" aria-pressed="${!rascAula.livro}">Todas as obras</button>${LIVROS.map(b => `<button data-l="${b.id}" style="--cor:${b.cor}" aria-pressed="${rascAula.livro === b.id}">${b.sig}</button>`).join('')}</div>
        <p class="lb-t">Referências por objetivo</p>
        <div class="chips" id="ch-n">${[2, 3, 5].map(n => `<button data-n="${n}" aria-pressed="${rascAula.n === n}">${n}</button>`).join('')}</div>
        <button class="b cta" id="go">Buscar referências</button>
        <p class="lb-msg" id="st" aria-live="polite"></p>
      </section>
      <div id="ar"></div><div id="sv"></div></div>`;
    const rt = $('#rt'); rt.oninput = () => { rascAula.r = rt.value; };
    tela.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { rascAula.livro = b.dataset.l; tela.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    tela.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { rascAula.n = +b.dataset.n; tela.querySelectorAll('[data-n]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#go').onclick = montarAula;
    pintarAula(); pintarSalvas();
    if (!semAnimar) scrollTo(0, 0);
    Motor.preparar();
  };
  if (semAnimar) desenha(); else trocar(desenha);
}
async function pintarAula() {
  const ar = $('#ar'); if (!ar) return; if (!aula) { ar.innerHTML = ''; return; }
  await Promise.all([...new Set(aula.partes.flatMap(p => p.refs.concat(p.reserva).map(x => x.bid)))].map(carregar));
  const n = aula.partes.reduce((s, p) => s + p.refs.length, 0); let ic = 0;
  ar.innerHTML = `<section class="aula-r">
    <p class="lb-t" style="margin:0">Aula</p>
    <input class="aula-tit" id="atit" value="${esc(aula.titulo)}" aria-label="Título da aula">
    <p class="aula-n">${aula.partes.length} ${aula.partes.length === 1 ? 'objetivo' : 'objetivos'} · ${n} ${n === 1 ? 'referência' : 'referências'}${aula.id ? ' · salva' : ''}</p>
    <div class="aula-ac dois"><button class="b cta" id="asv"${aula.id ? ' disabled' : ''}>${aula.id ? 'Aula salva' : 'Salvar aula'}</button><button class="b" id="acm">Enviar referências</button></div>
    ${aula.partes.map((p, pi) => `<div class="obj" style="--i:${pi}">
      <div class="obj-cab"><span class="obj-n">${pi + 1}</span><div><small>Objetivo ${pi + 1}</small><p>${esc(p.texto)}</p></div></div>
      ${p.refs.length ? p.refs.map((x, ri) => {
        const mk = marcador(p.destaque);
        return cartaoResultado({k: x.k, livro: x.bid}, ic++, mk)
          .replace('<div class="corpo">', `<p class="serve"><b>Serve para o objetivo ${pi + 1}</b>${x.por.length ? ` · fala de ${x.por.map(esc).join(', ')}` : ''}</p><div class="corpo">`)
          .replace('<div class="acoes">', `<div class="acoes"><button class="ac so-ico" data-tira="${pi}-${ri}" aria-label="Tirar da aula" title="Tirar da aula">${SVGX}</button>`).replace('Abrir no livro</button>', 'Abrir</button>');
      }).join('') : '<p class="vazio">Não achei um trecho que sirva bem para este objetivo. Tente escrever com outras palavras.</p>'}
      ${p.reserva.length ? `<button class="mais-ref" data-mais="${pi}">+ Ver outra referência para este objetivo</button>` : ''}
    </div>`).join('')}</section>`;
  ligarCartoes(ar);
  $('#atit').onchange = e => { aula.titulo = e.target.value.trim() || 'Aula'; salvarAulaAtual(); };
  $('#asv').onclick = () => { if (aula.id) return; aula.id = Date.now().toString(36); aula.t = aula.u = Date.now(); aulas = [aula, ...aulas].slice(0, 30); gravaAulas(); pintarAula(); pintarSalvas(); avisar('Aula salva. Ela fica em “Aulas salvas”.'); };
  $('#acm').onclick = async () => { const t = textoDaAula(aula); try { if (navigator.share) { await navigator.share({title: aula.titulo, text: t}); return; } } catch (e) { if (e && e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(t); avisar('Referências copiadas. É só colar onde quiser.'); } catch (_) { avisar('Não consegui enviar deste aparelho.'); } };
  ar.querySelectorAll('[data-tira]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); const [pi, ri] = b.dataset.tira.split('-').map(Number), p = aula.partes[pi], tirado = p.refs[ri], c = b.closest('.res');
    anim(c, [{opacity: 1}, {opacity: 0, transform: 'translateX(-24px)'}], {duration: 240}).then(() => {
      p.refs.splice(ri, 1); salvarAulaAtual(); pintarAula();
      avisarDesfazer('Referência tirada da aula.', () => { p.refs.splice(ri, 0, tirado); salvarAulaAtual(); pintarAula(); });
    });
  }, true));
  ar.querySelectorAll('[data-mais]').forEach(b => b.onclick = () => { const p = aula.partes[+b.dataset.mais]; const x = p.reserva.shift(); if (x) p.refs.push(x); salvarAulaAtual(); pintarAula(); });
}
const textoDaAula = a => `${a.titulo} — referências para a aula\n\n` + a.partes.map((p, i) => `Objetivo ${i + 1}: ${p.texto}\n` + (p.refs.length ? p.refs.map(x => {
  const it = itemDe(x.bid, x.k); if (!it) return ''; const pg = it.b.find(b => b[0] === 'pg'), tx = it.b.find(b => b[0] === 'r' || b[0] === 'p');
  return `\n• ${BK[x.bid].titulo}, ${rotulo(it)}${x.por.length ? ` (fala de ${x.por.join(', ')})` : ''}\n${pg ? pg[1] + '\n' : ''}${tx ? tx[1] : ''}`;
}).join('\n') : '\n(sem referência)')).join('\n\n———\n\n') + '\n\nSelecionado na Cepa · textos de Allan Kardec';
function pintarSalvas() {
  const sv = $('#sv'); if (!sv) return; if (!aulas.length) { sv.innerHTML = ''; return; }
  sv.innerHTML = `<h2 class="sec">Aulas salvas</h2>` + aulas.map(a => `<div class="salva" data-id="${esc(a.id)}"><div><b>${esc(a.titulo)}</b><span>${new Date(a.t).toLocaleDateString('pt-BR')} · ${a.partes.reduce((s, p) => s + p.refs.length, 0)} referências</span></div><button class="ac" data-a="abrir">Abrir</button><button class="ac so-ico" data-a="apagar" aria-label="Apagar aula" title="Apagar aula">${ICO.tirar}</button></div>`).join('');
  sv.querySelectorAll('.salva').forEach(el => el.onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const i = aulas.findIndex(a => a.id === el.dataset.id); if (i < 0) return;
    if (b.dataset.a === 'abrir') { aula = aulas[i]; rascAula.r = aula.roteiro || ''; const rt = $('#rt'); if (rt) rt.value = rascAula.r; pintarAula(); $('#ar').scrollIntoView({behavior: RM ? 'auto' : 'smooth', block: 'start'}); }
    else { const a = aulas[i]; aulas.splice(i, 1); gravaAulas(); if (aula && aula.id === a.id) aula = {...aula, id: undefined}; pintarSalvas(); pintarAula(); avisarDesfazer('Aula apagada.', () => { aulas.splice(i, 0, a); gravaAulas(); pintarSalvas(); }); }
  });
}
