// Envia o lembrete diário da Cepa ("Vamos estudar o Evangelho de Jesus hoje?").
// Roda a cada 5 minutos pelo GitHub Actions. Cada pessoa que ativou o lembrete no app tem um documento
// em lembretes/{id} com a inscrição de push do celular, a hora escolhida e o fuso dela.
// As chaves de envio (VAPID) são criadas na primeira vez e ficam em config/vapid (ninguém lê pelo app);
// a parte pública vai para publico/vapid, que o app usa para se inscrever.
import admin from 'firebase-admin';
import webpush from 'web-push';

// A chave colada no GitHub pelo celular às vezes chega com o fim cortado ou com quebras a mais.
// Se o JSON não abrir inteiro, aproveita só os três campos que importam (sem nunca mostrar a chave no log).
function lerConta(txt) {
  if (!txt || !txt.trim()) return null;
  try { return JSON.parse(txt); } catch (_) {}
  const campo = n => { const m = txt.match(new RegExp('"' + n + '"\\s*:\\s*"([^"]+)"')); return m && m[1]; };
  const chave = txt.match(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/);
  const c = {project_id: campo('project_id'), client_email: campo('client_email'), private_key: chave && chave[0].replace(/\\n/g, '\n')};
  const falta = Object.entries(c).filter(([, v]) => !v).map(([k]) => k);
  if (falta.length) { console.log('::error::O segredo FIREBASE_SERVICE_ACCOUNT está incompleto (faltando: ' + falta.join(', ') + '). Gere uma chave nova e cole o arquivo inteiro.'); process.exit(1); }
  console.log('Aviso: o segredo não é um JSON completo, mas os campos necessários foram encontrados.');
  return c;
}
const conta = lerConta(process.env.FIREBASE_SERVICE_ACCOUNT);
if (!conta) { console.log('::notice::Lembretes ainda desligados: falta o segredo FIREBASE_SERVICE_ACCOUNT no repositório.'); process.exit(0); }
admin.initializeApp({credential: admin.credential.cert(conta)});
const db = admin.firestore();

const TITULO = 'Vamos estudar o Evangelho de Jesus hoje?';
const CORPO = 'Toque para abrir a Cepa e continuar de onde parou.';
const JANELA = 180;   // minutos: o GitHub às vezes atrasa a execução; quem não recebeu na hora certa recebe até 3 horas depois

let cfg = (await db.doc('config/vapid').get()).data();
if (!cfg) {
  const k = webpush.generateVAPIDKeys();
  cfg = {publica: k.publicKey, privada: k.privateKey, criado: admin.firestore.FieldValue.serverTimestamp()};
  await db.doc('config/vapid').set(cfg);
  console.log('Chaves de envio criadas.');
}
await db.doc('publico/vapid').set({chave: cfg.publica}, {merge: true});
webpush.setVapidDetails('https://joaoluisdiditri26-lab.github.io/livro-dos-espiritos/', cfg.publica, cfg.privada);

const agora = new Date();
const local = fuso => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(agora).map(x => [x.type, x.value]));
  return {dia: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute};
};
const teste = process.env.TESTE_ID || '';   // botão "Run workflow" com um id: manda só para ele, agora

const docs = await db.collection('lembretes').get();
let enviados = 0, removidos = 0, falhas = 0;
for (const d of docs.docs) {
  const x = d.data();
  let L; try { L = local(x.fuso || 'America/Sao_Paulo'); } catch (_) { L = local('America/Sao_Paulo'); }
  const alvo = x.hora * 60 + (x.minuto || 0), naHora = L.min >= alvo && L.min < alvo + JANELA && x.ultimo !== L.dia;
  if (teste ? d.id !== teste : !naHora) continue;
  try {
    await webpush.sendNotification(x.sub, JSON.stringify({titulo: TITULO, corpo: CORPO, abrir: x.abrir || './'}), {TTL: 6 * 3600, urgency: 'normal'});
    await d.ref.update({ultimo: L.dia}); enviados++;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { await d.ref.delete(); removidos++; }   // a pessoa desinstalou ou tirou a permissão
    else { falhas++; console.log('Falha em', d.id.slice(0, 8), e.statusCode || '', String(e.body || e.message).slice(0, 120)); }
  }
}
console.log(`Lembretes ativos: ${docs.size} · enviados agora: ${enviados} · inscrições vencidas removidas: ${removidos} · falhas: ${falhas}`);
