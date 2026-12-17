// js/santa.js — EVOLUTION v8.6 · Papai Noel no treno sobre o card "Total liquido"
// v8.6: agora ele fica SENTADO dentro de um treno apoiado na beirada do card
// (antes as pernas soltas nao davam a ideia de que ele estava sentado).
// Ligado/desligado pelo js/holiday.js junto com o tema de Natal (so em dezembro
// e se a chave de Natal do painel ADM estiver ligada).
// Tudo por requestAnimationFrame (sobrevive ao Modo de Pouca Energia do iPhone).
(function () {
    'use strict';
    const NS = 'http://www.w3.org/2000/svg';
    const raf = window.requestAnimationFrame.bind(window);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const sm = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const win = (a, b, c, d, t) => sm(a, b, t) * (1 - sm(c, d, t)); // sobe em a..b, desce em c..d
    const backOut = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
    const rand = (a, b) => a + Math.random() * (b - a);

    // ---------- desenho ----------
    // viewBox 0 0 160 170. A beirada do card fica em y = 120.
    const SVG = `
<svg viewBox="0 0 160 170" xmlns="${NS}" overflow="visible">
<defs>
  <radialGradient id="esCoat" cx="42%" cy="35%" r="75%"><stop offset="0" stop-color="#f0464f"/><stop offset=".55" stop-color="#d42a36"/><stop offset="1" stop-color="#9c1823"/></radialGradient>
  <linearGradient id="esSleeve" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b81f2b"/><stop offset=".5" stop-color="#e23a45"/><stop offset="1" stop-color="#a51b26"/></linearGradient>
  <radialGradient id="esSkin" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#ffe3cf"/><stop offset="1" stop-color="#efb594"/></radialGradient>
  <linearGradient id="esFur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe6ef"/></linearGradient>
  <radialGradient id="esHat" cx="40%" cy="40%" r="80%"><stop offset="0" stop-color="#ee414b"/><stop offset="1" stop-color="#a61b27"/></radialGradient>
  <linearGradient id="esSack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c99257"/><stop offset=".6" stop-color="#9a6533"/><stop offset="1" stop-color="#734520"/></linearGradient>
  <linearGradient id="esBoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3335"/><stop offset="1" stop-color="#151214"/></linearGradient>
  <radialGradient id="esGold" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#f2c84b"/><stop offset="1" stop-color="#b98a1c"/></radialGradient>
  <linearGradient id="esSled" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2404b"/><stop offset=".55" stop-color="#b8222e"/><stop offset="1" stop-color="#7f1520"/></linearGradient>
  <linearGradient id="esRunner" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b98a1c"/><stop offset=".5" stop-color="#f6d46a"/><stop offset="1" stop-color="#b98a1c"/></linearGradient>
  <clipPath id="esSeatClip"><rect x="-60" y="-200" width="300" height="310"/></clipPath>
  <clipPath id="esCoatClip"><ellipse cx="80" cy="99" rx="28" ry="26"/></clipPath>
</defs>

<ellipse class="es-shadow" cx="80" cy="121.5" rx="70" ry="3.2" fill="rgba(0,0,0,.22)"/>
<g class="es-all">
<!-- tudo que fica "dentro" do treno e cortado na altura do assento -->
<g clip-path="url(#esSeatClip)">

<!-- saco: boca (interior) e dinheiro aparecendo — ficam ATRAS do braco -->
<g transform="translate(40 112) scale(.72) translate(-40 -112)"><g class="es-sack-back">
  <ellipse cx="33" cy="82.5" rx="16" ry="4.2" fill="#4a2a10"/>
  <g class="es-peek">
    <rect x="22" y="72" width="18" height="10" rx="1.5" fill="#4fb36f" stroke="#2f7d4a" stroke-width=".8" transform="rotate(-20 31 77)"/>
    <rect x="28" y="73" width="18" height="10" rx="1.5" fill="#5cc07c" stroke="#2f7d4a" stroke-width=".8" transform="rotate(14 37 78)"/>
    <circle cx="24" cy="81" r="4.2" fill="url(#esGold)" stroke="#a87b16" stroke-width=".7"/>
    <circle cx="41" cy="81.5" r="4.2" fill="url(#esGold)" stroke="#a87b16" stroke-width=".7"/>
  </g>
</g></g>

<g class="es-body">
  <!-- braco esquerdo (do lado do saco) — atras do casaco -->
  <g class="es-arm es-arm-l">
    <rect x="-6" y="-3" width="12" height="25" rx="6" fill="url(#esSleeve)"/>
    <rect x="-7" y="17" width="14" height="6" rx="3" fill="url(#esFur)"/>
    <g class="es-mitt"><ellipse cx="0" cy="27" rx="6" ry="6.4" fill="#1f6b43"/><ellipse cx="-5" cy="24.5" rx="2.4" ry="3.4" fill="#1f6b43" transform="rotate(-25 -5 24.5)"/><ellipse cx="-1.5" cy="25" rx="2.5" ry="2" fill="rgba(255,255,255,.18)"/></g>
    <g class="es-fan" opacity="0">
      <g transform="translate(0 33)">
        <rect x="-11" y="-5" width="22" height="11" rx="1.6" fill="#4fb36f" stroke="#2f7d4a" stroke-width=".8" transform="rotate(-22)"/>
        <rect x="-11" y="-5" width="22" height="11" rx="1.6" fill="#57bb76" stroke="#2f7d4a" stroke-width=".8" transform="rotate(0)"/>
        <rect x="-11" y="-5" width="22" height="11" rx="1.6" fill="#62c582" stroke="#2f7d4a" stroke-width=".8" transform="rotate(22)"/>
        <circle cx="0" cy="0.5" r="3.2" fill="#e9f7ec" stroke="#2f7d4a" stroke-width=".6"/>
      </g>
    </g>
  </g>

  <!-- casaco -->
  <ellipse cx="80" cy="99" rx="28" ry="26" fill="url(#esCoat)"/>
  <g clip-path="url(#esCoatClip)">
    <rect x="75" y="70" width="10" height="60" fill="url(#esFur)"/>
    <rect x="50" y="102" width="60" height="7.5" fill="#1d1a1c"/>
    <path d="M50 120 q5 -5 10 0 q5 -5 10 0 q5 -5 10 0 q5 -5 10 0 q5 -5 10 0 q5 -5 10 0 v10 h-60 z" fill="url(#esFur)"/>
  </g>
  <rect x="73" y="100" width="14" height="11.5" rx="2.5" fill="none" stroke="url(#esGold)" stroke-width="2.6"/>
  <circle cx="80" cy="88" r="1.6" fill="#c9d3df"/><circle cx="80" cy="95" r="1.6" fill="#c9d3df"/>
  <ellipse cx="69" cy="86" rx="7" ry="4" fill="rgba(255,255,255,.14)" transform="rotate(-30 69 86)"/>

  <!-- cabeca -->
  <g class="es-head">
    <!-- barba -->
    <path d="M60 64 C58 80 64 92 72 95 C75 98 78 99 80 99 C82 99 85 98 88 95 C96 92 102 80 100 64 Z" fill="url(#esFur)"/>
    <path d="M62 78 C66 88 72 92 80 93 C88 92 94 88 98 78" stroke="rgba(150,170,190,.35)" stroke-width="1.2" fill="none"/>
    <circle cx="80" cy="60" r="16" fill="url(#esSkin)"/>
    <ellipse cx="64.5" cy="62" rx="3" ry="4" fill="#efb594"/><ellipse cx="95.5" cy="62" rx="3" ry="4" fill="#efb594"/>
    <ellipse cx="70.5" cy="66" rx="4" ry="2.6" fill="#f59a9a" opacity=".55"/><ellipse cx="89.5" cy="66" rx="4" ry="2.6" fill="#f59a9a" opacity=".55"/>
    <!-- olhos -->
    <g class="es-eyes-open"><g class="es-pupils">
      <g class="es-eye-l"><ellipse cx="74" cy="58.5" rx="2.1" ry="2.6" fill="#2b1a12"/><circle cx="74.8" cy="57.6" r=".8" fill="#fff"/></g>
      <g class="es-eye-r"><ellipse cx="86" cy="58.5" rx="2.1" ry="2.6" fill="#2b1a12"/><circle cx="86.8" cy="57.6" r=".8" fill="#fff"/></g>
    </g></g>
    <g class="es-eyes-happy" opacity="0" stroke="#2b1a12" stroke-width="1.7" fill="none" stroke-linecap="round">
      <path d="M71 59.5 q3 -3.6 6 0"/><path d="M83 59.5 q3 -3.6 6 0"/>
    </g>
    <path class="es-wink" opacity="0" d="M83 59 q3 2.4 6 0" stroke="#2b1a12" stroke-width="1.7" fill="none" stroke-linecap="round"/>
    <!-- oculos -->
    <g fill="none" stroke="#c9a24a" stroke-width="1"><circle cx="74" cy="58.5" r="4.6"/><circle cx="86" cy="58.5" r="4.6"/><path d="M78.6 58 q1.4 -1.2 2.8 0"/></g>
    <!-- sobrancelhas -->
    <path class="es-brow" d="M69 52.5 q5 -3.5 9 -0.5 M82 52 q4 -3 9 0.5" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <!-- boca + bigode -->
    <ellipse class="es-mouth" cx="80" cy="72" rx="3.6" ry="1.2" fill="#7a2230"/>
    <path d="M80 67.5 C76 64.5 69 65 66.5 69.5 C70 71.5 75 71.5 80 69.5 C85 71.5 90 71.5 93.5 69.5 C91 65 84 64.5 80 67.5 Z" fill="url(#esFur)"/>
    <circle cx="80" cy="64.5" r="3.4" fill="#ee8f7a"/><circle cx="79" cy="63.5" r="1" fill="rgba(255,255,255,.55)"/>
    <!-- gorro -->
    <g class="es-hat">
      <path d="M64 48 C64 34 74 26 86 28 C98 30 106 38 112 50 C106 46 101 45 97 47 L96 48 Z" fill="url(#esHat)"/>
      <g class="es-pom"><circle cx="112" cy="51" r="5" fill="url(#esFur)"/></g>
      <rect x="61" y="44" width="38" height="9" rx="4.5" fill="url(#esFur)"/>
    </g>
  </g>
</g>

<!-- saco: frente — fica NA FRENTE do braco, entao a mao some dentro dele -->
<g transform="translate(40 112) scale(.72) translate(-40 -112)"><g class="es-sack">
  <path d="M10 120 C2 104 5 89 17 83 C24 87.5 42 87.5 49 83 C61 89 62 104 54 120 Z" fill="url(#esSack)"/>
  <path d="M15 112 C12 101 14 93 20 89" stroke="rgba(255,235,200,.25)" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M12 116 C20 118 44 118 52 116" stroke="#5f3818" stroke-width="1" stroke-dasharray="2.5 2" fill="none"/>
  <path d="M16.5 83 C24 88 42 88 49.5 83" stroke="#6e4219" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <path d="M30 87.5 q-3 5 -1 9 M36 87.5 q3 5 1 9" stroke="#e2c38f" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  <g transform="translate(33 104)">
    <circle r="8.5" fill="#f4e3c2" stroke="#7a4a1e" stroke-width="1"/>
    <text y="3.2" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="8.5" font-weight="800" fill="#2f8a50">R$</text>
  </g>
</g></g>

<!-- braco direito (o que acena) — na frente -->
<g class="es-arm es-arm-r">
  <rect x="-6" y="-3" width="12" height="25" rx="6" fill="url(#esSleeve)"/>
  <rect x="-7" y="17" width="14" height="6" rx="3" fill="url(#esFur)"/>
  <g class="es-mitt"><ellipse cx="0" cy="27" rx="6" ry="6.4" fill="#1f6b43"/><ellipse cx="5" cy="24.5" rx="2.4" ry="3.4" fill="#1f6b43" transform="rotate(25 5 24.5)"/><ellipse cx="1.5" cy="25" rx="2.5" ry="2" fill="rgba(255,255,255,.18)"/></g>
</g>

</g>

<!-- treno: fica NA FRENTE do corpo — o Papai Noel aparece sentado dentro dele -->
<g class="es-sled">
  <!-- esquis e suportes, apoiados na beirada do card (y = 120) -->
  <path d="M30 112 L28 119 M66 112 L66 119 M102 112 L104 119" stroke="url(#esRunner)" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M20 119.6 L120 119.6 C129 119.6 134 114.5 133 109 C132 104.5 128 104.5 127.5 108" stroke="url(#esRunner)" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <!-- caixa do treno (baixa e curta) -->
  <path d="M18 97 L110 97 C119 97 124 91.5 127 84.5 C129 79 134 76.5 137.5 79 C140.5 81.5 138.5 86 134.5 85 C133.5 97 128 108.5 117 112.5 L24 112.5 C20 112.5 18 110.5 18 107 Z" fill="url(#esSled)"/>
  <path d="M18 97 L110 97 C119 97 124 91.5 127 84.5 C129 79 134 76.5 137.5 79 C140.5 81.5 138.5 86 134.5 85" stroke="url(#esRunner)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M22 108.5 L118 108.5" stroke="url(#esRunner)" stroke-width="1.3" stroke-linecap="round" opacity=".9"/>
  <path d="M21 100.5 C46 101.6 86 101.6 114 99.6" stroke="rgba(255,255,255,.22)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
  <!-- azevinho -->
  <g transform="translate(66 104) scale(.85)">
    <ellipse cx="-4.5" cy="0" rx="4.6" ry="2.2" fill="#2f8a50" transform="rotate(-20 -4.5 0)"/>
    <ellipse cx="4.5" cy="0" rx="4.6" ry="2.2" fill="#2f8a50" transform="rotate(20 4.5 0)"/>
    <circle cx="-1.3" cy="-1.6" r="1.7" fill="#ff4b55"/><circle cx="1.6" cy="-1.2" r="1.7" fill="#e3333f"/><circle cx=".2" cy=".9" r="1.6" fill="#ff5a63"/>
  </g>
  <!-- sininho pendurado na ponta: balanca e "toca" -->
  <g class="es-bell">
    <path d="M134 85.5 L134 89" stroke="#b98a1c" stroke-width=".9"/>
    <path d="M130.6 95 C130.6 90.5 132 88.6 134 88.6 C136 88.6 137.4 90.5 137.4 95 Z" fill="url(#esGold)" stroke="#a87b16" stroke-width=".5"/>
    <circle cx="134" cy="95.6" r="1" fill="#a87b16"/>
  </g>
  <!-- neve acumulada -->
  <g fill="#ffffff">
    <path d="M21 97.4 q3.5 -3 7.5 -.5 q2.5 -2 6 0 Z"/>
    <path d="M90 97.4 q4 -3.2 8 -.3 q3 -2.2 6.5 .2 Z"/>
    <path d="M134 79.4 q3 -3.6 6.4 -.5 q-1.6 1.3 -3.2 1 q-1.6 .5 -3.2 -.5 Z"/>
  </g>
</g>
</g>
</g>
</svg>`;

    // ---------- moedas e cedulas ----------
    function coinEl() {
        const d = document.createElement('div');
        d.className = 'es-pt';
        d.innerHTML = '<svg viewBox="0 0 20 20" width="13" height="13"><circle cx="10" cy="10" r="9" fill="url(#esGold)" stroke="#a87b16" stroke-width="1.2"/><circle cx="10" cy="10" r="5.6" fill="none" stroke="#c99a26" stroke-width="1"/><text x="10" y="13.2" text-anchor="middle" font-family="Arial" font-size="8" font-weight="800" fill="#9b7012">$</text></svg>';
        return d;
    }
    function billEl() {
        const d = document.createElement('div');
        d.className = 'es-pt';
        d.innerHTML = '<svg viewBox="0 0 34 18" width="26" height="14"><rect x=".6" y=".6" width="32.8" height="16.8" rx="2.4" fill="#57bb76" stroke="#2f7d4a" stroke-width="1"/><rect x="3" y="3" width="28" height="12" rx="1.5" fill="none" stroke="#2f7d4a" stroke-width=".6" opacity=".6"/><circle cx="17" cy="9" r="4.2" fill="#e9f7ec"/><text x="17" y="11.3" text-anchor="middle" font-family="Arial" font-size="5.6" font-weight="800" fill="#2f7d4a">R$</text></svg>';
        return d;
    }
    function sparkEl() {
        const d = document.createElement('div');
        d.className = 'es-pt';
        d.innerHTML = '<svg viewBox="0 0 10 10" width="9" height="9"><path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#fff4c4"/></svg>';
        return d;
    }

    // ---------- montagem ----------
    // opts: { host (card), layer (elemento posicionado que contem o card), bubbleText }
    function create(opts) {
        const host = opts.host, layer = opts.layer, target = opts.target || null;
        const wrap = document.createElement('div');
        wrap.className = 'es-santa';
        wrap.setAttribute('aria-hidden', 'true');
        wrap.innerHTML = SVG;
        const bubble = document.createElement('div');
        bubble.className = 'es-bubble';
        bubble.innerHTML = '<span>Ho</span> <span>ho</span> <span>ho!</span>';
        const fx = document.createElement('div');
        fx.className = 'es-fx';
        layer.appendChild(fx);
        layer.appendChild(wrap);
        layer.appendChild(bubble);

        const q = s => wrap.querySelector(s);
        const el = {
            body: q('.es-body'), head: q('.es-head'), armL: q('.es-arm-l'), armR: q('.es-arm-r'),
            all: q('.es-all'), bell: q('.es-bell'), pom: q('.es-pom'), fan: q('.es-fan'),
            eyesOpen: q('.es-eyes-open'), eyesHappy: q('.es-eyes-happy'), wink: q('.es-wink'), eyeR: q('.es-eye-r'), pupils: q('.es-pupils'),
            mouth: q('.es-mouth'), sack: q('.es-sack'), sackBack: q('.es-sack-back'), peek: q('.es-peek'), brow: q('.es-brow')
        };
        const words = bubble.querySelectorAll('span');

        const S = { on: true, t0: 0, last: 0, parts: [], tossed: false, glow: 0, pulse: 0, W: 112, scale: 1, x: 0, y: 0 };

        function place() {
            // Card escondido (outra tela, valores ocultos etc.): esconde junto.
            const visible = !!host.offsetParent && host.getBoundingClientRect().width > 0;
            wrap.style.display = visible ? '' : 'none';
            bubble.style.visibility = visible ? '' : 'hidden';
            if (!visible) return;
            const hr = host.getBoundingClientRect(), lr = layer.getBoundingClientRect();
            S.W = clamp(hr.width * 0.6, 90, 118);
            S.scale = S.W / 160;
            const H = 170 * S.scale;
            S.x = hr.left - lr.left + hr.width * 0.5 - 80 * S.scale;
            S.y = hr.top - lr.top - 120 * S.scale;
            wrap.style.width = S.W + 'px';
            wrap.style.height = H + 'px';
            wrap.style.transform = 'translate(' + S.x + 'px,' + S.y + 'px)';
            bubble.style.transform = 'translate(' + (S.x + 62 * S.scale) + 'px,' + (S.y + 50 * S.scale) + 'px) translate(-100%,-100%)';
        }
        place();
        const onResize = () => place();
        window.addEventListener('resize', onResize);
        // O layout pode mudar sem resize (menu lateral, fontes carregando...).
        const placeTimer = setInterval(place, 1500);

        // coordenada do desenho -> camada
        const P = (px, py) => ({ x: S.x + px * S.scale, y: S.y + py * S.scale });

        // Arremesso: cedulas sobem e caem planando como papel; parte das moedas
        // faz um arco e "cai" dentro do valor do Total liquido (plim!).
        function toss() {
            const h = P(36, 84);
            const tgt = target ? (() => { const r = target.getBoundingClientRect(), lr = layer.getBoundingClientRect(); return { x: r.left - lr.left + Math.min(r.width, 90) * 0.55, y: r.top - lr.top + r.height * 0.5 }; })() : null;
            for (let i = 0; i < 18; i++) {
                const kind = i % 6 === 0 ? 'spark' : (i % 3 === 0 ? 'bill' : 'coin');
                const d = kind === 'bill' ? billEl() : kind === 'coin' ? coinEl() : sparkEl();
                fx.appendChild(d);
                const home = kind === 'coin' && tgt && i % 2 === 1;
                const p = {
                    el: d, kind, x: h.x, y: h.y, x0: h.x, y0: h.y,
                    vx: rand(-60, 110), vy: rand(-220, -130),
                    r: rand(-30, 30), spin: rand(0, 6), sp: rand(8, 14),
                    flut: rand(0, 6), life: -i * 0.035, max: kind === 'bill' ? rand(2.6, 3.3) : rand(1.6, 2.2)
                };
                if (home) {
                    p.home = true;
                    p.tx = tgt.x + rand(-18, 18); p.ty = tgt.y + rand(-4, 4);
                    p.cx = (h.x + p.tx) / 2 + rand(-20, 30); p.cy = Math.min(h.y, p.ty) - rand(70, 110);
                    p.max = rand(0.9, 1.25);
                }
                S.parts.push(p);
            }
        }

        function puff() {
            for (let k = 0; k < 7; k++) {
                const p0 = P(rand(30, 120), 119);
                const d = document.createElement('div');
                d.className = 'es-pt';
                d.innerHTML = '<svg viewBox="0 0 10 10" width="7" height="7"><circle cx="5" cy="5" r="4" fill="#fff" opacity=".95"/></svg>';
                fx.appendChild(d);
                S.parts.push({ el: d, kind: 'spark', x: p0.x, y: p0.y, vx: rand(-45, 45), vy: rand(-60, -25), r: 0, spin: 0, sp: 0, life: 0, max: rand(0.45, 0.75) });
            }
        }
        function plink(x, y) {
            for (let k = 0; k < 3; k++) {
                const d = sparkEl();
                fx.appendChild(d);
                S.parts.push({ el: d, kind: 'spark', x, y, vx: rand(-40, 40), vy: rand(-70, -30), r: rand(0, 90), spin: 0, sp: 0, life: 0, max: rand(0.4, 0.6) });
            }
            S.pulse = 1;
            S.glow = Math.max(S.glow, 0.7);
        }

        function stepParticles(dt) {
            for (let i = S.parts.length - 1; i >= 0; i--) {
                const p = S.parts[i];
                p.life += dt;
                if (p.life < 0) { p.el.style.opacity = '0'; continue; }
                if (p.life >= p.max) {
                    if (p.home) plink(p.tx, p.ty);
                    p.el.remove(); S.parts.splice(i, 1); continue;
                }
                const k = p.life / p.max;
                let sx = 1, sy = 1, r = p.r, op = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
                if (p.home) {
                    const u = k * k * (3 - 2 * k);
                    p.x = (1 - u) * (1 - u) * p.x0 + 2 * (1 - u) * u * p.cx + u * u * p.tx;
                    p.y = (1 - u) * (1 - u) * p.y0 + 2 * (1 - u) * u * p.cy + u * u * p.ty;
                    p.spin += dt * p.sp;
                    sx = Math.max(0.12, Math.abs(Math.cos(p.spin)));
                    const sc = 1 - u * 0.45; sx *= sc; sy = sc;
                    op = k < 0.85 ? 1 : 1 - (k - 0.85) / 0.15;
                } else if (p.kind === 'bill') {
                    p.vy += 300 * dt; p.vy = Math.min(p.vy, 42);
                    p.vx *= Math.exp(-1.6 * dt);
                    p.flut += dt * 5;
                    p.x += (p.vx + Math.sin(p.flut) * 36) * dt;
                    p.y += p.vy * dt;
                    r = Math.sin(p.flut) * 32;
                    sy = 0.55 + 0.45 * Math.abs(Math.cos(p.flut * 0.9));
                } else {
                    p.vy += 420 * dt;
                    p.vx *= Math.exp(-0.6 * dt);
                    p.x += p.vx * dt; p.y += p.vy * dt;
                    p.spin += dt * p.sp;
                    if (p.kind === 'coin') sx = Math.max(0.12, Math.abs(Math.cos(p.spin)));
                    else r = p.r + p.life * 200;
                }
                p.el.style.opacity = String(op);
                p.el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) rotate(' + r.toFixed(1) + 'deg) scale(' + sx.toFixed(3) + ',' + sy.toFixed(3) + ')';
            }
            // card brilha e o valor "pula" quando a moeda cai nele
            if (S.glow > 0) {
                S.glow = Math.max(0, S.glow - dt * 0.9);
                host.style.boxShadow = S.glow > 0 ? '0 0 0 ' + (2.5 * S.glow).toFixed(2) + 'px rgba(241,200,75,' + (0.85 * S.glow).toFixed(3) + '), 0 0 ' + (26 * S.glow).toFixed(1) + 'px rgba(241,200,75,' + (0.45 * S.glow).toFixed(3) + ')' : '';
            }
            if (target && S.pulse > 0) {
                S.pulse = Math.max(0, S.pulse - dt * 3.2);
                const k = Math.sin(S.pulse * Math.PI);
                target.style.transform = S.pulse > 0 ? 'scale(' + (1 + 0.07 * k).toFixed(3) + ')' : '';
                target.style.transformOrigin = 'left center';
            }
        }

        // ---------- agenda de gestos ----------
        // Nada de ciclo curto repetindo: ele fica sentado tranquilo e, de vez
        // em quando, faz UM gesto (tchau, risada, olhar o card...). Dinheiro so
        // a cada ~50-70 s (a primeira vez uns 6 s depois de aparecer) ou
        // quando a pessoa toca nele (com um intervalo minimo entre toques).
        const DUR = { wave: 3200, laugh: 2600, look: 3000, money: 7600 };
        const MONEY_EVERY = [50000, 70000];
        const IDLE_GAP = [5000, 10000];
        S.ev = null;
        S.nextAt = 0;
        S.moneyAt = 0;
        S.lastMoney = -1e9;
        S.lastIdle = '';
        S.look = 0; S.lookT = 0;

        function startEvent(type, now) {
            S.ev = { type, start: now };
            if (type === 'money') { S.tossed = false; S.lastMoney = now; S.moneyAt = now + rand(MONEY_EVERY[0], MONEY_EVERY[1]); }
        }
        function pickIdle() {
            const opts = ['wave', 'laugh', 'look'].filter(x => x !== S.lastIdle);
            const k = opts[Math.floor(Math.random() * opts.length)];
            S.lastIdle = k;
            return k;
        }

        function frame(ts) {
            if (!S.on) return;
            try { frameBody(ts); } catch (err) { S.on = false; return; } // decoracao nunca quebra o app
            raf(frame);
        }
        function frameBody(ts) {
            if (!S.t0) { S.t0 = ts; S.nextAt = ts + 1800; S.moneyAt = ts + 6500; }
            if (!S.last) S.last = ts;
            const dt = Math.min(64, ts - S.last) / 1000;
            S.last = ts;

            // agenda
            if (S.ev && ts - S.ev.start >= DUR[S.ev.type]) { S.ev = null; S.nextAt = ts + rand(IDLE_GAP[0], IDLE_GAP[1]); }
            if (!S.ev) {
                if (ts >= S.moneyAt) startEvent('money', ts);
                else if (ts >= S.nextAt) startEvent(pickIdle(), ts);
            }
            const ev = S.ev;
            const e = ev ? ts - ev.start : -1;           // tempo dentro do gesto (ms)
            const is = k => ev && ev.type === k;

            // ---- dinheiro (tudo mais lento e com pausas) ----
            const M = is('money') ? e : -1;
            const dip = M < 0 ? 0 : win(0, 350, 350, 700, M);
            const up = M < 0 ? 0 : backOut(clamp((M - 650) / 900, 0, 1)) * (1 - sm(6200, 7000, M));
            const landing = M < 0 ? 0 : win(6950, 7100, 7100, 7450, M);
            const stand = clamp(up, 0, 1.06);
            const rise = 20 * stand;
            const lean = M < 0 ? 0 : win(1800, 2400, 4200, 4800, M);
            const reach = M < 0 ? 0 : win(2000, 2700, 3500, 4000, M);   // mao dentro do saco
            const lift = M < 0 ? 0 : win(3500, 4100, 4900, 5150, M);    // mostra o leque de notas
            const throwA = M < 0 ? 0 : win(4900, 5050, 5300, 5800, M);
            const cheer = M < 0 ? 0 : win(5100, 5300, 5900, 6300, M);
            const winkOn = M >= 4150 && M < 4850;
            const fanOn = M >= 3750 && M < 5000;
            if (M >= 5000 && !S.tossed) { S.tossed = true; toss(); }
            if (M >= 7000 && !S.puffed) { S.puffed = true; puff(); }
            if (M < 6000) S.puffed = false;

            // ---- risada ----
            const L = is('laugh') ? e : -1;
            const laughW = L < 0 ? 0 : win(0, 250, DUR.laugh - 450, DUR.laugh, L);
            const laughPh = L < 0 ? 0 : Math.abs(Math.sin(L / 1900 * Math.PI * 3));
            const laughBounce = laughW * laughPh * 3;

            // ---- tchau ----
            const Wv = is('wave') ? e : -1;
            const wave = Wv < 0 ? 0 : win(0, 450, DUR.wave - 500, DUR.wave, Wv);

            // ---- olhar o card (abaixa a cabeca, olha o valor e volta contente) ----
            const Lk = is('look') ? e : -1;
            const lookDown = Lk < 0 ? 0 : win(0, 600, 1900, 2500, Lk);
            const lookHappy = Lk < 0 ? 0 : win(1700, 1900, 2600, 3000, Lk);

            const breathe = Math.sin(ts / 700) * 0.7;
            const squash = 1 + (dip * 0.06 + landing * 0.07) - laughBounce * 0.008;
            const bodyY = -rise + dip * 3 + landing * 3 - laughBounce + breathe;
            el.body.setAttribute('transform',
                'translate(0 ' + bodyY.toFixed(2) + ') ' +
                'translate(80 125) rotate(' + (-7 * lean).toFixed(2) + ') scale(' + (1 / squash * 0.02 + 0.98).toFixed(3) + ' ' + squash.toFixed(3) + ') translate(-80 -125)');

            // treno: balanca de leve sobre os esquis; quica junto na risada e na
            // volta para o assento depois de jogar o dinheiro
            const rock = Math.sin(ts / 1400) * 0.9 + laughW * Math.sin(L / 1900 * Math.PI * 6) * 1.2;
            const sledY = -laughBounce * 0.35 + landing * 1.2;
            const ring = Math.max(laughW, landing, cheer, wave * 0.6);
            const bellA = Math.sin(ts / 900) * 6 + ring * Math.sin(ts / 70) * 22;
            el.bell.setAttribute('transform', 'rotate(' + bellA.toFixed(2) + ' 134 85.5)');
            el.all.setAttribute('transform', 'translate(0 ' + sledY.toFixed(2) + ') rotate(' + rock.toFixed(2) + ' 80 120)');

            // cabeca
            const nod = Math.sin(ts / 1500) * 1.8 + laughW * Math.sin(L / 1900 * Math.PI * 6) * 3 + lookDown * 4;
            el.head.setAttribute('transform', 'translate(0 ' + (lookDown * 2.2).toFixed(2) + ') rotate(' + nod.toFixed(2) + ' 80 78)');
            const pomA = Math.sin(ts / 600) * 9 + nod * 2 - lean * 14;
            el.pom.setAttribute('transform', 'rotate(' + pomA.toFixed(2) + ' 106 47)');

            // olhar passeando de vez em quando (pupilas)
            S.lookT -= dt;
            if (S.lookT <= 0) { S.look = Math.random() < 0.5 ? 0 : rand(-1.2, 1.2); S.lookT = rand(2, 4.5); }
            const pupX = (lookDown > 0.3 ? 0.4 : S.look) + (reach > 0.3 ? -1.2 : 0);
            const pupY = lookDown * 1.3 + (reach > 0.3 ? 0.6 : 0);
            el.pupils.setAttribute('transform', 'translate(' + pupX.toFixed(2) + ' ' + pupY.toFixed(2) + ')');

            // braco direito: tchau, e comemora ao jogar o dinheiro
            const wag = Math.sin(ts / 170) * 20;
            const aR = 18 + wave * (-150 + wag - 18) + cheer * -120 + laughW * 14;
            el.armR.setAttribute('transform', 'translate(106 82) translate(0 ' + bodyY.toFixed(2) + ') rotate(' + aR.toFixed(2) + ')');

            // braco esquerdo: descansa, entra no saco, sai com o leque e arremessa
            const aL = -18 + reach * 52 + lift * 160 + throwA * -40;
            el.armL.setAttribute('transform', 'translate(56 84) rotate(' + aL.toFixed(2) + ')');
            el.fan.setAttribute('opacity', fanOn ? 1 : 0);
            // saco remexe enquanto ele procura
            const rummage = reach * Math.sin(ts / 55) * 1.1;
            el.sack.setAttribute('transform', 'translate(' + rummage.toFixed(2) + ' 0)');
            el.sackBack.setAttribute('transform', 'translate(' + rummage.toFixed(2) + ' 0)');
            el.peek.setAttribute('transform', 'translate(0 ' + (reach * 3 - lift * 1.5).toFixed(2) + ')');

            // rosto
            const happy = Math.max(laughW, cheer, lookHappy);
            const blink = (ts % 4300) < 140 && happy < 0.5;
            el.eyesOpen.setAttribute('opacity', happy > 0.5 ? 0 : 1);
            el.eyesOpen.setAttribute('transform', blink ? 'translate(0 58.5) scale(1 .12) translate(0 -58.5)' : '');
            el.eyeR.setAttribute('opacity', winkOn ? 0 : 1);
            el.wink.setAttribute('opacity', winkOn && happy <= 0.5 ? 1 : 0);
            el.eyesHappy.setAttribute('opacity', happy > 0.5 ? 1 : 0);
            const mouthOpen = laughW * (0.5 + 0.5 * laughPh) + cheer * 0.7 + lookHappy * 0.25;
            el.mouth.setAttribute('ry', (1.2 + mouthOpen * 3.4).toFixed(2));
            el.mouth.setAttribute('cy', (72 + mouthOpen * 1.6).toFixed(2));
            el.brow.setAttribute('transform', 'translate(0 ' + (-happy * 1.2 - (winkOn ? 0.8 : 0)).toFixed(2) + ')');

            // balao "Ho ho ho!" junto com a risada
            const bOn = L < 0 ? 0 : win(0, 200, DUR.laugh - 400, DUR.laugh, L);
            bubble.style.opacity = bOn.toFixed(3);
            bubble.style.marginTop = (-8 * bOn) + 'px';
            words.forEach((w, i) => {
                const k = L < 0 ? 0 : sm(100 + i * 600, 260 + i * 600, L);
                w.style.opacity = k.toFixed(3);
                w.style.display = 'inline-block';
                w.style.transform = 'translateY(' + (4 * (1 - k)).toFixed(2) + 'px) scale(' + (0.7 + 0.3 * k).toFixed(3) + ')';
            });

            stepParticles(dt);
        }
        raf(frame);

        // toque no Papai Noel: vai buscar dinheiro (no maximo a cada 8 s)
        const onTap = () => {
            const now = performance.now();
            if (S.ev && S.ev.type === 'money') return;
            if (now - S.lastMoney < 8000) { startEvent('laugh', now); return; }
            startEvent('money', now);
        };
        wrap.addEventListener('click', onTap);

        return {
            place,
            playMoney: () => { if (!(S.ev && S.ev.type === 'money')) startEvent('money', performance.now()); },
            play: type => { if (DUR[type] && !(S.ev && S.ev.type === 'money')) startEvent(type, performance.now()); },
            destroy() {
                S.on = false;
                clearInterval(placeTimer);
                window.removeEventListener('resize', onResize);
                S.parts.forEach(p => p.el.remove());
                [wrap, bubble, fx].forEach(n => n.remove());
                host.style.boxShadow = '';
                if (target) target.style.transform = '';
            }
        };
    }

    window.EvoSanta = { create };
})();
