/* ================= Aulas: roteiro, referências, slides e apresentação ao vivo =================
   Nada aqui é escrito por IA. O roteiro é o texto da própria pessoa, separado em momentos, e tudo o que
   vem das obras (pontos-chave, perguntas, trechos) é texto original de Kardec, com a referência.
   As imagens vêm do Wikimedia Commons (obras de domínio público ou licença livre), com o crédito. */

const PALAVRAS_DE_AULA = new Set('aula aulas tema temas objetivo objetivos abertura fechamento atividade atividades crianca criancas jovens turma momento momentos conversa historia perguntar pergunta roteiro dinamica explicar mostrar falar sobre vamos depois antes inicio final encerramento inicial desenvolvimento minutos min estudo palestra grupo'.split(' '));
let aulas = (() => { try { return JSON.parse(localStorage.getItem('pv-aulas2')) || []; } catch (_) { return []; } })();
const gravaAulas = () => { try { localStorage.setItem('pv-aulas2', JSON.stringify(aulas)); } catch (_) {} };
let aula = null, abaAula = 'roteiro', rascAula = {r: '', dur: 60, livro: ''};
const maiuscula = t => t ? t[0].toUpperCase() + t.slice(1) : t;
const TIPOS = {abertura: 'Abertura', desenvolvimento: 'Desenvolvimento', fechamento: 'Fechamento'};

/* ---------- 1. o roteiro: o texto da pessoa separado em momentos ---------- */
function separarMomentos(r) {
  const linhas = r.replace(/\s+/g, ' ').trim();
  let titulo = '', resto = linhas;
  const m = linhas.match(/^\s*(tema|t[ií]tulo|assunto)\s*:\s*([^.!?\n]+)[.!?]?\s*/i);
  if (m) { titulo = m[2].trim(); resto = linhas.slice(m[0].length); }
  const frases = resto.split(/(?<=[.!?;])\s+/).map(s => s.trim()).filter(s => s.length > 2);
  if (!titulo) { titulo = (frases.shift() || 'Aula').replace(/[.!?;]+$/, ''); }
  const tipo = s => { const n = semAcento(s); if (/\b(abertura|abrir|inicio|iniciar|comecar|acolhida|introducao)/.test(n)) return 'abertura'; if (/\b(fechamento|fechar|encerra|final|finaliza|prece|conclusao|concluir|termina)/.test(n)) return 'fechamento'; return 'desenvolvimento'; };
  const ms = [];
  for (const f of frases) {
    const t = tipo(f), ult = ms[ms.length - 1];
    if (ult && ult.tipo === t && t !== 'desenvolvimento') ult.texto += ' ' + f;
    else ms.push({tipo: t, texto: f});
  }
  if (!ms.some(x => x.tipo === 'abertura')) ms.unshift({tipo: 'abertura', texto: `Acolhida e apresentação do tema: ${titulo}.`, auto: true});
  if (!ms.some(x => x.tipo === 'desenvolvimento')) ms.splice(1, 0, {tipo: 'desenvolvimento', texto: `Estudo do tema: ${titulo}.`, auto: true});
  if (!ms.some(x => x.tipo === 'fechamento')) ms.push({tipo: 'fechamento', texto: 'Prece de encerramento.', auto: true});
  // a ordem natural: abertura, desenvolvimento(s), fechamento
  const ord = {abertura: 0, desenvolvimento: 1, fechamento: 2};
  ms.sort((a, b) => ord[a.tipo] - ord[b.tipo]);
  return {titulo: maiuscula(titulo.replace(/[.!?;]+$/, '')), momentos: ms};
}
function dividirTempo(ms, dur) {
  const nd = ms.filter(m => m.tipo === 'desenvolvimento').length || 1;
  const pa = dur <= 30 ? .17 : .15, pf = dur <= 30 ? .17 : .15;
  const r5 = x => Math.max(5, Math.round(x / 5) * 5);
  ms.forEach(m => { m.min = m.tipo === 'abertura' ? r5(dur * pa) : m.tipo === 'fechamento' ? r5(dur * pf) : r5(dur * (1 - pa - pf) / nd); });
}
const consultaDe = txt => semAcento(txt).split(/[^a-z0-9]+/).filter(w => w && !PALAVRAS_DE_AULA.has(w)).join(' ');
// primeira(s) frase(s) de um texto, sem cortar no meio, até ~230 letras
function frasesIniciais(t, max = 230) {
  const fr = t.replace(/^[“"]|[”"]$/g, '').split(/(?<=[.!?])\s+/); let o = '';
  for (const f of fr) { if ((o + ' ' + f).trim().length > max && o) break; o = (o + ' ' + f).trim(); }
  return o.length > max * 1.6 ? o.slice(0, o.lastIndexOf(' ', max)) + '…' : o;
}
async function montarAula() {
  const r = rascAula.r.trim(), st = $('#st'), g = $('#go');
  if (r.length < 20) { st.textContent = 'Escreva um pouco mais do roteiro para eu ter o que organizar.'; st.classList.add('erro'); return; }
  st.classList.remove('erro'); g.disabled = true; g.innerHTML = '<span class="spin"></span>Montando a aula…';
  const {titulo, momentos} = separarMomentos(r);
  dividirTempo(momentos, rascAula.dur);
  const usados = new Set(); let destaque = [];
  for (const m of momentos) {
    const base = m.auto ? titulo : m.texto + ' ' + titulo;
    const q = consultaDe(m.tipo === 'fechamento' && /prece|ora/i.test(m.texto) ? m.texto + ' prece ' + titulo : base);
    const res = q ? await Motor.consultar(q, {livre: true, limite: 10, livro: rascAula.livro || undefined}) : {resultados: []};
    destaque = destaque.concat(res.destaque || []);
    const quer = m.tipo === 'desenvolvimento' ? 3 : 1;
    const cand = (res.resultados || []).filter(x => !usados.has(x.k));
    await Promise.all([...new Set(cand.map(x => x.livro))].map(carregar));
    const tam = x => { const it = itemDe(x.livro, x.k); return it ? it.b.reduce((s, b) => s + b[1].length, 0) : 9999; };
    const bons = cand.filter(x => tam(x) <= 1400), escolha = (bons.length >= quer ? bons : cand).slice(0, quer);
    m.refs = escolha.map(x => { usados.add(x.k); return {k: x.k, bid: x.livro}; });
  }
  await Promise.all([...new Set(momentos.flatMap(m => m.refs.map(x => x.bid)))].map(carregar));
  for (const m of momentos) {
    m.pontos = []; m.perguntas = [];
    for (const x of m.refs) {
      const it = itemDe(x.bid, x.k); if (!it) continue;
      const resp = it.b.find(b => b[0] === 'r') || it.b.find(b => b[0] === 'p');
      if (resp && m.tipo === 'desenvolvimento') m.pontos.push({k: x.k, bid: x.bid, txt: frasesIniciais(resp[1])});
      const pg = it.b.find(b => b[0] === 'pg');
      if (pg && m.tipo === 'desenvolvimento') m.perguntas.push({k: x.k, bid: x.bid, txt: pg[1]});
    }
  }
  g.disabled = false; g.textContent = 'Montar aula';
  if (!momentos.some(m => m.refs.length)) { st.textContent = 'Não achei trechos ligados a esse roteiro. Tente descrever o tema com outras palavras.'; st.classList.add('erro'); return; }
  st.textContent = '';
  aula = {titulo, roteiro: r, dur: rascAula.dur, momentos, destaque: [...new Set(destaque)], marcas: {}, extras: [], imgs: {}};
  abaAula = 'roteiro'; pintarAula();
  const ar = $('#ar'); if (ar) ar.scrollIntoView({behavior: RM ? 'auto' : 'smooth', block: 'start'});
}
function salvarAulaAtual() { if (aula && aula.id) { aula.u = Date.now(); aulas = aulas.map(a => a.id === aula.id ? aula : a); gravaAulas(); pintarSalvas(); } }

/* ---------- tela ---------- */
async function mostrarAulas(semAnimar) {
  const desenha = () => {
    estado = {tela: 'aulas'};
    topo.className = 'band'; topo.style.removeProperty('--cor');
    topo.innerHTML = `<div class="linha"><button class="voltar" id="vt">${SVGVOLTA}Início</button></div><p class="ltit">Aulas</p><p class="lsub">Roteiro, referências e slides para estudos e palestras</p>`;
    $('#vt').onclick = () => trocar(() => { mostrarInicio(true); scrollTo(0, 0); }, true);
    tela.className = 'band';
    tela.innerHTML = `<div class="aulas entra">
      <section class="montar" style="--i:0">
        <h2 class="sec" style="margin-top:0">Montar uma aula</h2>
        <p class="ex-a">Escreva o tema e como você quer conduzir, do seu jeito. A Cepa organiza em abertura, desenvolvimento e fechamento, busca os trechos das obras para cada parte e monta os slides.</p>
        <textarea id="rt" rows="6" placeholder="Ex.: Tema: o perdão. Abertura com a história do filho pródigo. Depois, conversa sobre por que é difícil perdoar. Fechamento com uma prece.">${esc(rascAula.r)}</textarea>
        <p class="lb-t">Duração</p>
        <div class="chips" id="ch-d">${[30, 45, 60, 90].map(d => `<button data-d="${d}" aria-pressed="${rascAula.dur === d}">${d} min</button>`).join('')}</div>
        <p class="lb-t">Procurar em</p>
        <div class="chips" id="ch-l"><button data-l="" aria-pressed="${!rascAula.livro}">Todas as obras</button>${LIVROS.map(b => `<button data-l="${b.id}" style="--cor:${b.cor}" aria-pressed="${rascAula.livro === b.id}">${b.sig}</button>`).join('')}</div>
        <button class="b cta" id="go">Montar aula</button>
        <p class="lb-msg" id="st" aria-live="polite"></p>
      </section>
      <div id="ar"></div><div id="sv"></div></div>`;
    const rt = $('#rt'); rt.oninput = () => { rascAula.r = rt.value; };
    tela.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { rascAula.dur = +b.dataset.d; tela.querySelectorAll('[data-d]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    tela.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { rascAula.livro = b.dataset.l; tela.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#go').onclick = montarAula;
    pintarAula(); pintarSalvas();
    if (!semAnimar) scrollTo(0, 0);
    Motor.preparar();
  };
  if (semAnimar) desenha(); else trocar(desenha);
}
const refCurta = x => { const it = itemDe(x.bid, x.k); return it ? `${BK[x.bid].sig} · ${rotulo(it)}` : x.k; };
async function pintarAula() {
  const ar = $('#ar'); if (!ar) return; if (!aula) { ar.innerHTML = ''; return; }
  await Promise.all([...new Set(aula.momentos.flatMap(m => m.refs.map(x => x.bid)).concat(aula.extras.map(x => x.bid)))].map(carregar));
  const nRefs = aula.momentos.reduce((s, m) => s + m.refs.length, 0), total = aula.momentos.reduce((s, m) => s + m.min, 0);
  ar.innerHTML = `<section class="aula-r">
    <p class="lb-t" style="margin:0">Aula · ${total} min</p>
    <input class="aula-tit" id="atit" value="${esc(aula.titulo)}" aria-label="Título da aula">
    <p class="aula-n">${aula.momentos.length} momentos · ${nRefs} ${nRefs === 1 ? 'referência' : 'referências'}${aula.id ? ' · salva' : ''}</p>
    <div class="aula-ac"><button class="b cta" id="aslides">${SVGPLAY}Gerar slides</button><button class="b" id="asv"${aula.id ? ' disabled' : ''}>${aula.id ? 'Salva' : 'Salvar'}</button><button class="b" id="acm">Enviar</button></div>
    <div class="abas-a" role="tablist"><button role="tab" data-ab="roteiro" aria-selected="${abaAula === 'roteiro'}">Roteiro</button><button role="tab" data-ab="refs" aria-selected="${abaAula === 'refs'}">Referências <span>${nRefs}</span></button></div>
    <div id="aconteudo"></div></section>`;
  $('#atit').onchange = e => { aula.titulo = e.target.value.trim() || 'Aula'; salvarAulaAtual(); };
  ar.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { abaAula = b.dataset.ab; ar.querySelectorAll('[data-ab]').forEach(x => x.setAttribute('aria-selected', x === b)); pintarConteudo(); });
  $('#asv').onclick = () => { if (aula.id) return; aula.id = Date.now().toString(36); aula.t = aula.u = Date.now(); aulas = [aula, ...aulas].slice(0, 30); gravaAulas(); pintarAula(); pintarSalvas(); avisar('Aula salva. Ela fica em “Aulas salvas”.'); };
  $('#acm').onclick = async () => { const t = textoDaAula(aula); try { if (navigator.share) { await navigator.share({title: aula.titulo, text: t}); return; } } catch (e) { if (e && e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(t); avisar('Roteiro copiado. É só colar onde quiser.'); } catch (_) { avisar('Não consegui enviar deste aparelho.'); } };
  $('#aslides').onclick = () => abrirSlides();
  pintarConteudo();
}
function pintarConteudo() {
  const box = $('#aconteudo'); if (!box) return;
  if (abaAula === 'refs') {
    const mk = marcador(aula.destaque); let n = 0;
    box.innerHTML = aula.momentos.map((m, mi) => m.refs.length ? `<h3 class="mom-t">${mi + 1}. ${TIPOS[m.tipo]}</h3>` + m.refs.map((x, ri) => cartaoResultado({k: x.k, livro: x.bid}, n++, mk).replace('<div class="acoes">', `<div class="acoes"><button class="ac so-ico" data-tira="${mi}-${ri}" aria-label="Tirar da aula" title="Tirar da aula">${SVGX}</button>`)).join('') : '').join('') || '<p class="vazio">Nenhuma referência nesta aula.</p>';
    ligarCartoes(box);
    box.querySelectorAll('[data-tira]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); const [mi, ri] = b.dataset.tira.split('-').map(Number), m = aula.momentos[mi], tirado = m.refs[ri];
      const tiraDe = l => l.filter(p => p.k !== tirado.k), pts = m.pontos, pgs = m.perguntas;
      m.refs.splice(ri, 1); m.pontos = tiraDe(pts); m.perguntas = tiraDe(pgs); salvarAulaAtual(); pintarAula();
      avisarDesfazer('Referência tirada da aula.', () => { m.refs.splice(ri, 0, tirado); m.pontos = pts; m.perguntas = pgs; salvarAulaAtual(); pintarAula(); });
    }, true));
    return;
  }
  box.innerHTML = `<ol class="roteiro">${aula.momentos.map((m, mi) => `<li class="mom" style="--i:${mi}">
      <div class="mom-cab"><span class="mom-n">${mi + 1}</span><b>${TIPOS[m.tipo]}</b><span class="mom-min"><button data-min="${mi}:-5" aria-label="Menos 5 minutos">−</button>${m.min} min<button data-min="${mi}:5" aria-label="Mais 5 minutos">+</button></span></div>
      <p class="mom-txt">${esc(m.texto)}</p>
      ${m.pontos.length ? `<p class="mom-l">Pontos-chave</p><ul class="mom-p">${m.pontos.map((p, pi) => `<li><span>“${esc(p.txt)}”<small>${esc(refCurta(p))}</small></span><button class="x" data-xp="${mi}:${pi}" aria-label="Tirar este ponto">${SVGX}</button></li>`).join('')}</ul>` : ''}
      ${m.perguntas.length ? `<p class="mom-l">Perguntas para a conversa</p><ul class="mom-p q">${m.perguntas.map((p, pi) => `<li><span>${esc(p.txt)}<small>${esc(refCurta(p))}</small></span><button class="x" data-xq="${mi}:${pi}" aria-label="Tirar esta pergunta">${SVGX}</button></li>`).join('')}</ul>` : ''}
      ${m.refs.length ? `<p class="mom-r">${m.refs.map(x => `<button data-ver="${x.bid}|${x.k}">${esc(refCurta(x))}</button>`).join('')}</p>` : ''}
    </li>`).join('')}</ol>`;
  box.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { const [mi, d] = b.dataset.min.split(':').map(Number); aula.momentos[mi].min = Math.max(5, aula.momentos[mi].min + d); salvarAulaAtual(); pintarAula(); });
  box.querySelectorAll('[data-xp],[data-xq]').forEach(b => b.onclick = () => { const q = b.dataset.xq, [mi, pi] = (q || b.dataset.xp).split(':').map(Number), l = aula.momentos[mi][q ? 'perguntas' : 'pontos']; const t = l.splice(pi, 1)[0]; salvarAulaAtual(); pintarConteudo(); avisarDesfazer(q ? 'Pergunta tirada.' : 'Ponto tirado.', () => { l.splice(pi, 0, t); salvarAulaAtual(); pintarConteudo(); }); });
  box.querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { const [bid, k] = b.dataset.ver.split('|'); verNoLivro(bid, k); });
}
const textoDaAula = a => `${a.titulo} (${a.momentos.reduce((s, m) => s + m.min, 0)} min)\n\n` + a.momentos.map((m, i) => {
  let s = `${i + 1}. ${TIPOS[m.tipo]} (${m.min} min)\n${m.texto}`;
  if (m.pontos.length) s += '\n\nPontos-chave:\n' + m.pontos.map(p => `• “${p.txt}” (${refCurta(p)})`).join('\n');
  if (m.perguntas.length) s += '\n\nPerguntas para a conversa:\n' + m.perguntas.map(p => `• ${p.txt} (${refCurta(p)})`).join('\n');
  if (m.refs.length) s += '\n\nReferências: ' + m.refs.map(refCurta).join('; ');
  return s;
}).join('\n\n———\n\n') + '\n\nMontado na Cepa · textos de Allan Kardec';
function pintarSalvas() {
  const sv = $('#sv'); if (!sv) return; if (!aulas.length) { sv.innerHTML = ''; return; }
  sv.innerHTML = `<h2 class="sec">Aulas salvas</h2>` + aulas.map(a => `<div class="salva" data-id="${esc(a.id)}"><div><b>${esc(a.titulo)}</b><span>${new Date(a.t).toLocaleDateString('pt-BR')} · ${a.momentos.reduce((s, m) => s + m.min, 0)} min</span></div><button class="ac" data-a="abrir">Abrir</button><button class="ac so-ico" data-a="slides" aria-label="Apresentar" title="Apresentar">${SVGPLAY}</button><button class="ac so-ico" data-a="apagar" aria-label="Apagar aula" title="Apagar aula">${ICO.tirar}</button></div>`).join('');
  sv.querySelectorAll('.salva').forEach(el => el.onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const i = aulas.findIndex(a => a.id === el.dataset.id); if (i < 0) return;
    if (b.dataset.a === 'abrir') { aula = aulas[i]; rascAula.r = aula.roteiro || ''; const rt = $('#rt'); if (rt) rt.value = rascAula.r; abaAula = 'roteiro'; pintarAula(); $('#ar').scrollIntoView({behavior: RM ? 'auto' : 'smooth', block: 'start'}); }
    else if (b.dataset.a === 'slides') { aula = aulas[i]; pintarAula(); abrirSlides(); }
    else { const a = aulas[i]; aulas.splice(i, 1); gravaAulas(); if (aula && aula.id === a.id) aula = {...aula, id: undefined}; pintarSalvas(); pintarAula(); avisarDesfazer('Aula apagada.', () => { aulas.splice(i, 0, a); gravaAulas(); pintarSalvas(); }); }
  });
}
const SVGPLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M10 8.5v5l4.5-2.5z" fill="currentColor"/><path d="M8 21h8M12 17v4"/></svg>';

/* ---------- ver no livro (por cima, sem sair de onde está) ---------- */
async function verNoLivro(bid, k) {
  const d = await carregar(bid); let i = d.itens.findIndex(x => x.k === k); if (i < 0) return;
  const v = document.createElement('div'); v.className = 'veu-rf vl'; v.style.zIndex = 95;
  const B = BK[bid];
  v.innerHTML = `<section class="ob vl-s" role="dialog" aria-label="Ver no livro" style="--cor:${B.cor};--viva:${VIVA[bid]}"><div class="alca"></div><div class="passo"><div class="vl-cab"><span class="tg" style="background:${B.cor}">${B.sig}</span><b>${esc(B.titulo)}</b><button class="x" data-a="fechar" aria-label="Fechar">${SVGX}</button></div><div class="vl-c"></div>
    <div class="vl-nav"><button class="btn" data-a="ant">← Anterior</button><button class="btn" data-a="prox">Próximo →</button></div></div></section>`;
  (document.fullscreenElement || document.body).append(v);
  const pinta = () => { const it = d.itens[i]; $('.vl-c', v).innerHTML = cartaoItem(it, bid); $('[data-a=ant]', v).disabled = !i; $('[data-a=prox]', v).disabled = i >= d.itens.length - 1; $('.vl-c', v).scrollTop = 0; };
  pinta();
  const sh = $('.ob', v), fechar = () => { if (RM) return v.remove(); sh.animate([{transform: 'none'}, {transform: 'translateY(100%)'}], {duration: 280, easing: 'cubic-bezier(.55,0,.75,.2)', fill: 'forwards'}).finished.then(() => v.remove()); };
  if (!RM) sh.animate([{transform: 'translateY(100%)'}, {transform: 'none'}], {duration: 480, easing: 'cubic-bezier(.16,1,.3,1)'});
  v.onclick = e => { const a = e.target.closest('[data-a]'); if (e.target === v || (a && a.dataset.a === 'fechar')) fechar(); else if (a && a.dataset.a === 'ant') { i--; pinta(); } else if (a && a.dataset.a === 'prox') { i++; pinta(); } };
}

/* ---------- 2. imagens: Wikimedia Commons, obras de domínio público ---------- */
const TERMOS_IMG = [
  [/filho pr[oó]digo/i, 'Return of the Prodigal Son painting'], [/samaritano/i, 'Good Samaritan painting'], [/sermao da montanha|serm[aã]o da montanha|bem-?aventurad/i, 'Sermon on the Mount Bloch'],
  [/l[aá]zaro/i, 'Raising of Lazarus painting'], [/madalena/i, 'Mary Magdalene painting'], [/vi[uú]va/i, 'widow mite painting'], [/semeador/i, 'The Sower painting'],
  [/perd[aã]o|perdoa|ofens|inimig/i, 'Return of the Prodigal Son Rembrandt'], [/caridade|ajudar|pobre|esmola|pr[oó]ximo/i, 'charity painting 19th century'],
  [/prece|ora[çc][aã]o|orar|rezar/i, 'praying painting 19th century'], [/morte|desencarn|morrer|morre|al[eé]m/i, 'Isle of the Dead Böcklin'],
  [/reencarna|vidas? passadas|nascer|nascimento/i, 'mother and child painting 19th century'], [/fam[ií]lia|m[aã]e|pai |filhos/i, 'family portrait painting 19th century'],
  [/sofr|dor|afli|prova|expia/i, 'consolation painting Bloch'], [/jesus|cristo|evangelho/i, 'Christ painting Carl Bloch'], [/deus|cria[çc][aã]o|universo/i, 'starry night sky painting'],
  [/anjo|guarda|protetor/i, 'guardian angel painting'], [/animal|animais/i, 'animals landscape painting'], [/mediun|esp[ií]rit/i, 'light from heaven painting'],
  [/paz|esperan[çc]a|f[eé]/i, 'sunrise landscape painting'], [/trabalho/i, 'The Gleaners Millet'], [/humildade|orgulho/i, 'washing of the feet painting']
];
function termoDeImagem(txt, i = 0) { const achados = TERMOS_IMG.filter(([re]) => re.test(txt)).map(([, t]) => t); return achados[i] || achados[0] || ['sunrise landscape painting', 'light through clouds painting', 'golden wheat field painting'][i % 3]; }
const limpaHTML = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
async function buscarImagem(termo, usadas) {
  try {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=16&gsrsearch=${encodeURIComponent(termo + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1600`;
    const r = await Promise.race([fetch(u), new Promise((_, n) => setTimeout(() => n(new Error('tempo')), 9000))]); if (!r.ok) return null;
    const pages = Object.values((await r.json()).query?.pages || {}).sort((a, b) => a.index - b.index);
    for (const p of pages) {
      const ii = p.imageinfo && p.imageinfo[0]; if (!ii || !ii.thumburl || ii.width < 900 || usadas.has(ii.thumburl)) continue;
      const md = ii.extmetadata || {}, lic = (md.LicenseShortName && md.LicenseShortName.value) || '';
      if (!/public domain|domínio público|pd|cc0|cc by/i.test(lic) || /nc|nd/i.test(lic.replace(/cc by-sa/i, ''))) continue;
      const autor = limpaHTML(md.Artist && md.Artist.value).slice(0, 60) || 'Autor desconhecido';
      usadas.add(ii.thumburl);
      return {url: ii.thumburl, cred: `${autor} · ${lic} · Wikimedia Commons`, pag: ii.descriptionurl};
    }
  } catch (_) {}
  return null;
}
async function imagensDaAula(a, aviso) {
  a.imgs = a.imgs || {}; const usadas = new Set(Object.values(a.imgs).filter(Boolean).map(x => x.url));
  const tudo = a.titulo + ' ' + a.roteiro;
  if (!a.imgs.capa) { aviso('Procurando imagens…'); a.imgs.capa = await buscarImagem(termoDeImagem(tudo), usadas); }
  for (let i = 0; i < a.momentos.length; i++) if (!a.imgs['m' + i]) { a.imgs['m' + i] = await buscarImagem(termoDeImagem(a.momentos[i].texto + ' ' + a.titulo, i % 2), usadas); }
  salvarAulaAtual();
}

/* ---------- 3. os slides ---------- */
// textos longos viram mais de um slide (nada é cortado)
function partes(t, max = 520) {
  if (t.length <= max) return [t];
  const fr = t.split(/(?<=[.!?;:])\s+/), out = []; let o = '';
  for (const f of fr) { if ((o + ' ' + f).length > max && o) { out.push(o.trim()); o = f; } else o += ' ' + f; }
  if (o.trim()) out.push(o.trim()); return out;
}
function slidesDa(a) {
  const S = [], total = a.momentos.reduce((s, m) => s + m.min, 0);
  S.push({id: 'capa', tipo: 'capa', titulo: a.titulo, sub: `Estudo · ${total} min`, img: a.imgs.capa});
  const slidesRef = (x, base) => {
    const it = itemDe(x.bid, x.k); if (!it) return [];
    const pg = it.b.filter(b => b[0] === 'pg').map(b => b[1]).join(' ');
    const corpo = it.b.filter(b => b[0] !== 'pg' && b[0] !== 'k').map(b => b[1]).join('\n');
    const ps = partes(corpo), sobra = ps.length > 2;
    return ps.slice(0, 2).map((t, pi, arr) => ({id: `${base}-${pi}`, tipo: 'ref', bid: x.bid, k: x.k, ref: `${BK[x.bid].titulo} · ${rotulo(it)}`, sig: BK[x.bid].sig, pergunta: pi ? '' : pg, texto: t + (sobra && pi === 1 ? ' […]' : ''), cont: arr.length > 1 ? `${pi + 1}/${arr.length}` : '', segue: sobra && pi === 1}));
  };
  a.momentos.forEach((m, mi) => {
    S.push({id: 'm' + mi, tipo: 'momento', n: mi + 1, nome: TIPOS[m.tipo], min: m.min, texto: m.texto, img: a.imgs['m' + mi]});
    m.refs.forEach((x, ri) => S.push(...slidesRef(x, `r${mi}-${ri}`)));
    if (m.pontos.length) S.push({id: 'p' + mi, tipo: 'lista', titulo: 'Pontos-chave', itens: m.pontos.map(p => ({txt: `“${p.txt}”`, ref: refCurta(p)}))});
    if (m.perguntas.length) S.push({id: 'q' + mi, tipo: 'lista', titulo: 'Para conversar', num: true, itens: m.perguntas.map(p => ({txt: p.txt, ref: refCurta(p)}))});
  });
  S.push({id: 'fim', tipo: 'fim', titulo: a.titulo});
  // slides que a pessoa trouxe da pesquisa durante a apresentação
  for (const x of a.extras || []) { const i = S.findIndex(s => s.id === x.depois); const novos = slidesRef(x, 'x' + x.id); if (novos.length) S.splice(i < 0 ? S.length - 1 : i + 1, 0, ...novos.map(s => ({...s, extra: true}))); }
  return S;
}
// texto de slide com as marcações feitas ao vivo
function txtSlide(sid, j, t) {
  const fx = ((aula.marcas || {})[sid] || {})[j] || [];
  if (!fx.length) return esc(t);
  let o = '', p = 0;
  for (const [ini, fim] of fx.slice().sort((a, b) => a[0] - b[0])) { if (ini < p) continue; o += esc(t.slice(p, ini)) + `<mark class="mt" data-sm="${sid}|${j}|${ini}">${esc(t.slice(ini, fim))}</mark>`; p = fim; }
  return o + esc(t.slice(p));
}
const T = (sid, j, t, tag = 'p', cls = '') => `<${tag} class="st ${cls}" data-sid="${sid}" data-j="${j}">${txtSlide(sid, j, t)}</${tag}>`;
const tamanho = n => n < 180 ? 'g' : n < 330 ? 'm' : n < 470 ? 'p' : 'pp';
function htmlSlide(s) {
  const fundoImg = s.img ? `<img class="sl-img" src="${esc(s.img.url)}" alt="" crossorigin="anonymous"><span class="sl-cred">${esc(s.img.cred)}</span>` : '';
  const marca = `<span class="sl-marca"><img src="marca-simbolo-192.png" alt="">Cepa</span>`;
  if (s.tipo === 'capa') return `<div class="sl capa">${fundoImg}<div class="sl-veu"></div><div class="sl-in">${marca}<h1>${esc(s.titulo)}</h1><p class="sl-sub">${esc(s.sub)}</p><p class="sl-autor">Com textos de Allan Kardec</p></div></div>`;
  if (s.tipo === 'momento') return `<div class="sl momento"><div class="sl-fig">${fundoImg}</div><div class="sl-in"><p class="sl-n">${s.n} · ${esc(s.nome)} · ${s.min} min</p>${T(s.id, 0, s.texto, 'h2')}${marca}</div></div>`;
  if (s.tipo === 'ref') return `<div class="sl ref" style="--cor:${BK[s.bid].cor};--viva:${VIVA[s.bid]}"><div class="sl-in"><p class="sl-ref"><span class="tg">${s.sig}</span>${esc(s.ref)}${s.cont ? ` <em>${s.cont}</em>` : ''}${s.extra ? ' <em>· trazido na hora</em>' : ''}</p>
    ${s.pergunta ? T(s.id, 0, s.pergunta, 'h2', 'sl-q') : ''}<div class="sl-a ${tamanho(s.texto.length + (s.pergunta || '').length)}">${s.texto.split('\n').map((t, j) => T(s.id, j + 1, t)).join('')}</div>
    <button class="sl-ver" data-ver="${s.bid}|${s.k}">${s.segue ? 'Continua no livro' : 'Ver no livro'}</button>${marca}</div></div>`;
  if (s.tipo === 'lista') return `<div class="sl lista"><div class="sl-in"><h2>${esc(s.titulo)}</h2><${s.num ? 'ol' : 'ul'} class="${tamanho(s.itens.reduce((n, x) => n + x.txt.length, 0) * .8)}">${s.itens.map((x, j) => `<li>${T(s.id, j, x.txt, 'span')}<small>${esc(x.ref)}</small></li>`).join('')}</${s.num ? 'ol' : 'ul'}>${marca}</div></div>`;
  return `<div class="sl fim"><div class="sl-in"><img class="sl-logo" src="marca-simbolo-512.png" alt=""><h2>Obrigado!</h2><p class="sl-sub">${esc(s.titulo)}</p></div></div>`;
}

/* ---------- 4. apresentação ao vivo ---------- */
let AP = null;   // {slides, i, el}
async function abrirSlides() {
  if (!aula) return;
  const v = document.createElement('div'); v.id = 'apr'; v.innerHTML = `<div class="apr-carrega"><span class="spin"></span><p>Montando os slides…</p></div>`;
  document.body.append(v);
  try { await v.requestFullscreen({navigationUI: 'hide'}); } catch (_) {}
  try { await screen.orientation.lock('landscape'); } catch (_) {}
  await imagensDaAula(aula, t => { const p = $('.apr-carrega p', v); if (p) p.textContent = t; });
  AP = {slides: slidesDa(aula), i: 0, el: v};
  v.innerHTML = `<div class="apr-palco"><div class="apr-tela"></div></div>
    <div class="apr-bar"><button data-a="fechar" aria-label="Sair da apresentação">${SVGX}</button><button data-a="ant" aria-label="Slide anterior">‹</button><span class="apr-n"></span><button data-a="prox" aria-label="Próximo slide">›</button><button data-a="buscar" aria-label="Pesquisar nas obras">${SVGBUSCA}</button><button data-a="pdf" aria-label="Baixar PDF">PDF</button></div>`;
  v.onclick = e => {
    if (e.target.closest('.vl, .apr-busca')) return;   // cliques nos painéis por cima não mexem na apresentação
    const a = e.target.closest('[data-a]'), ver = e.target.closest('[data-ver]'), mk = e.target.closest('mark.mt[data-sm]');
    if (ver) { const [bid, k] = ver.dataset.ver.split('|'); return verNoLivro(bid, k); }
    if (mk && getSelection().isCollapsed) return menuApr(mk.getBoundingClientRect(), [['tirar', 'Desmarcar'], ['buscar', 'Pesquisar']], {marca: mk.dataset.sm, texto: mk.textContent});
    if (!a) return;
    if (a.dataset.a === 'fechar') fecharSlides(); else if (a.dataset.a === 'ant') irSlide(AP.i - 1); else if (a.dataset.a === 'prox') irSlide(AP.i + 1);
    else if (a.dataset.a === 'buscar') painelBusca(''); else if (a.dataset.a === 'pdf') baixarPDF();
  };
  // deslizar o dedo passa o slide (se não estiver selecionando texto)
  let x0 = null, y0 = 0;
  const palco = $('.apr-palco', v);
  palco.addEventListener('pointerdown', e => { if (!getSelection().isCollapsed) return; x0 = e.clientX; y0 = e.clientY; });
  palco.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4 && getSelection().isCollapsed) irSlide(AP.i + (dx < 0 ? 1 : -1)); });
  addEventListener('keydown', teclaApr); addEventListener('resize', escalaApr);
  irSlide(0, true);
}
function teclaApr(e) { if (!AP || document.querySelector('.apr-busca')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') irSlide(AP.i + 1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') irSlide(AP.i - 1); else if (e.key === 'Escape') fecharSlides(); }
function escalaApr() { if (!AP) return; const t = $('.apr-tela', AP.el); if (!t) return; const p = $('.apr-palco', AP.el).getBoundingClientRect(); const s = Math.min(p.width / 1280, p.height / 720); t.style.setProperty('--s', s); }
function irSlide(i, primeiro) {
  if (!AP) return; i = Math.max(0, Math.min(AP.slides.length - 1, i)); const dir = i >= AP.i ? 1 : -1; AP.i = i;
  const t = $('.apr-tela', AP.el), novo = document.createElement('div'); novo.className = 'apr-slide'; novo.innerHTML = htmlSlide(AP.slides[i]);
  [...t.children].slice(0, -1).forEach(c => c.remove());   // passou rápido: some o que ficou para trás
  const velho = t.firstElementChild; t.append(novo); escalaApr();
  $('.apr-n', AP.el).textContent = `${i + 1} / ${AP.slides.length}`;
  fecharMenuApr();
  if (velho) { if (RM || primeiro) velho.remove(); else { velho.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: `translateX(${-dir * 6}%)`}], {duration: 260, easing: 'ease-in', fill: 'forwards'}).finished.then(() => velho.remove()); novo.animate([{opacity: 0, transform: `translateX(${dir * 8}%)`}, {opacity: 1, transform: 'none'}], {duration: 520, easing: 'cubic-bezier(.16,1,.3,1)'}); } }
}
async function fecharSlides() {
  if (!AP) return; fecharMenuApr(); removeEventListener('keydown', teclaApr); removeEventListener('resize', escalaApr);
  try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (_) {}
  try { screen.orientation.unlock(); } catch (_) {}
  AP.el.remove(); AP = null; salvarAulaAtual(); if (estado.tela === 'aulas') pintarAula();
}
/* seleção dentro do slide: marcar ao vivo ou pesquisar */
let menuAp = null, selAp = null, tSelAp = null;
function fecharMenuApr() { if (menuAp) { menuAp.remove(); menuAp = null; } selAp = null; }
function menuApr(rect, botoes, dados) {
  fecharMenuApr(); selAp = dados;
  menuAp = document.createElement('div'); menuAp.className = 'mtmenu apr-menu';
  menuAp.innerHTML = botoes.map(([a, r]) => `<button type="button" data-m="${a}">${a === 'buscar' ? SVGBUSCA : ICO[a] || ''}<span>${r}</span></button>`).join('');
  (AP ? AP.el : document.body).append(menuAp);
  const w = menuAp.offsetWidth, h = menuAp.offsetHeight; let top = rect.bottom + 14; if (top + h > innerHeight - 70) top = Math.max(8, rect.top - h - 14);
  menuAp.style.top = top + 'px'; menuAp.style.left = Math.min(innerWidth - w - 8, Math.max(8, rect.left + rect.width / 2 - w / 2)) + 'px';
  menuAp.addEventListener('pointerdown', e => e.preventDefault());
  menuAp.onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; acaoApr(b.dataset.m); };
}
document.addEventListener('selectionchange', () => {
  if (!AP) return; clearTimeout(tSelAp);
  tSelAp = setTimeout(() => {
    const s = getSelection(); if (!s.rangeCount || s.isCollapsed) { if (selAp && !selAp.marca) fecharMenuApr(); return; }
    const r = s.getRangeAt(0), el = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).closest('.st[data-sid]');
    if (!el || !el.contains(r.endContainer)) return;
    let ini = posicaoEm(el, r.startContainer, r.startOffset), fim = posicaoEm(el, r.endContainer, r.endOffset); const t = el.textContent;
    while (ini > 0 && LETRA.test(t[ini - 1]) && LETRA.test(t[ini] || '')) ini--; while (fim < t.length && LETRA.test(t[fim]) && LETRA.test(t[fim - 1] || '')) fim++;
    while (ini < fim && /\s/.test(t[ini])) ini++; while (fim > ini && /\s/.test(t[fim - 1])) fim--;
    if (fim <= ini) return;
    menuApr(r.getBoundingClientRect(), [['marcar', 'Marcar'], ['buscar', 'Pesquisar']], {sid: el.dataset.sid, j: +el.dataset.j, ini, fim, texto: t.slice(ini, fim)});
  }, 260);
});
function acaoApr(a) {
  const d = selAp; if (!d) return; getSelection().removeAllRanges(); fecharMenuApr();
  aula.marcas = aula.marcas || {};
  if (a === 'marcar') {
    const m = aula.marcas[d.sid] = aula.marcas[d.sid] || {}, l = m[d.j] = m[d.j] || [];
    let ini = d.ini, fim = d.fim; for (let i = l.length - 1; i >= 0; i--) if (!(l[i][1] < ini || l[i][0] > fim)) { ini = Math.min(ini, l[i][0]); fim = Math.max(fim, l[i][1]); l.splice(i, 1); }
    l.push([ini, fim]); salvarAulaAtual(); irSlideMesmo(`${d.sid}|${d.j}|${ini}`);
  } else if (a === 'tirar') {
    const [sid, j, ini] = d.marca.split('|'); const l = ((aula.marcas[sid] || {})[j]) || []; const i = l.findIndex(x => x[0] === +ini); if (i > -1) l.splice(i, 1); salvarAulaAtual(); irSlideMesmo();
  } else if (a === 'buscar') painelBusca(d.texto);
}
function irSlideMesmo(novaMarca) {
  const t = $('.apr-tela', AP.el), sl = t.lastElementChild; sl.innerHTML = htmlSlide(AP.slides[AP.i]);
  if (novaMarca) { const m = sl.querySelector(`mark[data-sm="${novaMarca}"]`); if (m) m.classList.add('novo'); }
}
/* pesquisa por cima do slide; o resultado pode virar slide na hora */
async function painelBusca(q) {
  fecharMenuApr();
  const p = document.createElement('div'); p.className = 'apr-busca';
  p.innerHTML = `<div class="ab-in"><div class="ab-cab"><div class="busca">${SVGBUSCA}<input type="search" value="${esc(q)}" placeholder="Pesquisar nas obras" enterkeyhint="search" aria-label="Pesquisar nas obras"></div><button class="x" data-a="fechar" aria-label="Fechar pesquisa">${SVGX}</button></div><div class="ab-res"></div></div>`;
  AP.el.append(p);
  if (!RM) $('.ab-in', p).animate([{transform: 'translateX(100%)'}, {transform: 'none'}], {duration: 420, easing: 'cubic-bezier(.16,1,.3,1)'});
  const inp = $('input', p), res = $('.ab-res', p);
  const fechar = () => { if (RM) return p.remove(); $('.ab-in', p).animate([{transform: 'none'}, {transform: 'translateX(100%)'}], {duration: 260, easing: 'ease-in', fill: 'forwards'}).finished.then(() => p.remove()); };
  p.onclick = e => { if (e.target === p || e.target.closest('[data-a=fechar]')) fechar(); };
  const roda = async () => {
    const v = inp.value.trim(); if (v.length < 2) { res.innerHTML = '<p class="vazio">Escreva uma palavra, uma pergunta ou um número.</p>'; return; }
    res.innerHTML = '<p class="vazio"><span class="gira"></span>Procurando…</p>';
    let lista = [];
    const nb = numeroNaBusca(v);
    if (nb) { await carregar(nb.bid); const k = achar(nb.bid, nb.v); if (k) lista = [{k, livro: nb.bid}]; }
    else { const r = await Motor.consultar(v, {limite: 12}); lista = r.resultados || []; }
    await Promise.all([...new Set(lista.map(x => x.livro))].map(carregar));
    if (!lista.length) { res.innerHTML = `<p class="vazio">Não encontrei um trecho que responda bem a “${esc(v)}”.</p>`; return; }
    res.innerHTML = lista.map(x => { const it = itemDe(x.livro, x.k); if (!it) return ''; const pg = it.b.find(b => b[0] === 'pg'), tx = it.b.find(b => b[0] === 'r' || b[0] === 'p');
      return `<article class="ab-it" style="--cor:${BK[x.livro].cor}"><p class="sl-ref"><span class="tg">${BK[x.livro].sig}</span>${esc(rotulo(it))}</p>${pg ? `<b>${esc(pg[1])}</b>` : ''}${tx ? `<p>${esc(frasesIniciais(tx[1], 260))}</p>` : ''}
        <div class="ab-ac"><button class="b cta" data-agora="${x.livro}|${x.k}">Mostrar agora</button><button class="b" data-ver="${x.livro}|${x.k}">Ver no livro</button></div></article>`; }).join('');
  };
  inp.onkeydown = e => { if (e.key === 'Enter') { inp.blur(); roda(); } };
  res.onclick = e => {
    const ag = e.target.closest('[data-agora]'), ver = e.target.closest('[data-ver]');
    if (ver) { const [bid, k] = ver.dataset.ver.split('|'); return verNoLivro(bid, k); }
    if (!ag) return;
    const [bid, k] = ag.dataset.agora.split('|'), id = Date.now().toString(36);
    aula.extras = aula.extras || []; aula.extras.push({id, k, bid, depois: AP.slides[AP.i].id});
    salvarAulaAtual(); AP.slides = slidesDa(aula); fechar();
    const novo = AP.slides.findIndex(s => s.id.startsWith('x' + id)); irSlide(novo);
  };
  if (q) roda(); else setTimeout(() => inp.focus(), 300);
}
/* PDF: um slide por página, pelo "Salvar como PDF" do próprio celular */
async function baixarPDF() {
  const velho = $('#impressao'); if (velho) velho.remove();
  const box = document.createElement('div'); box.id = 'impressao';
  box.innerHTML = AP.slides.map(s => `<div class="imp-p">${htmlSlide(s)}</div>`).join('');
  document.body.append(box); document.documentElement.classList.add('imprimindo');
  await Promise.all([...box.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(ok => { i.onload = i.onerror = ok; setTimeout(ok, 8000); })));
  const titulo = document.title; document.title = aula.titulo + ' · Cepa';
  const fim = () => { document.title = titulo; document.documentElement.classList.remove('imprimindo'); box.remove(); removeEventListener('afterprint', fim); };
  addEventListener('afterprint', fim);
  try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (_) {}
  setTimeout(() => window.print(), 200);
}
