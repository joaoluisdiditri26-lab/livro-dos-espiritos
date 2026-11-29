// Conta opcional: login (Google ou e-mail/senha) e sincronização de
// marcador, favoritas e aulas no Firestore (documento usuarios/{uid}).
// Sem configuração ou sem internet, o app continua funcionando só no aparelho.
const cfg = window.FIREBASE_CONFIG;
const accBtn = document.getElementById('acc');
const dlg = document.getElementById('dlg');
const box = document.getElementById('dlgc');
document.getElementById('dlgx').onclick = () => dlg.close();

if (cfg && cfg.apiKey && window.LDE) iniciar().catch(() => { accBtn.hidden = true; });

async function iniciar() {
  const V = '10.12.2', B = `https://www.gstatic.com/firebasejs/${V}/`;
  const [{ initializeApp }, A, F] = await Promise.all([
    import(B + 'firebase-app.js'), import(B + 'firebase-auth.js'), import(B + 'firebase-firestore.js')
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app);
  auth.languageCode = 'pt-BR';
  let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch (_) { db = F.getFirestore(app); }

  let user = null, ref = null, unsub = null, timer = null, apagando = false, status = '';
  accBtn.hidden = false;
  accBtn.onclick = () => { desenhar(); dlg.showModal(); };
  A.getRedirectResult(auth).catch(() => {});

  const ERROS = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'Não achei conta com esse e-mail. Toque em “Criar conta”.',
    'auth/email-already-in-use': 'Esse e-mail já tem conta. Toque em “Entrar”.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
    'auth/invalid-email': 'Esse e-mail não parece certo. Confere e tenta de novo.',
    'auth/missing-password': 'Digite a senha.',
    'auth/too-many-requests': 'Muitas tentativas seguidas. Espere alguns minutos.',
    'auth/network-request-failed': 'Sem internet agora. Tente de novo quando conectar.',
    'auth/unauthorized-domain': 'Este endereço ainda não foi liberado no Firebase.',
    'auth/requires-recent-login': 'Por segurança, entre de novo e depois toque em apagar outra vez.'
  };
  const msgErro = e => ERROS[e && e.code] || 'Não deu certo agora. Tente de novo.';

  function rotulo() {
    accBtn.textContent = '';
    if (user) { const d = document.createElement('span'); d.className = 'dot'; accBtn.append(d, 'Minha conta'); }
    else accBtn.append('Entrar');
  }
  function setStatus(s) { status = s; if (dlg.open && user) desenhar(); }
  function msg(t, tipo) { const m = box.querySelector('.dmsg'); if (m) { m.textContent = t; m.className = 'dmsg' + (tipo ? ' ' + tipo : ''); } }

  // Salva o estado do aparelho na conta (com um pequeno atraso para juntar mudanças)
  function gravar() {
    if (!ref || apagando) return;
    setStatus(navigator.onLine ? 'sincronizando' : 'offline');
    F.setDoc(ref, { ...window.LDE.estado(), atualizado: F.serverTimestamp(), versao: 1 })
      .then(() => setStatus('ok')).catch(() => setStatus('erro'));
  }
  const push = () => { if (!ref || apagando) return; clearTimeout(timer); timer = setTimeout(gravar, 700); };

  A.onAuthStateChanged(auth, u => {
    if (unsub) { unsub(); unsub = null; }
    user = u; rotulo();
    // primeiro nome para a abertura ("Olá, Didi!")
    try {
      const nome = u ? ((u.displayName || '').trim().split(/\s+/)[0] || '') : '';
      if (nome) localStorage.setItem('cepa-nome', nome); else if (!u) localStorage.removeItem('cepa-nome');
    } catch (_) {}
    if (u && window.ev) window.ev('conectado');
    if (!u) { ref = null; window.LDE.setPush(null); if (dlg.open) desenhar(); return; }
    ref = F.doc(db, 'usuarios', u.uid);
    window.LDE.setPush(push);
    unsub = F.onSnapshot(ref, snap => {
      if (snap.metadata.hasPendingWrites || apagando) return;
      if (!snap.exists()) { gravar(); return; }
      if (window.LDE.aplicar(snap.data())) push(); else setStatus('ok');
    }, () => setStatus('erro'));
    if (dlg.open) desenhar();
  });

  const G = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function desenhar(confirmarApagar) {
    if (!user) {
      box.innerHTML = `<h2 id="dlgt">Entrar</h2>
<p>Entre para guardar marcador, favoritas e aulas na sua conta. Assim você não perde nada se trocar de celular ou reinstalar o app.</p>
<button class="gbtn" id="cg">${G}Continuar com Google</button>
<div class="or">ou com e-mail</div>
<form id="fe" novalidate>
<label class="fld">E-mail<input id="em" type="email" autocomplete="email" inputmode="email" required></label>
<label class="fld">Senha<input id="pw" type="password" autocomplete="current-password" minlength="6" required></label>
<div class="row2"><button class="cta" type="submit" id="be">Entrar</button><button class="btn" type="button" id="bc">Criar conta</button></div>
</form>
<button class="lnk" id="br">Esqueci minha senha</button>
<p class="dmsg" aria-live="polite"></p>
<p class="small">Ao entrar, você concorda com a <a href="privacidade.html">Política de privacidade</a>. O app continua funcionando sem conta.</p>`;
      const em = box.querySelector('#em'), pw = box.querySelector('#pw');
      const ocupado = b => box.querySelectorAll('button').forEach(x => x.disabled = b);
      box.querySelector('#cg').onclick = async () => {
        const prov = new A.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
        ocupado(true); msg('Abrindo o Google…');
        try { await A.signInWithPopup(auth, prov); dlg.close(); }
        catch (e) {
          if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) { await A.signInWithRedirect(auth, prov).catch(x => msg(msgErro(x), 'err')); }
          else if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) msg('');
          else msg(msgErro(e), 'err');
        } finally { ocupado(false); }
      };
      const comEmail = async criar => {
        ocupado(true); msg(criar ? 'Criando sua conta…' : 'Entrando…');
        try {
          if (criar) { await A.createUserWithEmailAndPassword(auth, em.value.trim(), pw.value); window.ev && window.ev('criou-conta'); }
          else await A.signInWithEmailAndPassword(auth, em.value.trim(), pw.value);
          dlg.close();
        } catch (e) { msg(msgErro(e), 'err'); } finally { ocupado(false); }
      };
      box.querySelector('#fe').onsubmit = e => { e.preventDefault(); comEmail(false); };
      box.querySelector('#bc').onclick = () => comEmail(true);
      box.querySelector('#br').onclick = async () => {
        if (!em.value.trim()) { msg('Digite seu e-mail acima e toque aqui de novo.', 'err'); em.focus(); return; }
        try { await A.sendPasswordResetEmail(auth, em.value.trim()); msg('Pronto! Se esse e-mail tiver conta, chega um link para criar uma senha nova. Olhe também o spam.', 'ok'); }
        catch (e) { msg(msgErro(e), 'err'); }
      };
      return;
    }
    const st = { ok: 'Tudo guardado na sua conta.', sincronizando: 'Sincronizando…', offline: 'Sem internet: está salvo no aparelho e vai para a conta quando a conexão voltar.', erro: 'Não consegui sincronizar agora. Seus dados continuam no aparelho.' }[status] || 'Conectado.';
    if (confirmarApagar) {
      box.innerHTML = `<h2 id="dlgt">Apagar conta?</h2>
<p>Isso apaga sua conta e tudo que está guardado na nuvem. O que está neste aparelho continua aqui. Não dá para desfazer.</p>
<div class="row2"><button class="cta" id="sim" style="background:#b3261e">Apagar de vez</button><button class="btn" id="nao">Cancelar</button></div>
<p class="dmsg" aria-live="polite"></p>`;
      box.querySelector('#nao').onclick = () => desenhar();
      box.querySelector('#sim').onclick = async () => {
        box.querySelectorAll('button').forEach(x => x.disabled = true); msg('Apagando…');
        apagando = true; clearTimeout(timer); if (unsub) { unsub(); unsub = null; }
        try { await F.deleteDoc(ref); await A.deleteUser(auth.currentUser); apagando = false; dlg.close(); }
        catch (e) {
          apagando = false;
          if (e.code === 'auth/requires-recent-login') { await A.signOut(auth); desenhar(); msg(ERROS['auth/requires-recent-login'], 'err'); }
          else { msg(msgErro(e), 'err'); box.querySelectorAll('button').forEach(x => x.disabled = false); }
        }
      };
      return;
    }
    box.innerHTML = `<h2 id="dlgt">Minha conta</h2>
<p>Conectado como <b class="who"></b></p>
<p class="dmsg ${status === 'erro' ? 'err' : status === 'ok' ? 'ok' : ''}" aria-live="polite"></p>
<div class="row2"><button class="btn" id="sair">Sair</button><button class="btn" id="ok">Fechar</button></div>
<button class="lnk danger" id="del">Apagar minha conta</button>
<p class="small"><a href="privacidade.html">Política de privacidade</a></p>`;
    box.querySelector('.who').textContent = user.email || user.displayName || 'sua conta';
    box.querySelector('.dmsg').textContent = st;
    box.querySelector('#sair').onclick = async () => { await A.signOut(auth); dlg.close(); };
    box.querySelector('#ok').onclick = () => dlg.close();
    box.querySelector('#del').onclick = () => desenhar(true);
  }
  addEventListener('online', () => { if (ref) push(); });
}
