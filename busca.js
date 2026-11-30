/* Pesquisa inteligente da Cepa
 * Roda no próprio aparelho (num Web Worker), sem servidor e sem internet depois de carregado.
 * Só devolve trechos reais das obras: o motor nunca escreve texto, só aponta onde está.
 *
 * Como entende linguagem natural:
 *  1. normaliza (minúsculas, sem acento) e tira palavras vazias ("o que", "a gente", "por que"...);
 *  2. reduz cada palavra ao radical (morrer, morreu, morrem -> "morr");
 *  3. corrige erros leves de digitação comparando com o vocabulário real dos livros;
 *  4. reconhece assuntos pelo tesauro doutrinário (ex.: "para onde vamos quando morremos" ->
 *     morte, desencarnação, vida espiritual) e acrescenta os termos que Kardec usa;
 *  5. ranqueia com BM25 por campos: a pergunta de Kardec e os títulos pesam mais que o resto;
 *  6. exige uma correspondência mínima: sem resultado confiável, diz que não encontrou.
 */
(function (raiz) {
  'use strict';

  const semAcento = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const palavras = s => semAcento(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);

  // palavras vazias: artigos, preposições, pronomes, verbos auxiliares e jeitos de perguntar
  const VAZIAS = new Set(('a o e as os um uma uns umas de do da dos das no na nos nas em ao aos à às pelo pela pelos pelas por para pra pro com sem sob sobre entre ' +
    'que qual quais quem quando onde como porque por que pq oque cade porquê é eh ser sao são era foi sera será seria estar esta está estao estão estava ' +
    'ter tem têm tinha tenho temos ha há haver havia fazer faz fazem feito vai vao vão ir vamos vou vem vêm pode podem posso podemos poderia deve devem devo ' +
    'se me te nos vos lhe lhes eu tu ele ela eles elas voce você voces vocês a gente gente nós nos meu minha meus minhas seu sua seus suas nosso nossa nossos nossas ' +
    'isso isto aquilo esse essa este esta esses essas estes estas aquele aquela mais menos muito muita muitos muitas tao tão tanto tanta tantos tantas ' +
    'tambem também ja já ainda so só ate até apenas quanto quanta coisa coisas algo alguem alguém algum alguma alguns algumas todo toda todos todas tudo nada ' +
    'nao não sim mesmo mesma entao então depois antes agora sempre nunca existe existem acontece acontecem acontecer realmente verdade dizer diz explica ' +
    'fala falam falar diz dizem ensina ensinam ensinamento explica explicam respeito acerca quero queria gostaria '+
    'kardec livro allan espiritismo espirita espírita doutrina significa significado sobre funciona funcionar funcionam precisamos precisa preciso existir verdade certo errado').split(' '));

  const GENERICAS = new Set('pessoa pessoas gente homem homens mulher mulheres ser seres vida mundo tempo vez vezes dia dias ano anos outro outra outros outras diferente diferentes igual iguais mesmo mesmos coisa forma modo jeito parte tipo grande pequeno bom boa maior menor certos certas'.split(' '));

  /* radical em português (leve): tira plural, depois sufixos derivados e verbais */
  const PLURAL = [['oes', 'ao'], ['aes', 'ao'], ['ais', 'al'], ['eis', 'el'], ['ois', 'ol'], ['ns', 'm'], ['res', 'r'], ['zes', 'z'], ['les', 'l'], ['s', '']];
  const SUF = ['amentos', 'imentos', 'amento', 'imento', 'adores', 'adoras', 'adora', 'ador', 'icoes', 'acoes', 'acao', 'icao', 'ucao', 'encias', 'ancias', 'encia', 'ancia',
    'idades', 'idade', 'mente', 'ismos', 'ismo', 'istas', 'ista', 'aveis', 'iveis', 'avel', 'ivel', 'ando', 'endo', 'indo', 'ondo',
    'ariam', 'eriam', 'iriam', 'arao', 'erao', 'irao', 'aram', 'eram', 'iram', 'avam', 'ados', 'adas', 'idos', 'idas', 'amos', 'emos', 'imos', 'ava', 'iam',
    'ado', 'ada', 'ido', 'ida', 'ara', 'era', 'ira', 'ar', 'er', 'ir', 'ou', 'eu', 'iu', 'am', 'em', 'ao', 'a', 'o', 'e', 'i'];
  const cacheR = new Map();
  function radical(w) {
    let r = cacheR.get(w); if (r) return r;
    r = w;
    if (r.length > 3 && !/^\d+$/.test(r)) {
      const v = ['ariamos', 'eriamos', 'iriamos', 'avamos', 'iamos', 'amos', 'emos', 'imos', 'ados', 'adas', 'idos', 'idas', 'ais', 'eis', 'aste', 'este', 'iste'].find(s => r.length - s.length >= 3 && r.endsWith(s) && !(s === 'ais' || s === 'eis'));
      if (v) { r = r.slice(0, -v.length); cacheR.set(w, r); return r; }
      for (const [s, t] of PLURAL) if (r.length > s.length + 2 && r.endsWith(s)) { r = r.slice(0, -s.length) + t; break; }
      for (const s of SUF) if (r.length - s.length >= 3 && r.endsWith(s)) { r = r.slice(0, -s.length); break; }
    }
    cacheR.set(w, r); return r;
  }

  /* tesauro doutrinário: jeitos comuns de perguntar -> termos que aparecem nas obras.
     Cada assunto: nome (mostrado na tela), gatilhos (palavras ou expressões da pergunta) e termos (com peso). */
  const ASSUNTOS = [
    {nome: 'morte e desencarnação', g: ['morrer', 'morte', 'morreu', 'morremos', 'morrem', 'morto', 'mortos', 'falecer', 'faleceu', 'falecido', 'desencarnar', 'desencarne', 'desencarnou', 'desencarnacao', 'partiu', 'falecimento', 'obito'],
      t: [['morte', 1], ['desencarnacao', .9], ['separacao', .55], ['perturbacao', .5], ['alma', .35], ['corpo', .25]]},
    {nome: 'vida após a morte', g: ['para onde vamos', 'pra onde vamos', 'onde vamos', 'depois da morte', 'apos a morte', 'outro lado', 'outra vida', 'alem', 'vida eterna', 'existe vida'],
      t: [['alma apos a morte', 1], ['apos a morte', .8], ['volta da vida corporea a vida espiritual', .8], ['mundo dos espiritos', .9], ['mundo espirita', .8], ['volta a ser espirito', .9], ['vida', .4], ['futura', .7], ['erraticidade', .7], ['errante', .6], ['espiritual', .45], ['alma', .55], ['morte', .5], ['mundo', .3]]},
    {nome: '', g: ['~acontece', '~acontecer', '~acontecem', '~aconteceu', '~sucede'], t: [['suceder', .55], ['acontecer', .5], ['tornar', .3]]},
    {nome: 'sofrimento e provas', g: ['sofrer', 'sofrem', 'sofre', 'sofrimento', 'sofrimentos', 'dor', 'dores', 'dificuldade', 'dificuldades', 'problema', 'problemas', 'tristeza', 'aflicao', 'aflicoes', 'padecer', 'desgraca', 'desgracas', 'infelicidade', 'passam por', 'passar por', 'tragedia'],
      t: [['sofrimento', 1], ['aflicao', .9], ['aflito', .7], ['prova', .8], ['expiacao', .8], ['dor', .6], ['infelicidade', .5], ['vicissitude', .7], ['miseria', .4]]},
    {nome: '', g: ['pessoas boas', 'pessoa boa', 'gente boa', 'bons sofrem', 'justos sofrem', 'homem de bem', 'pessoas de bem'],
      t: [['causas das aflicoes', .9], ['bem aventurados os aflitos', .8], ['felicidade', .45], ['terra', .25], ['provas', .4], ['expiacao', .4], ['anterior', .3]]},
    {nome: 'ansiedade e aflições da alma', g: ['ansiedade', 'ansioso', 'ansiosa', 'angustia', 'angustiado', 'depressao', 'deprimido', 'desanimo', 'desanimado', 'preocupacao', 'medo', 'medos', 'tristeza', 'triste', 'desespero', 'solidao'],
      t: [['ansiedade', .9], ['angustia', .9], ['inquietacao', .7], ['desespero', .8], ['desanimo', .8], ['tristeza', .8], ['melancolia', .8], ['resignacao', .6], ['esperanca', .5], ['coragem', .4], ['tedio', .6]]},
    {nome: 'fim do mundo e regeneração', g: ['fim do mundo', 'mundo vai acabar', 'terra vai acabar', 'mundo acabar', 'apocalipse', 'juizo final', 'fim dos tempos', 'final dos tempos', 'transicao planetaria'],
      t: [['sao chegados os tempos', 1], ['chegados os tempos', 1], ['geracao nova', .8], ['nova geracao', .8], ['juizo final', .9], ['fim do mundo', 1], ['regeneracao', .8], ['transformacao', .5], ['humanidade', .3]]},
    {nome: 'eutanásia e abreviar a vida', g: ['eutanasia', 'abreviar a vida', 'desligar os aparelhos', 'morte assistida', 'apressar a morte'],
      t: [['apressando voluntariamente sua morte', 1], ['fim inevitavel', 1], ['agonizante', .8], ['abreviar', .5], ['agonia', .6], ['sofrimentos', .3]]},
    {nome: 'justiça divina', g: ['injustica', 'injusto', 'justo', 'justica', 'merecer', 'mereco', 'merece', 'por que deus permite', 'deus permite', 'castigo de deus'],
      t: [['justica', .9], ['prova', .5], ['expiacao', .6], ['causa', .4], ['merecimento', .6]]},
    {nome: 'pessoas de bem', g: ['pessoas boas', 'pessoa boa', 'gente boa', 'bons', 'boas', 'bondosos', 'homem bom'],
      t: [['bem', .35], ['homem de bem', .6], ['bom', .45], ['virtude', .45], ['justo', .35]]},
    {nome: 'família e laços de afeto', g: ['familia', 'familias', 'familiar', 'familiares', 'parente', 'parentes', 'pai', 'mae', 'pais', 'filho', 'filhos', 'filha', 'irmao', 'irmaos', 'avo', 'avos', 'esposa', 'marido', 'entes queridos', 'pessoas que amamos', 'quem amamos'],
      t: [['familia', 1], ['parente', .95], ['parentesco', .9], ['amigo', .5], ['laco', .7], ['afeicao', .6], ['simpatia', .55], ['pai', .5], ['filho', .5]]},
    {nome: 'reencontro depois da morte', g: ['encontrar', 'encontra', 'encontramos', 'reencontrar', 'reencontro', 'rever', 'revemos', 'ver de novo', 'reconhecer', 'reconhecem', 'juntos de novo', 'reunir'],
      t: [['reunir', .95], ['reconhecer', .85], ['encontrar', .8], ['rever', .7], ['reencontrar', .9], ['simpatia', .35]]},
    {nome: 'nascimento e escolha das provas', g: ['nascer', 'nascemos', 'nascimento', 'nasce', 'nasceu', 'escolher', 'escolhemos', 'escolha', 'familias diferentes', 'nascer pobre', 'nascer rico'],
      t: [['nascimento', .8], ['escolha', .8], ['prova', .5], ['reencarnacao', .5], ['encarnacao', .5], ['condicao', .35]]},
    {nome: 'reencarnação', g: ['reencarnacao', 'reencarnar', 'reencarnamos', 'reencarna', 'nascer de novo', 'vidas passadas', 'outras vidas', 'varias vidas', 'vida passada', 'renascer', 'renascimento', 'encarnacao', 'encarnacoes'],
      t: [['reencarnacao', 1], ['pluralidade', .8], ['existencia', .7], ['encarnacao', .7], ['renascer', .6], ['anterior', .4]]},
    {nome: 'conhecimento do futuro e destino', g: ['deus sabe', 'sabe tudo', 'saber o futuro', 'futuro', 'prever', 'previsao', 'destino', 'predestinado', 'esta escrito', 'tudo escrito', 'fatalidade'],
      t: [['futuro', .9], ['fatalidade', .9], ['previsao', .7], ['prever', .7], ['destino', .7], ['conhecimento', .3], ['presciencia', .8]]},
    {nome: 'Deus', g: ['deus', 'criador', 'existe deus', 'quem e deus'],
      t: [['deus', 1], ['causa primaria', .6], ['infinito', .4], ['atributo', .5], ['providencia', .5]]},
    {nome: 'animais', g: ['animal', 'animais', 'bicho', 'bichos', 'cachorro', 'cao', 'gato', 'pet', 'pets', 'cavalo'],
      t: [['animal', 1], ['instinto', .55], ['principio inteligente', .6], ['inteligencia', .35]]},
    {nome: 'perdão e indulgência', g: ['perdoar', 'perdao', 'perdoe', 'perdoamos', 'desculpar', 'magoa', 'mago', 'rancor', 'ofensa', 'ofensas', 'raiva', 'odio', 'vinganca', 'inimigo', 'inimigos'],
      t: [['perdao', 1], ['perdoar', 1], ['indulgencia', .8], ['ofensa', .8], ['inimigo', .7], ['misericordia', .7], ['rancor', .6], ['odio', .5], ['vinganca', .6]]},
    {nome: 'caridade', g: ['caridade', 'ajudar', 'ajuda', 'ajudamos', 'doar', 'doacao', 'esmola', 'proximo', 'fazer o bem', 'solidariedade'],
      t: [['caridade', 1], ['beneficencia', .8], ['proximo', .7], ['esmola', .7], ['amor', .4]]},
    {nome: 'suicídio', g: ['suicidio', 'suicida', 'se matar', 'se mata', 'se mataram', 'quem se mata', 'se suicida', 'tirar a propria vida', 'tirou a propria vida', 'se matou'],
      t: [['suicidio', 1], ['suicida', .9], ['voluntaria', .5]]},
    {nome: 'obsessão', g: ['obsessao', 'obsessor', 'encosto', 'perseguicao espiritual', 'espirito ruim', 'espiritos maus', 'possessao', 'possuido'],
      t: [['obsessao', 1], ['obsessor', .9], ['subjugacao', .8], ['fascinacao', .7], ['possesso', .7], ['possessao', .7]]},
    {nome: 'mediunidade e comunicação com os Espíritos', g: ['medium', 'mediuns', 'mediunidade', 'falar com os mortos', 'falar com mortos', 'comunicacao', 'comunicar', 'psicografia', 'psicografar', 'mensagem do alem', 'evocar', 'evocacao'],
      t: [['mediunidade', 1], ['medium', 1], ['comunicacao', .7], ['evocacao', .7], ['psicografia', .7], ['manifestacao', .5]]},
    {nome: 'sono e sonhos', g: ['sonho', 'sonhos', 'sonhar', 'sonhei', 'dormir', 'sono', 'dormindo'],
      t: [['sonho', 1], ['sono', .9], ['emancipacao', .7], ['desprendimento', .5]]},
    {nome: 'anjos da guarda e protetores', g: ['anjo da guarda', 'anjo', 'anjos', 'guia espiritual', 'mentor', 'protetor', 'protetores', 'quem nos protege'],
      t: [['anjo', .9], ['guarda', .6], ['protetor', .9], ['guia', .7], ['familiar', .3]]},
    {nome: 'céu, inferno e penas futuras', g: ['inferno', 'ceu', 'paraiso', 'purgatorio', 'castigo', 'castigos', 'punicao', 'penas eternas', 'condenacao', 'condenado', 'salvacao', 'diabo', 'demonio', 'demonios'],
      t: [['inferno', 1], ['ceu', .9], ['paraiso', .9], ['purgatorio', .9], ['pena', .9], ['castigo', .7], ['punicao', .6], ['recompensa', .5], ['eternidade', .5], ['demonio', .6]]},
    {nome: 'prece', g: ['rezar', 'reza', 'orar', 'oracao', 'oracoes', 'prece', 'preces', 'pedir a deus'],
      t: [['prece', 1], ['orar', .9], ['oracao', .9], ['pedir', .3]]},
    {nome: 'livre-arbítrio', g: ['livre arbitrio', 'liberdade', 'livres', 'escolhas', 'decidir', 'decisao'],
      t: [['livre', .8], ['arbitrio', 1], ['liberdade', .9], ['fatalidade', .5], ['vontade', .4]]},
    {nome: 'outros mundos', g: ['outros planetas', 'planeta', 'planetas', 'extraterrestre', 'extraterrestres', 'et', 'mundos habitados', 'vida em outros', 'outros mundos'],
      t: [['mundo', .6], ['planeta', .9], ['habitado', .9], ['pluralidade', .6]]},
    {nome: 'casamento', g: ['casamento', 'casar', 'casal', 'divorcio', 'separar', 'conjuge', 'alma gemea', 'almas gemeas', 'metade'],
      t: [['casamento', 1], ['divorcio', .9], ['uniao', .6], ['metade', .6], ['simpatia', .4]]},
    {nome: 'aborto', g: ['aborto', 'abortar', 'interromper a gravidez'], t: [['aborto', 1], ['gestacao', .6], ['nascer', .4]]},
    {nome: 'crianças e infância', g: ['crianca', 'criancas', 'infancia', 'bebe', 'bebes', 'filho pequeno', 'morte de criancas', 'criancas morrem'],
      t: [['infancia', .9], ['crianca', .9], ['prematura', .5], ['idade', .2]]},
    {nome: 'orgulho e egoísmo', g: ['orgulho', 'orgulhoso', 'egoismo', 'egoista', 'vaidade', 'soberba', 'inveja', 'ciume'],
      t: [['orgulho', 1], ['egoismo', 1], ['vaidade', .6], ['inveja', .6], ['ciume', .6]]},
    {nome: 'felicidade', g: ['feliz', 'felizes', 'felicidade', 'alegria', 'paz'],
      t: [['felicidade', 1], ['feliz', .8], ['ventura', .5], ['bem aventurado', .5], ['paz', .4]]},
    {nome: 'aparições e manifestações', g: ['fantasma', 'fantasmas', 'assombracao', 'assombrado', 'alma penada', 'aparicao', 'aparicoes', 'barulho', 'barulhos', 'ver espiritos', 'vultos', 'vulto'],
      t: [['aparicao', 1], ['manifestacao', .8], ['visivel', .5], ['batedor', .6], ['ruido', .6], ['assombrado', .7]]},
    {nome: 'curas e fluidos', g: ['cura', 'curar', 'doenca', 'doencas', 'doente', 'saude', 'magnetismo', 'fluido', 'fluidos'],
      t: [['cura', 1], ['curador', .8], ['doenca', .7], ['magnetismo', .7], ['fluido', .7], ['passe', .6]]},
    {nome: 'passe e magnetismo', g: ['~passe', '~passes', 'tomar passe', 'passe espirita', 'passes espiritas', 'dar passe', 'imposicao das maos'],
      t: [['imposicao das maos', 1], ['passes magneticos', 1], ['magnetizador', .9], ['magnetismo', .9], ['fluido', .6], ['cura', .5]]},
    {nome: 'Jesus', g: ['jesus', 'cristo', 'evangelho', 'mestre'], t: [['jesus', 1], ['cristo', .9]]},
    {nome: 'progresso e evolução espiritual', g: ['evoluir', 'evolucao', 'evolui', 'progredir', 'progresso', 'melhorar', 'aperfeicoar', 'crescer espiritualmente', 'reforma intima'],
      t: [['progresso', 1], ['progredir', .9], ['aperfeicoamento', .8], ['evolucao', .7], ['melhorar', .5]]},
    {nome: 'causa e efeito', g: ['carma', 'karma', 'lei de causa e efeito', 'lei do retorno', 'causa e efeito', 'colher o que planta', 'aqui se faz aqui se paga', 'pagar', 'divida', 'dividas', 'resgate', 'resgatar'],
      t: [['codigo penal da vida futura', 1], ['penas futuras', .7], ['expiacao', .9], ['reparacao', .8], ['arrependimento', .6], ['consequencia', .6], ['prova', .5], ['justica', .5], ['falta', .4]]},
    {nome: 'pena de morte e assassínio', g: ['pena de morte', 'matar alguem', 'matar uma pessoa', 'matar outra pessoa', 'assassinato', 'assassino', 'homicidio', 'guerra', 'guerras'],
      t: [['assassinio', .9], ['homicidio', .8], ['pena de morte', 1], ['guerra', .8], ['destruicao', .5]]},
    {nome: 'espíritos e almas', g: ['espirito', 'espiritos', 'alma', 'almas'], t: [['espirito', .45], ['alma', .6]]},
    {nome: 'trabalho', g: ['trabalho', 'trabalhar', 'emprego', 'ocioso', 'preguica'], t: [['trabalho', 1], ['ociosidade', .6], ['repouso', .4]]},
    {nome: 'riqueza e pobreza', g: ['dinheiro', 'rico', 'ricos', 'riqueza', 'pobre', 'pobres', 'pobreza', 'fortuna', 'miseria'],
      t: [['riqueza', 1], ['pobreza', .9], ['rico', .8], ['pobre', .8], ['fortuna', .6], ['miseria', .6], ['bens', .4]]}
  ];

  /* ---------- índice ---------- */
  // assuntos muito específicos: se a pergunta de Kardec trata de um deles e a pesquisa não, o trecho é sobre outra coisa
  const DESVIO = 'animal animais planta plantas vegetal vegetais criança crianças infância suicídio suicida sonho sonhos sono médium médiuns mediunidade gêmeos idiota idiotas louco loucura selvagens selvagem sexo sexos casamento guerra duelo aborto crime criminoso assassino assassínio mundos planeta planetas sol lua cometa magnetismo sonâmbulo sonambulismo êxtase visões aparições aparição mesa mesas pancadas escrita fluido perispírito antropofagia escravidão castas propriedade riqueza trabalho repouso eutanásia antropófagos parto embrião feto avarento avarentos avareza avaro avaros usura usurário'.split(' ');
  let DESV = null;
  const PESOS = {pg: 2.6, tit: 1.7, r: 1.1, p: 1, q: .8, k: .85, s: .4};
  const K1 = 1.2, B = .7;
  let U = [], POST = new Map(), DF = new Map(), VOC = new Map(), FORTE = new Map(), MEDIA = 1, PRONTO = false;
  const FRASES = new Map(), FORTES = new Map(), TITULOS = new Map(), PGS = new Map(), TITFREQ = new Map();    // texto normalizado inteiro, para expressões ("homem de bem", "pena de morte")

  function indexar(livros) {
    U = []; POST = new Map(); DF = new Map(); VOC = new Map(); FORTE = new Map();
    for (const L of livros) {
      for (const it of L.itens) {
        const cap = L.caps[it.c] || {};
        const campos = {pg: [], tit: [], r: [], p: [], q: [], k: [], s: []};
        for (const [t, x] of it.b) (campos[t] || campos.p).push(x);
        campos.tit.push(cap.t || '', it.s || '', it.ss || '');
        const tf = new Map(); let len = 0; const inteiro = [];
        for (const f in campos) {
          const txt = campos[f].join(' '); if (!txt) continue;
          const ws = palavras(txt); inteiro.push(ws.join(' '));
          if (ORIG.size < 60000) for (const o of txt.toLowerCase().match(/[a-zà-ÿ]+/g) || []) { const n = semAcento(o); if (!ORIG.has(n)) ORIG.set(n, o); }
          for (const w of ws) {
            VOC.set(w, (VOC.get(w) || 0) + 1);
            if (VAZIAS.has(w) || w.length < 2) continue;
            const r = radical(w); tf.set(r, (tf.get(r) || 0) + PESOS[f]); len += PESOS[f];
            if (f === 'pg' || f === 'tit') { let s = FORTE.get(r); if (!s) FORTE.set(r, s = new Set()); s.add(U.length); }
          }
        }
        const i = U.length;
        const pgr = new Set(palavras(campos.pg.join(' ')).filter(w => !VAZIAS.has(w) && w.length > 2 && !GENERICAS.has(w)).map(radical));
        DESV = DESV || new Set(DESVIO.map(w => radical(semAcento(w))));
        const desv = [...pgr].filter(r => DESV.has(r));
        U.push({k: it.k, bid: L.id, len, n: it.n, temPergunta: it.b.some(b => b[0] === 'pg'), pgN: pgr.size, desv});
        FRASES.set(i, ' ' + inteiro.join(' ') + ' ');
        FORTES.set(i, ' ' + palavras(campos.pg.join(' ') + ' ' + campos.tit.join(' ')).join(' ') + ' ');
        TITULOS.set(i, [it.s, it.ss].filter(Boolean).map(t => palavras(t).filter(w => !VAZIAS.has(w)).map(radical)));
        for (const t of TITULOS.get(i)) TITFREQ.set(t.join(' '), (TITFREQ.get(t.join(' ')) || 0) + 1);
        PGS.set(i, campos.pg.map(x => palavras(x).filter(w => !VAZIAS.has(w) && !/^\d+[a-z]?$/.test(w)).map(radical).join(' ')));
        for (const [r, v] of tf) { let l = POST.get(r); if (!l) POST.set(r, l = []); l.push(i, v); DF.set(r, (DF.get(r) || 0) + 1); }
      }
    }
    MEDIA = U.reduce((a, u) => a + u.len, 0) / U.length;
    PRONTO = true;
    return {unidades: U.length, vocabulario: VOC.size};
  }

  /* ---------- erros de digitação ---------- */
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({length: b.length + 1}, (_, j) => j), pp = null;
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let melhor = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
        cur.push(v); if (v < melhor) melhor = v;
      }
      if (melhor > max) return max + 1;
      pp = prev; prev = cur;
    }
    return prev[b.length];
  }
  const cacheC = new Map(), ORIG = new Map(); let DOUTR = null;   // ORIG: a grafia com acento, para mostrar a correção
  function perto(w, soDoutrina) {
    const max = w.length >= 8 ? 2 : 1; let best = null, bd = 9, bf = 0;
    for (const [v, f] of VOC) {
      if (f < 2 || Math.abs(v.length - w.length) > max || v[0] !== w[0] && max === 1) continue;
      if (soDoutrina && !DOUTR.has(v)) continue;
      const d = dist(w, v, max);
      if (d <= max && (d < bd || (d === bd && f > bf))) { best = v; bd = d; bf = f; }
    }
    return best;
  }
  function corrigir(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    if (cacheC.has(w)) return cacheC.get(w);
    if (!DOUTR) { DOUTR = new Set(); for (const A of ASSUNTOS) { for (const g of A.g) g.split(' ').forEach(x => DOUTR.add(x.replace('~', ''))); for (const [t] of A.t) t.split(' ').forEach(x => DOUTR.add(x)); } for (const x of [...DOUTR]) if (x.length < 4 || VAZIAS.has(x)) DOUTR.delete(x); }
    const fw = VOC.get(w) || 0; let r = w;
    // palavra rara ou inexistente perto de uma palavra espírita: "prese" -> prece, "carridade" -> caridade
    if (fw < 3 && !DOUTR.has(w)) r = perto(w, true) || w;
    // senão, só corrige o que não existe nos livros
    if (r === w && !fw && !POST.has(radical(w))) r = perto(w, false) || w;
    cacheC.set(w, r); return r;
  }

  /* ---------- consulta ---------- */
  function entender(q) {
    const bruto = palavras(q);
    const corr = []; const tokens = bruto.map(w => { const c = VAZIAS.has(w) ? w : corrigir(w); if (c !== w) corr.push([w, c]); return c; });
    const frase = ' ' + tokens.join(' ') + ' ';
    const conteudo = tokens.filter(w => !VAZIAS.has(w) && w.length > 1);
    // assuntos: gatilho por expressão (com espaços) ou por radical de palavra
    const rads = new Set(conteudo.map(radical));
    const casa = g => g[0] === '~' ? frase.includes(' ' + g.slice(1) + ' ') : g.includes(' ') ? frase.includes(' ' + g + ' ') : rads.has(radical(g));
    const assuntos = ASSUNTOS.filter(A => A.g.some(casa)).sort((a, b) => !a.nome - !b.nome);   // os sem nome (jeitos de perguntar) por último
    // expressões ("causa e efeito", "deus sabe"): as palavras delas que não são assunto por si só
    // passam a fazer parte do assunto, em vez de serem procuradas soltas
    const sozinha = w => assuntos.some(A => A.g.some(x => !x.includes(' ') && x[0] !== '~' && radical(x) === radical(w)));
    const absorvida = new Map();   // palavra -> assunto
    for (const A of assuntos) if (A.nome) for (const g of A.g) if ((g.includes(' ') || g[0] === '~') && casa(g))
      for (const w of g.replace('~', '').split(' ')) if (conteudo.includes(w) && !sozinha(w) && !absorvida.has(w)) absorvida.set(w, A);
    // termos: cada palavra da pergunta é um "conceito"; os termos do tesauro reforçam o conceito que os disparou
    const termos = new Map();        // radical -> {peso, grupo}
    const grupos = [];
    const add = (r, peso, g) => { if (!r || VAZIAS.has(r)) return; const e = termos.get(r); if (!e || e.peso < peso) termos.set(r, {peso, grupo: g}); };
    const grupoDe = new Map();
    for (const w of conteudo) {
      if (GENERICAS.has(w) || absorvida.has(w)) continue;
      if (grupoDe.has(w)) continue;
      const g = grupos.length; grupos.push(w); grupoDe.set(w, g); add(radical(w), 1, g);
    }
    const grupoAssunto = new Map();
    const frasesExtra = [];
    for (const A of assuntos) {
      // o assunto fica no grupo da palavra que o disparou (se houver), senão vira um grupo próprio
      const gat = [...grupoDe.keys()].find(w => A.g.some(x => !x.includes(' ') && x[0] !== '~' && radical(x) === radical(w)));
      const g = gat !== undefined ? grupoDe.get(gat) : A.nome ? grupos.push(A.nome) - 1 : (grupos.length ? 0 : grupos.push('') - 1);
      grupoAssunto.set(A, g);
      for (const [t, p] of A.t) {
        if (t.includes(' ')) frasesExtra.push([' ' + t + ' ', p * .8, g]);
        else add(radical(t), p * .92, g);
      }
    }
    for (const [w, A] of absorvida) add(radical(w), .5, grupoAssunto.get(A));
    for (const w of conteudo) if (GENERICAS.has(w)) add(radical(w), .35, -1);   // grupo -1: não entra na cobertura
    return {tokens, conteudo, termos, grupos, assuntos: assuntos.map(a => a.nome).filter(Boolean), correcoes: corr, frasesExtra, frase};
  }

  function buscar(q, opc = {}) {
    if (!PRONTO) return {erro: 'indice'};
    const E = entender(q);
    if (!E.termos.size && !E.frasesExtra.length) return {resultados: [], assuntos: [], correcoes: E.correcoes, vazio: true};
    const N = U.length, pont = new Map(), grupoHit = new Map(), forteHit = new Map(), porGrupo = new Map(), focoHit = new Map();
    for (const [r, {peso, grupo}] of E.termos) {
      const l = POST.get(r); if (!l) continue;
      const df = DF.get(r), idf = Math.log(1 + (N - df + .5) / (df + .5));
      for (let j = 0; j < l.length; j += 2) {
        const i = l[j], u = U[i]; if (opc.livro && u.bid !== opc.livro) continue;
        const tf = l[j + 1], s = peso * idf * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * u.len / MEDIA));
        let pg = porGrupo.get(i); if (!pg) porGrupo.set(i, pg = new Map());
        const ant = pg.get(grupo) || 0; pg.set(grupo, Math.max(ant, s) + Math.min(ant, s) * .25);
        pont.set(i, 1);
        let g = grupoHit.get(i); if (!g) grupoHit.set(i, g = new Map()); if (grupo >= 0) g.set(grupo, Math.max(g.get(grupo) || 0, Math.min(1, peso / .8)));
        const fs = FORTE.get(r); if (fs && fs.has(i) && grupo >= 0) { let h = forteHit.get(i); if (!h) forteHit.set(i, h = new Set()); h.add(grupo); if (peso >= .4) (focoHit.get(i) || focoHit.set(i, new Set()).get(i)).add(r); }
      }
    }
    for (const [i, pg] of porGrupo) { let t = 0; for (const v of pg.values()) t += v; pont.set(i, t); }
    // expressões exatas: bônus (só nos candidatos, para ser rápido)
    const cand = [...pont.keys()];
    const bigramas = [];
    for (let j = 0; j + 1 < E.conteudo.length; j++) bigramas.push(' ' + E.conteudo[j] + ' ' + E.conteudo[j + 1] + ' ');
    const qr = E.conteudo.map(radical);
    const exata = E.tokens.length > 1 ? ' ' + E.tokens.join(' ') + ' ' : null;
    for (const i of cand) {
      const txt = FRASES.get(i); let b = 0;
      for (const bg of bigramas) if (txt.includes(bg)) b += 1.2;
      for (const [f, p, g] of E.frasesExtra) if (txt.includes(f)) { b += p * 2.2; const gh = grupoHit.get(i); gh.set(g, Math.max(gh.get(g) || 0, Math.min(1, p / .8))); }
      if (exata && exata.length > 12 && txt.includes(exata)) b += FORTES.get(i).includes(exata) ? 8 : 4;
      if (qr.length) {
        // a pesquisa é o próprio título da seção, ou cabe inteira num título curto
        for (const t of TITULOS.get(i)) {
          if ((TITFREQ.get(t.join(' ')) || 0) > 12) continue;          // títulos repetidos ("Instruções dos Espíritos") não contam
          if (t.join(' ') === qr.join(' ')) b += 12; else if (t.length <= 4 && qr.every(x => t.includes(x))) b += 5;
        }
        if (PGS.get(i).includes(qr.join(' '))) b += 30;   // é a própria pergunta de Kardec ("Que é Deus?")
      }
      if (b) pont.set(i, pont.get(i) + b);
    }
    const G = E.grupos.length || 1;   // grupos genéricos (-1) não entram
    let lista = cand.map(i => {
      let soma = 0; for (const v of grupoHit.get(i).values()) soma += v;
      const cobN = grupoHit.get(i).size / G;     // quantos conceitos aparecem (para decidir se é confiável)
      const cob = soma / G, forte = (forteHit.get(i) || new Set()).size / G;
      // cobertura: trecho que responde a mais partes da pergunta sobe; se o assunto está na própria pergunta de Kardec
      // ou no título da seção, sobe mais; trechos de pergunta e resposta (LE) sobem um pouco
      const fo = U[i].pgN ? Math.min(1, (focoHit.get(i) || new Set()).size / Math.min(U[i].pgN, 6)) : 0;
      const fora = U[i].desv.length && U[i].desv.some(r => !E.termos.has(r)) ? .62 : 1;
      const s = pont.get(i) * (.35 + .65 * cob) * (1 + .7 * forte) * (U[i].temPergunta ? 1.05 + .45 * fo : 1) * fora;
      return {i, s, cob, cobN};
    }).sort((a, b) => b.s - a.s);
    if (!lista.length) return {resultados: [], assuntos: E.assuntos, correcoes: E.correcoes, vazio: true};
    // confiança: a melhor resposta precisa cobrir boa parte da pergunta e ter pontuação mínima
    const top = lista[0];
    // 1–3 conceitos: todos precisam aparecer; 4 ou mais: pelo menos 3 em 4 (ou 60%)
    const minCob = G <= 3 ? .95 : G === 4 ? .7 : .58;
    // modo livre (roteiro de aula): o texto é longo, nenhum trecho cobre tudo; vale o que tiver mais ligação
    const confiavel = opc.livre ? top.s >= 2 : top.s >= (opc.minimo || 3.2) && top.cobN >= minCob;
    if (!confiavel) return {resultados: [], assuntos: E.assuntos, correcoes: E.correcoes, vazio: true, fraco: true};
    lista = lista.filter(x => opc.livre ? x.s >= top.s * .2 : x.s >= top.s * .18 && x.cobN >= Math.min(minCob, .34)).slice(0, opc.limite || 40);
    const resultados = lista.map(x => {
      const rel = x.s / top.s;
      const nivel = rel >= .72 && x.cob >= .66 ? 3 : rel >= .42 ? 2 : 1;
      return {k: U[x.i].k, livro: U[x.i].bid, nivel, pont: +x.s.toFixed(2), cobertura: +x.cob.toFixed(2)};
    });
    // destaque: o que vale marcar no texto (as palavras da pesquisa e os sinônimos mais fortes)
    const destaque = [...E.termos].filter(([, t]) => t.peso >= .6).map(([r]) => r);
    return {resultados, assuntos: E.assuntos, correcoes: E.correcoes.map(([w, c]) => [w, ORIG.get(c) || c]), destaque, frases: E.frasesExtra.filter(f => f[1] >= .6).map(f => f[0].trim())};
  }

  const API = {indexar, buscar, entender, radical, palavras, semAcento, VAZIAS, ASSUNTOS};
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  raiz.BuscaCepa = API;

  // modo worker: carrega os livros, monta o índice e responde às consultas
  if (typeof WorkerGlobalScope !== 'undefined' && raiz instanceof WorkerGlobalScope) {
    let pronto = null;
    raiz.onmessage = async e => {
      const m = e.data;
      if (m.tipo === 'preparar') {
        pronto = pronto || Promise.all(m.livros.map(id => fetch(m.base + id + '.json').then(r => r.json()).then(d => (d.id = id, d))))
          .then(ls => indexar(ls));
        try { raiz.postMessage({tipo: 'pronto', info: await pronto}); } catch (err) { raiz.postMessage({tipo: 'erro', msg: String(err)}); }
      }
      if (m.tipo === 'buscar') {
        await pronto;
        raiz.postMessage({tipo: 'resultado', id: m.id, q: m.q, r: buscar(m.q, m.opc || {})});
      }
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
