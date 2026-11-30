// Carteiro da Cepa: a cada minuto, manda o lembrete diário ("Vamos estudar o Evangelho de Jesus hoje?")
// para quem escolheu aquele horário no app. Roda no Cloudflare Workers (Cron Trigger), sem bibliotecas.
//
// Como funciona:
//  1. entra no Firestore com a conta de serviço do Firebase (segredo FIREBASE_SERVICE_ACCOUNT);
//  2. lê os lembretes (lembretes/{id}: hora, minuto, fuso, último dia enviado e o endereço de push do aparelho);
//  3. para quem chegou a hora e ainda não recebeu hoje, manda um "toque" de push vazio, assinado com as
//     chaves VAPID de config/vapid. O próprio app (sw.js) mostra a notificação com o texto do lembrete;
//  4. marca o dia como enviado (ou apaga a inscrição, se o aparelho desinstalou ou tirou a permissão).
//
// Limites do plano grátis: 50 chamadas de rede por execução. Por isso cada minuto manda no máximo ~40
// lembretes; se mais gente escolheu o mesmo horário, o resto sai nos minutos seguintes (janela de 3 horas).

const JANELA = 180;         // minutos depois do horário em que ainda vale mandar (se algo atrasar)
const MAX_ENVIOS = 40;      // por execução (cada envio é 1 chamada de rede)
const TTL = 6 * 3600;       // o celular desligado recebe quando ligar, até 6 h depois

export default {
  async scheduled(evento, env, ctx) { ctx.waitUntil(rodar(env).catch(e => console.log('Erro no carteiro:', e && e.message))); },
  // abrir o endereço do carteiro mostra só um "ok" (útil para ver se está no ar)
  async fetch() { return new Response('Carteiro da Cepa no ar.', {headers: {'content-type': 'text/plain; charset=utf-8'}}); }
};

export async function rodar(env, agora = new Date(), rede = fetch) {
  const conta = lerConta(env.FIREBASE_SERVICE_ACCOUNT);
  const token = await tokenGoogle(conta, rede);
  const base = `https://firestore.googleapis.com/v1/projects/${conta.project_id}/databases/(default)/documents`;
  const H = {authorization: 'Bearer ' + token};
  const pega = async u => { const r = await rede(u, {headers: H}); if (!r.ok) throw new Error('Firestore ' + r.status + ' ' + (await r.text()).slice(0, 200)); return r.json(); };

  const cfg = (await pega(base + '/config/vapid')).fields || {};
  const vapid = {publica: cfg.publica && cfg.publica.stringValue, privada: cfg.privada && cfg.privada.stringValue};
  if (!vapid.publica || !vapid.privada) throw new Error('faltam as chaves em config/vapid');

  // só os campos necessários, para gastar pouco
  const campos = ['hora', 'minuto', 'fuso', 'ultimo', 'sub.endpoint'].map(f => 'mask.fieldPaths=' + encodeURIComponent(f)).join('&');
  const docs = []; let pagina = '';
  do {
    const j = await pega(`${base}/lembretes?pageSize=300&${campos}${pagina ? '&pageToken=' + encodeURIComponent(pagina) : ''}`);
    docs.push(...(j.documents || [])); pagina = j.nextPageToken || '';
  } while (pagina);

  const escritas = []; let enviados = 0, removidos = 0, falhas = 0, esperando = 0;
  for (const d of docs) {
    const f = d.fields || {};
    const endpoint = f.sub && f.sub.mapValue && f.sub.mapValue.fields && f.sub.mapValue.fields.endpoint && f.sub.mapValue.fields.endpoint.stringValue;
    if (!endpoint || !/^https:\/\//.test(endpoint)) continue;   // inscrição incompleta: ignora (nunca apaga por engano)
    const L = horaLocal(agora, (f.fuso && f.fuso.stringValue) || 'America/Sao_Paulo');
    const alvo = +(f.hora && f.hora.integerValue || 0) * 60 + +(f.minuto && f.minuto.integerValue || 0);
    const ultimo = f.ultimo && f.ultimo.stringValue;
    if (!(L.min >= alvo && L.min < alvo + JANELA && ultimo !== L.dia)) continue;
    if (enviados + falhas >= MAX_ENVIOS) { esperando++; continue; }
    try {
      const r = await rede(endpoint, {method: 'POST', headers: {authorization: await cabecalhoVapid(endpoint, vapid), ttl: String(TTL), urgency: 'normal'}, body: ''});
      if (r.status === 404 || r.status === 410) { escritas.push({delete: d.name}); removidos++; }
      else if (r.ok) { escritas.push({update: {name: d.name, fields: {ultimo: {stringValue: L.dia}}}, updateMask: {fieldPaths: ['ultimo']}}); enviados++; }
      else { falhas++; console.log('Falha ao enviar', d.name.split('/').pop().slice(0, 8), r.status, (await r.text()).slice(0, 120)); }
    } catch (e) { falhas++; console.log('Falha de rede', d.name.split('/').pop().slice(0, 8), e && e.message); }
  }
  if (escritas.length) {
    const r = await rede(base.replace(/\/documents$/, '/documents:commit'), {method: 'POST', headers: {...H, 'content-type': 'application/json'}, body: JSON.stringify({writes: escritas})});
    if (!r.ok) console.log('Falha ao marcar enviados', r.status, (await r.text()).slice(0, 200));
  }
  const resumo = {lembretes: docs.length, enviados, removidos, falhas, esperando};
  if (enviados || removidos || falhas || esperando) console.log('Carteiro:', JSON.stringify(resumo));
  return resumo;
}

/* ---------- conta de serviço do Firebase → token de acesso do Google ---------- */
let tokenCache = null;
function lerConta(txt) {
  if (!txt) throw new Error('falta o segredo FIREBASE_SERVICE_ACCOUNT');
  try { const c = JSON.parse(txt); if (c.private_key && c.client_email && c.project_id) return c; } catch (_) {}
  // colado pelo celular às vezes chega cortado: aproveita os três campos que importam
  const campo = n => { const m = txt.match(new RegExp('"' + n + '"\\s*:\\s*"([^"]+)"')); return m && m[1]; };
  const chave = txt.match(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/);
  const c = {project_id: campo('project_id'), client_email: campo('client_email'), private_key: chave && chave[0].replace(/\\n/g, '\n')};
  if (!c.project_id || !c.client_email || !c.private_key) throw new Error('o segredo FIREBASE_SERVICE_ACCOUNT está incompleto');
  return c;
}
async function tokenGoogle(conta, rede) {
  const agora = Math.floor(Date.now() / 1000);
  if (tokenCache && tokenCache.ate > agora + 120) return tokenCache.token;
  const pem = conta.private_key.replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const chave = await crypto.subtle.importKey('pkcs8', b64(pem), {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
  const jwt = await assinar({alg: 'RS256', typ: 'JWT'}, {iss: conta.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600}, chave, {name: 'RSASSA-PKCS1-v1_5'});
  const r = await rede('https://oauth2.googleapis.com/token', {method: 'POST', headers: {'content-type': 'application/x-www-form-urlencoded'}, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt});
  if (!r.ok) throw new Error('Google recusou a conta de serviço: ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json();
  tokenCache = {token: j.access_token, ate: agora + (j.expires_in || 3600)};
  return j.access_token;
}

/* ---------- VAPID: a assinatura que prova ao serviço de push que o envio é da Cepa ---------- */
const vapidCache = new Map();
async function cabecalhoVapid(endpoint, vapid) {
  const aud = new URL(endpoint).origin, agora = Math.floor(Date.now() / 1000);
  const c = vapidCache.get(aud); if (c && c.ate > agora + 600) return c.h;
  const pub = b64url(vapid.publica);
  const jwk = {kty: 'EC', crv: 'P-256', d: vapid.privada, x: b64urlDe(pub.slice(1, 33)), y: b64urlDe(pub.slice(33, 65)), ext: true};
  const chave = await crypto.subtle.importKey('jwk', jwk, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const ate = agora + 12 * 3600;
  const jwt = await assinar({typ: 'JWT', alg: 'ES256'}, {aud, exp: ate, sub: 'https://cepa.app.br/'}, chave, {name: 'ECDSA', hash: 'SHA-256'});
  const h = `vapid t=${jwt}, k=${vapid.publica}`;
  vapidCache.set(aud, {h, ate});
  return h;
}

/* ---------- utilidades ---------- */
async function assinar(cab, corpo, chave, alg) {
  const enc = o => b64urlDe(new TextEncoder().encode(JSON.stringify(o)));
  const txt = enc(cab) + '.' + enc(corpo);
  const sig = await crypto.subtle.sign(alg, chave, new TextEncoder().encode(txt));
  return txt + '.' + b64urlDe(new Uint8Array(sig));
}
function horaLocal(agora, fuso) {
  let p; try { p = new Intl.DateTimeFormat('en-CA', {timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(agora); }
  catch (_) { p = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(agora); }
  const o = Object.fromEntries(p.map(x => [x.type, x.value]));
  return {dia: `${o.year}-${o.month}-${o.day}`, min: (+o.hour % 24) * 60 + +o.minute};
}
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const b64url = s => b64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const b64urlDe = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
