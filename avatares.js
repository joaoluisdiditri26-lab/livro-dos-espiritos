// Avatares da Cepa: símbolos espíritas em traço dourado sobre um círculo na cor de cada obra.
// Cada um tem nome (aparece na escolha do perfil). viewBox 0 0 300 300.
(() => {
  const O = '#FFE3A0';
  const CORACAO = 'M150 244 C96 204 58 172 58 128 C58 98 80 76 108 76 C128 76 142 88 150 104 C158 88 172 76 192 76 C220 76 242 98 242 128 C242 172 204 204 150 244 Z';
  // mão aberta, palma para frente (traço no padrão 24×24, baseado no ícone "hand" da Lucide, licença ISC)
  const MAO = '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>';
  const T = `fill="none" stroke="${O}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"`;
  window.AVATARES = [
    {id: 'chico', nome: 'Boina e óculos do Chico', fundo: '#2C4FA6', desenho: `<g ${T}>
        <path transform="rotate(-9 150 112)" d="M58 128 C52 92 98 64 152 64 C206 64 250 90 244 124 C242 138 226 140 210 134 C176 124 124 124 90 136 C72 142 60 140 58 128 Z"/><path d="M150 64 v-16" transform="rotate(-9 150 112)"/>
        <circle cx="102" cy="196" r="40"/><circle cx="198" cy="196" r="40"/><path d="M142 188 Q150 180 158 188M62 192 h-16M238 192 h16"/></g>
        <g fill="${O}" opacity=".9"><circle cx="102" cy="196" r="26"/><circle cx="198" cy="196" r="26"/></g>`},
    {id: 'caridade', nome: 'Mão da caridade', fundo: '#8C1F3F', desenho: `<g ${T}>
        <path d="M36 214 C60 204 84 202 104 206 L150 214 C164 216 166 234 150 236 L118 236 M150 236 L192 240 C214 240 236 226 258 204 C268 194 282 206 274 218 C250 252 220 270 186 270 L104 270 C80 270 58 264 36 256"/>
        <path transform="translate(150 112) scale(.5) translate(-150 -160)" stroke-width="22" d="${CORACAO}"/></g>`},
    {id: 'agua', nome: 'Água fluidificada', fundo: '#2C6FA6', desenho: `<g ${T}>
        <path d="M92 112 L208 112 L192 252 Q190 266 176 266 L124 266 Q110 266 108 252 Z"/><path d="M106 166 C126 156 140 176 160 166 C176 158 186 162 196 166"/>
        <path d="M150 30 v40M126 44 l10 18M174 44 l-10 18"/></g>`},
    {id: 'lapis', nome: 'Lápis da psicografia', fundo: '#2F7D48', desenho: `<g ${T}>
        <path d="M58 92 L196 70 L226 244 L88 266 Z"/><path d="M90 140 L176 126M96 176 L150 168"/>
        <g transform="rotate(38 196 150)"><path d="M178 20 h40 v186 l-20 46 l-20 -46 Z M178 206 h40"/></g></g>`},
    {id: 'passe', nome: 'Passe', fundo: '#1F6F8C', desenho: `<g fill="none" stroke="${O}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
        <g transform="translate(150 52) scale(-6 6) rotate(-10 12 12)">${MAO}</g><g transform="translate(150 52) scale(6) rotate(-10 12 12)">${MAO}</g></g>
        <g fill="none" stroke="${O}" stroke-width="10" stroke-linecap="round"><path d="M110 222 c7 9 -7 18 0 27 s-7 18 0 27"/><path d="M150 226 c7 9 -7 18 0 27 s-7 18 0 27"/><path d="M190 222 c7 9 -7 18 0 27 s-7 18 0 27"/></g>`}
  ];
  // os avatares antigos (videira, livro…) passam a mostrar o primeiro da lista
  const claro = (h, t = .34) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - t) + 255 * t).toString(16).padStart(2, '0')).join('');
  let n = 0;
  window.avatarSVG = (id, cls = '') => {
    const a = window.AVATARES.find(x => x.id === id) || window.AVATARES[0], g = 'av' + (++n);
    return `<svg class="${cls}" viewBox="0 0 300 300" role="img" aria-label="${a.nome}"><defs><radialGradient id="${g}" cx=".32" cy=".24" r=".9"><stop offset="0" stop-color="${claro(a.fundo)}"/><stop offset=".62" stop-color="${a.fundo}"/></radialGradient></defs>
      <circle cx="150" cy="150" r="150" fill="${a.fundo}"/><circle cx="150" cy="150" r="150" fill="url(#${g})"/><g transform="translate(150 152) scale(.72) translate(-150 -150)">${a.desenho}</g></svg>`;
  };
})();
