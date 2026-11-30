// Conta opcional da Cepa: login (Google ou e-mail e senha) e sincronização no Firestore (documento usuarios/{uid}).
// Guarda o perfil, os marcadores de cada livro, as favoritas e as marcações com reflexões.
// Sem internet ou sem conta, o app continua funcionando só no aparelho (window.APP cuida dos dados locais).
const cfg = window.FIREBASE_CONFIG;
const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'Não achei conta com esse e-mail. Toque em “Criar conta nova”.',
  'auth/email-already-in-use': 'Esse e-mail já tem conta. Toque em “Entrar”.',
  'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
  'auth/invalid-email': 'Esse e-mail não parece certo. Confere e tenta de novo.',
  'auth/missing-password': 'Digite a senha.',
  'auth/missing-email': 'Digite o e-mail.',
  'auth/too-many-requests': 'Muitas tentativas seguidas. Espere alguns minutos.',
  'auth/network-request-failed': 'Sem internet agora. Tente de novo quando conectar.',
  'auth/unauthorized-domain': 'Este endereço ainda não foi liberado no Firebase.',
  'auth/requires-recent-login': 'Por segurança, saia, entre de novo e toque em apagar outra vez.',
  'auth/popup-closed-by-user': '',
  'auth/cancelled-popup-request': ''
};
const mensagem = e => (e && e.code in ERROS) ? ERROS[e.code] : (e && e.message === 'sem-firebase' ? 'Sem internet agora. Você pode continuar sem conta e entrar depois pelo seu perfil.' : 'Não deu certo agora. Tente de novo.');

const ouvintes = new Set();
const CONTA = window.CONTA = {
  user: null, status: '', pronto: null, mensagem,
  ouvir(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); },
  push() {}, google: falha, email: falha, reset: falha, sair: async () => {}, apagar: falha,
  // depois de entrar: espera a primeira leitura da nuvem (até 4 s) para saber se a pessoa já tinha perfil
  primeiraLeitura: () => Promise.resolve(null)
};
async function falha() { throw new Error('sem-firebase'); }
const avisa = () => ouvintes.forEach(f => { try { f(CONTA); } catch (_) {} });

CONTA.pronto = cfg && cfg.apiKey ? iniciar().catch(() => false) : Promise.resolve(false);

async function iniciar() {
  const V = '10.12.2', B = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{initializeApp}, A, F] = await Promise.all([import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')]);
  const app = initializeApp(cfg), auth = A.getAuth(app);
  auth.languageCode = 'pt-BR';
  let db; try { db = F.initializeFirestore(app, {localCache: F.persistentLocalCache({tabManager: F.persistentMultipleTabManager()})}); } catch (_) { db = F.getFirestore(app); }
  let ref = null, unsub = null, timer = null, apagando = false, leu = null, leuOk = () => {};
  A.getRedirectResult(auth).catch(() => {});
  const setStatus = s => { CONTA.status = s; avisa(); };

  function gravar() {
    if (!ref || apagando || !window.APP) return;
    setStatus(navigator.onLine ? 'sincronizando' : 'offline');
    F.setDoc(ref, {...window.APP.estado(), atualizado: F.serverTimestamp(), versao: 2}).then(() => setStatus('ok')).catch(() => setStatus('erro'));
  }
  CONTA.push = () => { if (!ref || apagando) return; clearTimeout(timer); timer = setTimeout(gravar, 800); };

  A.onAuthStateChanged(auth, u => {
    if (unsub) { unsub(); unsub = null; }
    CONTA.user = u ? {uid: u.uid, email: u.email || '', nome: ((u.displayName || '').trim().split(/\s+/)[0] || ''), provedor: (u.providerData[0] || {}).providerId === 'google.com' ? 'google' : 'email'} : null;
    if (!u) { ref = null; CONTA.status = ''; avisa(); return; }
    window.ev && window.ev('conectado');
    ref = F.doc(db, 'usuarios', u.uid);
    leu = new Promise(ok => { leuOk = ok; });
    unsub = F.onSnapshot(ref, snap => {
      if (snap.metadata.hasPendingWrites || apagando) return;
      const d = snap.exists() ? snap.data() : null;
      const diferente = d && window.APP ? window.APP.aplicar(d) : true;
      leuOk(d);
      if (!d || diferente) gravar(); else setStatus('ok');
    }, () => { leuOk(null); setStatus('erro'); });
    avisa();
  });
  CONTA.primeiraLeitura = () => leu ? Promise.race([leu, new Promise(ok => setTimeout(() => ok(null), 4000))]) : Promise.resolve(null);

  CONTA.google = async () => {
    const prov = new A.GoogleAuthProvider(); prov.setCustomParameters({prompt: 'select_account'});
    try { await A.signInWithPopup(auth, prov); }
    catch (e) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) { await A.signInWithRedirect(auth, prov); return; }
      throw e;
    }
  };
  CONTA.email = async (email, senha, criar) => {
    if (criar) { await A.createUserWithEmailAndPassword(auth, email, senha); window.ev && window.ev('criou-conta'); }
    else await A.signInWithEmailAndPassword(auth, email, senha);
  };
  CONTA.reset = email => A.sendPasswordResetEmail(auth, email);
  CONTA.sair = () => A.signOut(auth);
  CONTA.apagar = async () => {
    apagando = true; clearTimeout(timer); if (unsub) { unsub(); unsub = null; }
    try { await F.deleteDoc(ref); await A.deleteUser(auth.currentUser); }
    finally { apagando = false; }
  };
  addEventListener('online', () => { if (ref) CONTA.push(); });
  avisa();
  return true;
}
