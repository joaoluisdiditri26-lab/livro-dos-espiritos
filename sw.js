// Guarda o app e o livro no aparelho para funcionar sem internet.
// Ao mudar qualquer arquivo, aumente a versão abaixo.
const VERSAO = 'cepa-v19';
const FONTES = 'lde-fontes';
const ARQUIVOS = [
  './', './index.html', './busca.js', './avatares.js', './manifest.webmanifest', './conta.js', './firebase-config.js', './privacidade.html',
  './fontes/literata.woff', './fontes/literata-italico.woff', './fontes/inter.woff',
  './icones/v2/icone-192.png', './icones/v2/icone-512.png', './icones/v2/icone-maskable-512.png', './icones/v2/icone-apple-180.png', './icones/v2/favicon-48.png',
  './icones/v2/simbolo-192.png', './icones/v2/simbolo-512.png', './icones/v2/marca-icone-192.png', './icones/v2/marca.svg', './icones/grao.png', './icones/v2/badge-96.png', './icones/kardec-livro.webp?v=4', './icones/kardec-lupa.webp?v=4'
];

// Os livros (uns 4 MB) são guardados em seguida, sem segurar a instalação: assim o app fica pronto na hora
// (o que também deixa as notificações funcionarem logo) e os livros chegam logo depois.
const LIVROS = ['./livros/le.json', './livros/lm.json', './livros/ese.json', './livros/ci.json', './livros/gen.json'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
// REV_LIVROS: aumente quando o texto de algum livro for corrigido; aí os livros guardados são baixados de novo
const REV_LIVROS = '2';
const guardarLivros = () => caches.open(VERSAO).then(async c => {
  const marca = await c.match('./livros/_rev'), rev = marca ? await marca.text() : '';
  if (rev !== REV_LIVROS) {
    // baixa a versão corrigida; se falhar (sem internet), fica com a guardada até a próxima vez
    const ok = await Promise.all(LIVROS.map(u => fetch(u, {cache: 'reload'}).then(r => r.ok ? c.put(u, r).then(() => true) : false).catch(() => false)));
    if (ok.every(Boolean)) await c.put('./livros/_rev', new Response(REV_LIVROS));
    return;
  }
  await Promise.all(LIVROS.map(u => c.match(u).then(h => h || c.add(u).catch(() => {}))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const novo = await caches.open(VERSAO);
    for (const k of await caches.keys()) {
      if (k === VERSAO || k === FONTES) continue;
      // os livros já baixados passam para a versão nova (continuam funcionando sem internet)
      const velho = await caches.open(k);
      for (const u of [...LIVROS, './livros/_rev']) { const h = await velho.match(u); if (h && !(await novo.match(u))) await novo.put(u, h); }
      await caches.delete(k);
    }
    await self.clients.claim();
    guardarLivros();
  })());
});

// Busca no site sem usar cópia velha do navegador. Se o endereço redireciona (ex.: /links -> /links/),
// devolve o redirecionamento para o navegador seguir (o Chrome recusa página "já redirecionada" vinda do service worker).
const daRede = req => fetch(req.url, {cache: 'no-cache', credentials: 'same-origin'}).then(r => r.redirected ? Response.redirect(r.url, 302) : r);

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fontes do Google e biblioteca do login: usa a guardada e atualiza por trás.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com' || (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/'))) {
    e.respondWith(caches.open(FONTES).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }

  if (url.origin !== location.origin) return;

  // A prévia do novo layout não usa nada guardado: sempre a versão mais nova do site.
  if (url.pathname.includes('/previa/')) {
    e.respondWith(daRede(req));
    return;
  }

  // Páginas: tenta a rede (para pegar atualizações) e cai no guardado sem internet.
  if (req.mode === 'navigate') {
    // só a página do app vira a cópia sem internet (outras páginas não podem tomar o lugar dela)
    const raiz = new URL(self.registration.scope).pathname;
    const ehApp = url.pathname === raiz || url.pathname === raiz + 'index.html';
    // no-cache: confere com o site a cada abertura (sem ficar preso numa cópia velha do navegador)
    e.respondWith(daRede(req).then(r => {
      if (ehApp && r.ok && r.type !== 'opaqueredirect' && r.status === 200) { const copy = r.clone(); caches.open(VERSAO).then(c => c.put('./index.html', copy)); }
      return r;
    }).catch(() => caches.match(ehApp ? './index.html' : req).then(h => h || caches.match('./index.html'))));
    return;
  }

  // Demais arquivos: guardado primeiro.
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(VERSAO).then(c => c.put(req, copy)); }
    return r;
  })));
});

// Lembrete diário: a notificação chega pelo serviço de push do celular, mesmo com o app fechado.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = {corpo: e.data ? e.data.text() : ''}; }
  const titulo = d.titulo || 'Vamos estudar o Evangelho de Jesus hoje?';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.corpo || 'Toque para abrir a Cepa e continuar de onde parou.',
    icon: './icones/v2/marca-icone-192.png', badge: './icones/v2/badge-96.png',
    tag: 'lembrete-diario', renotify: true, lang: 'pt-BR',
    data: {abrir: d.abrir || './'}
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.abrir) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(cs => {
    const aberto = cs.find(c => c.url.split('#')[0] === alvo.split('#')[0]);
    if (aberto) return aberto.focus();
    return self.clients.openWindow(alvo);
  }));
});
