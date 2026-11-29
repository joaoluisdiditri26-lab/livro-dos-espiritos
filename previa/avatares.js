// Avatares do app: ilustrações simples, uma por símbolo, todas no mesmo estilo
// (círculo de cor + figura em tons claros). viewBox 0 0 96 96.
window.AVATARES = [
  {id: 'videira', nome: 'Videira', svg: `
    <defs><radialGradient id="g-vid" cx=".35" cy=".3"><stop offset="0" stop-color="#a3284f"/><stop offset="1" stop-color="#6a1230"/></radialGradient></defs>
    <circle cx="48" cy="48" r="48" fill="url(#g-vid)"/>
    <path d="M47 82c-1-14 2-25 10-33" fill="none" stroke="#f3dcc0" stroke-width="4" stroke-linecap="round"/>
    <path d="M57 49c6-6 13-8 20-7" fill="none" stroke="#f3dcc0" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M30 40c-2-10 6-19 17-18 4 9-2 20-12 22-2 0-4-2-5-4z" fill="#7fb24a"/>
    <path d="M33 41c3-4 7-9 12-17" fill="none" stroke="#4f7d2b" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M66 30c8-3 15 2 15 10-7 4-15 2-17-5 0-2 0-4 2-5z" fill="#94c25a"/>
    <g fill="#f0c04a" stroke="#c9952a" stroke-width="1"><circle cx="58" cy="57" r="5.2"/><circle cx="68" cy="57" r="5.2"/><circle cx="63" cy="65" r="5.2"/><circle cx="53" cy="65" r="5.2"/><circle cx="58" cy="73" r="5.2"/></g>
    <g fill="#fff5d6" opacity=".7"><circle cx="56.5" cy="55.3" r="1.4"/><circle cx="66.5" cy="55.3" r="1.4"/><circle cx="61.5" cy="63.3" r="1.4"/><circle cx="51.5" cy="63.3" r="1.4"/><circle cx="56.5" cy="71.3" r="1.4"/></g>`},
  {id: 'livro', nome: 'Livro aberto', svg: `
    <defs><radialGradient id="g-liv" cx=".35" cy=".3"><stop offset="0" stop-color="#2f7484"/><stop offset="1" stop-color="#17434c"/></radialGradient></defs>
    <circle cx="48" cy="48" r="48" fill="url(#g-liv)"/>
    <path d="M14 36c12-4 24-3 34 4v34c-10-6-22-7-34-4z" fill="#fbf1de"/>
    <path d="M82 36c-12-4-24-3-34 4v34c10-6 22-7 34-4z" fill="#f2e3c7"/>
    <path d="M48 40v34" stroke="#d6bf98" stroke-width="1.5"/>
    <g stroke="#c7ad83" stroke-width="1.6" stroke-linecap="round"><path d="M20 44c8-2 15-1 22 2M20 51c8-2 15-1 22 2M20 58c8-2 15-1 22 2"/><path d="M76 44c-8-2-15-1-22 2M76 51c-8-2-15-1-22 2M76 58c-8-2-15-1-22 2"/></g>
    <g fill="#f5d77a"><path d="M48 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><circle cx="34" cy="22" r="1.6"/><circle cx="62" cy="22" r="1.6"/></g>`},
  {id: 'pomba', nome: 'Pomba', svg: `
    <defs><radialGradient id="g-pom" cx=".35" cy=".3"><stop offset="0" stop-color="#3d55a0"/><stop offset="1" stop-color="#1f2d5a"/></radialGradient></defs>
    <circle cx="48" cy="48" r="48" fill="url(#g-pom)"/>
    <circle cx="70" cy="26" r="9" fill="#f6dd8a" opacity=".9"/>
    <path d="M22 56c8 1 16-1 22-6 4-3 9-4 14-2l8 3-6 2c-3 9-12 16-24 16-6 0-11-2-14-6l6-1c-3-1-5-3-6-6z" fill="#ffffff"/>
    <path d="M40 52c-2-12 2-22 12-28 2 10-1 20-8 27z" fill="#e8eefc"/>
    <path d="M47 50c2-10 9-17 19-19-2 10-8 17-16 20z" fill="#ffffff"/>
    <circle cx="61" cy="49" r="1.5" fill="#1f2d5a"/>
    <path d="M66 51l6 1-6 2z" fill="#f0b64a"/>
    <path d="M68 55c4 2 6 5 6 8" fill="none" stroke="#7fb24a" stroke-width="2" stroke-linecap="round"/>
    <path d="M73 60c3-1 5 0 6 2-3 1-5 0-6-2z" fill="#7fb24a"/>`},
  {id: 'lamparina', nome: 'Lamparina', svg: `
    <defs><radialGradient id="g-lam" cx=".5" cy=".38"><stop offset="0" stop-color="#d79a2c"/><stop offset=".45" stop-color="#a86d14"/><stop offset="1" stop-color="#6f450c"/></radialGradient></defs>
    <circle cx="48" cy="48" r="48" fill="url(#g-lam)"/>
    <circle cx="48" cy="34" r="20" fill="#ffe7a3" opacity=".25"/>
    <path d="M48 20c6 7 7 12 4 16-2 3-6 3-8 0-3-4-2-9 4-16z" fill="#fff4cf"/>
    <path d="M48 27c3 4 3 7 1 9h-2c-2-2-2-5 1-9z" fill="#f6b73c"/>
    <path d="M47 38h2v6h-2z" fill="#5a3a10"/>
    <path d="M24 52c0-6 10-9 24-9s24 3 24 9c0 7-11 12-24 12-7 0-13-1-17-4l-9 2 5-6c-2-1-3-2-3-4z" fill="#f3dcc0"/>
    <path d="M70 52c5-1 8 2 7 6-1 3-4 4-7 3" fill="none" stroke="#f3dcc0" stroke-width="3" stroke-linecap="round"/>
    <path d="M34 66h28l-3 6H37z" fill="#e5c79f"/>
    <path d="M30 52c5 3 12 4 18 4s13-1 18-4" fill="none" stroke="#d4b48a" stroke-width="1.6"/>`},
  {id: 'sol', nome: 'Sol nascente', svg: `
    <defs><linearGradient id="g-sol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e98a4a"/><stop offset=".6" stop-color="#c65a3a"/><stop offset="1" stop-color="#8e3a2c"/></linearGradient><clipPath id="c-sol"><circle cx="48" cy="48" r="48"/></clipPath></defs>
    <g clip-path="url(#c-sol)"><rect width="96" height="96" fill="url(#g-sol)"/>
    <g stroke="#ffe2a8" stroke-width="3" stroke-linecap="round" opacity=".85"><path d="M48 22v-8M30 29l-5-6M66 29l5-6M20 44h-8M76 44h8"/></g>
    <circle cx="48" cy="52" r="20" fill="#ffd77a"/>
    <path d="M0 62c16-8 30-8 46-2s32 6 50-2v40H0z" fill="#6e2a35"/>
    <path d="M0 74c20-8 38-6 56 0s28 4 40-2v26H0z" fill="#4a1a26"/></g>`},
  {id: 'estrela', nome: 'Estrela', svg: `
    <defs><radialGradient id="g-est" cx=".35" cy=".3"><stop offset="0" stop-color="#34406e"/><stop offset="1" stop-color="#151b36"/></radialGradient></defs>
    <circle cx="48" cy="48" r="48" fill="url(#g-est)"/>
    <path d="M48 20l7.5 16 17.5 2-13 12 3.5 17.5L48 59l-15.5 8.5L36 50 23 38l17.5-2z" fill="#f6d36a"/>
    <path d="M48 26l5.6 12 12.9 1.5" fill="none" stroke="#fff3c4" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    <g fill="#fff"><circle cx="22" cy="24" r="1.6"/><circle cx="76" cy="20" r="1.3"/><circle cx="78" cy="66" r="1.8"/><circle cx="20" cy="68" r="1.2"/><circle cx="62" cy="80" r="1.3"/></g>`},
  {id: 'coracao', nome: 'Coração', svg: `
    <defs><radialGradient id="g-cor" cx=".35" cy=".3"><stop offset="0" stop-color="#d36a86"/><stop offset="1" stop-color="#8a2b46"/></radialGradient></defs>
    <circle cx="48" cy="48" r="48" fill="url(#g-cor)"/>
    <path d="M48 74C30 62 20 52 20 40c0-8 6-14 14-14 6 0 11 3 14 8 3-5 8-8 14-8 8 0 14 6 14 14 0 12-10 22-28 34z" fill="#fff1ec"/>
    <path d="M48 66c-1-9 2-16 8-21" fill="none" stroke="#7fb24a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M55 46c1-6 7-9 12-7-1 6-6 9-12 7z" fill="#7fb24a"/>
    <path d="M30 34c2-3 5-4 8-4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>`},
  {id: 'arvore', nome: 'Árvore', svg: `
    <defs><radialGradient id="g-arv" cx=".35" cy=".3"><stop offset="0" stop-color="#5a8e37"/><stop offset="1" stop-color="#2f5219"/></radialGradient></defs>
    <circle cx="48" cy="48" r="48" fill="url(#g-arv)"/>
    <path d="M45 84V58h6v26z" fill="#7a4e2c"/>
    <path d="M48 62l-9-8M48 60l8-7" stroke="#7a4e2c" stroke-width="3" stroke-linecap="round"/>
    <circle cx="48" cy="38" r="20" fill="#9fcf63"/>
    <circle cx="32" cy="48" r="13" fill="#8cc152"/>
    <circle cx="64" cy="48" r="13" fill="#8cc152"/>
    <circle cx="48" cy="52" r="12" fill="#7fb24a"/>
    <g fill="#f0c04a"><circle cx="40" cy="34" r="2.6"/><circle cx="58" cy="40" r="2.6"/><circle cx="36" cy="50" r="2.6"/><circle cx="62" cy="54" r="2.6"/><circle cx="50" cy="28" r="2.6"/></g>
    <path d="M30 84h36" stroke="#2a4716" stroke-width="3" stroke-linecap="round"/>`}
];
window.avatarSVG = (id, cls = '') => {
  const a = window.AVATARES.find(x => x.id === id) || window.AVATARES[0];
  return `<svg class="${cls}" viewBox="0 0 96 96" role="img" aria-label="${a.nome}">${a.svg}</svg>`;
};
