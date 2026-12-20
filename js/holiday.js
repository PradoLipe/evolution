// js/holiday.js — EVOLUTION · Natal (dezembro) e Virada de Ano
// ------------------------------------------------------------------
// Tudo aqui e movido por requestAnimationFrame / setInterval — nada de
// @keyframes. O Safari do iPhone congela animacoes CSS no Modo de Pouca
// Energia (mesma licao do navio do rodape, v5.61, e das moedas, v8.3).
//
// Camadas:
//   - Neve continua (canvas fixo, sem bloquear toques) — v8.4: flocos e
//     cristais novos, legiveis tambem no tema claro, com vento suave
//   - v8.4: neve acumulada no topo do card com a foto
//   - v8.5: Papai Noel animado sobre o card Total liquido (js/santa.js)
//   - (v9.0) Treno com renas cruzando o ceu: REMOVIDO
//   - Varal de luzinhas sob o cabecalho + gorro no "E" da marca
//   - Saudacao de boas festas no topo do painel
//   - 31/12 a partir das 18h: contagem regressiva para o ano novo
//   - 1 a 7 de janeiro: mensagem de agradecimento com fogos (1x por usuario)
//
// Qualquer erro e engolido: decoracao nunca pode quebrar o app.
(function () {
    'use strict';

    const raf = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : (f => setTimeout(() => f(performance.now()), 16));
    const caf = window.cancelAnimationFrame ? window.cancelAnimationFrame.bind(window) : clearTimeout;
    const rand = (a, b) => a + Math.random() * (b - a);
    const isLight = () => document.body.classList.contains('light-mode');
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // Pequeno tween por rAF (substitui transitions/keyframes)
    function tween(ms, onStep, onDone, ease) {
        const e = ease || (t => 1 - Math.pow(1 - t, 3));
        let start = 0;
        const step = ts => {
            if (!start) start = ts;
            const p = Math.min(1, (ts - start) / ms);
            try { onStep(e(p)); } catch (err) { return; }
            if (p < 1) raf(step); else if (onDone) onDone();
        };
        raf(step);
    }

    // ================================================================
    // NEVE + TRENO
    // ================================================================
    const SLEIGH_SVG =
        '<svg viewBox="0 0 240 70" xmlns="http://www.w3.org/2000/svg">' +
        // renas (3), desenhadas em silhueta dourada
        [0, 1, 2].map(i => {
            const x = 150 + i * 30;
            return '<g transform="translate(' + x + ',18)" fill="currentColor">' +
                '<ellipse cx="0" cy="14" rx="11" ry="5.5"/>' +
                '<path d="M8 12 Q13 4 15 0 L17 1 Q15 7 11 13 Z"/>' +
                '<circle cx="16" cy="0" r="3.2"/>' +
                '<path d="M15 -3 L13 -9 M13 -6 L10 -8 M17 -3 L19 -9 M19 -6 L22 -7" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
                '<path class="leg-a" d="M-7 18 L-10 27 M-3 18 L-1 27 M5 18 L3 27 M8 18 L11 26" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
                (i === 2 ? '<circle cx="19" cy="0.5" r="1.6" fill="#ff5a5a" class="rudolph"/>' : '') +
                '</g>';
        }).join('') +
        // redeas
        '<path d="M88 34 Q120 30 150 32 Q170 33 214 30" stroke="currentColor" stroke-width="0.9" fill="none" opacity=".7"/>' +
        // treno
        '<g transform="translate(18,16)">' +
        '<path d="M8 32 Q2 32 2 26 L4 14 L52 14 Q62 14 66 6 L72 8 Q68 30 52 32 Z" fill="#b8333b"/>' +
        '<path d="M4 14 L52 14 Q62 14 66 6" stroke="#e6c47e" stroke-width="2" fill="none"/>' +
        '<path d="M0 40 L60 40 Q72 40 74 32" stroke="#e6c47e" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M14 32 L12 40 M46 32 L48 40" stroke="#e6c47e" stroke-width="2"/>' +
        // saco de presentes
        '<path d="M8 15 Q4 2 14 -2 Q24 -4 26 6 L24 15 Z" fill="#7a5a33"/>' +
        // Papai Noel
        '<circle cx="40" cy="2" r="6" fill="#f2d2b8"/>' +
        '<path d="M33 0 Q36 -12 48 -8 Q44 -5 46 -2 Z" fill="#c8323c"/>' +
        '<circle cx="48.5" cy="-8" r="2.2" fill="#fff"/>' +
        '<path d="M33 1 Q40 -2 47 1" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M35 5 Q40 14 45 5 Q40 8 35 5 Z" fill="#fff"/>' +
        '<path d="M31 14 Q32 6 40 7 Q48 6 50 14 Z" fill="#c8323c"/>' +
        '</g>' +
        '</svg>';

    const xmas = {
        on: false, canvas: null, ctx: null, flakes: [], sparks: [], rafId: null, last: 0,
        sleigh: null, sleighState: null, sleighTimer: null, garland: null, garlandTimer: null,
        greeting: null, hats: [], snowcap: null, santa: null, santaPhase: true, mode: 'app', dpr: 1, w: 0, h: 0, sprites: null,
        onResize: null, onVis: null
    };

    // ---- neve (v8.4) ----
    // Flocos pre-desenhados em canvas (sprites): bolinhas macias e alguns
    // cristais de 6 pontas girando devagar. No tema claro o floco continua
    // BRANCO, com uma sombra fria bem suave em volta — antes ele virava um
    // ponto azul-acinzentado que parecia sujeira na tela.
    const SPR = 64; // tamanho do sprite (px); desenhado em escala
    function spriteCanvas() { const c = document.createElement('canvas'); c.width = c.height = SPR; return c; }

    function makeDot(light) {
        const c = spriteCanvas(), g = c.getContext('2d'), m = SPR / 2;
        if (light) {
            g.shadowColor = 'rgba(48, 78, 108, 0.55)';
            g.shadowBlur = 7;
            g.shadowOffsetY = 1.5;
            g.fillStyle = '#ffffff';
            g.beginPath(); g.arc(m, m, SPR * 0.2, 0, Math.PI * 2); g.fill();
            g.shadowColor = 'transparent';
            const hi = g.createRadialGradient(m - 3, m - 3, 0, m, m, SPR * 0.2);
            hi.addColorStop(0, 'rgba(255,255,255,1)'); hi.addColorStop(1, 'rgba(226,238,250,1)');
            g.fillStyle = hi;
            g.beginPath(); g.arc(m, m, SPR * 0.19, 0, Math.PI * 2); g.fill();
        } else {
            const grd = g.createRadialGradient(m, m, 0, m, m, m);
            // v9.0: nucleo nitido e halo curto (o halo largo "sujava" o tema escuro)
            grd.addColorStop(0, 'rgba(255,255,255,1)');
            grd.addColorStop(0.24, 'rgba(255,255,255,0.92)');
            grd.addColorStop(0.36, 'rgba(225,236,255,0.22)');
            grd.addColorStop(0.5, 'rgba(225,236,255,0)');
            g.fillStyle = grd; g.fillRect(0, 0, SPR, SPR);
        }
        return c;
    }

    function makeCrystal(light) {
        const c = spriteCanvas(), g = c.getContext('2d'), m = SPR / 2, R = SPR * 0.36;
        g.translate(m, m);
        g.lineCap = 'round';
        if (light) { g.shadowColor = 'rgba(48, 78, 108, 0.6)'; g.shadowBlur = 5; g.shadowOffsetY = 1; }
        else { g.shadowColor = 'rgba(200, 225, 255, 0.45)'; g.shadowBlur = 3; } // v9.0: brilho mais contido
        g.strokeStyle = '#ffffff';
        for (let k = 0; k < 6; k++) {
            g.save();
            g.rotate(k * Math.PI / 3);
            g.lineWidth = 3.2;
            g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.stroke();
            g.lineWidth = 2.4;
            [0.42, 0.68].forEach(t => {
                const y = -R * t, br = R * (t < 0.5 ? 0.3 : 0.22);
                g.beginPath(); g.moveTo(0, y); g.lineTo(-br * 0.8, y - br * 0.75); g.moveTo(0, y); g.lineTo(br * 0.8, y - br * 0.75); g.stroke();
            });
            g.restore();
        }
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(0, 0, 3.2, 0, Math.PI * 2); g.fill();
        return c;
    }

    function buildSprites() {
        xmas.sprites = {
            dark: { dot: makeDot(false), crystal: makeCrystal(false) },
            light: { dot: makeDot(true), crystal: makeCrystal(true) }
        };
    }

    function sizeCanvas() {
        const c = xmas.canvas;
        xmas.dpr = Math.min(2, window.devicePixelRatio || 1);
        xmas.w = window.innerWidth;
        xmas.h = window.innerHeight;
        c.width = Math.round(xmas.w * xmas.dpr);
        c.height = Math.round(xmas.h * xmas.dpr);
        c.style.width = xmas.w + 'px';
        c.style.height = xmas.h + 'px';
        xmas.ctx.setTransform(xmas.dpr, 0, 0, xmas.dpr, 0, 0);
        // Menos flocos que antes: neve bonita e leve, sem "poluir" os cards.
        const target = Math.min(110, Math.max(36, Math.round(xmas.w * xmas.h / 10500)));
        while (xmas.flakes.length < target) xmas.flakes.push(newFlake(true));
        if (xmas.flakes.length > target) xmas.flakes.length = target;
    }

    function newFlake(anywhere) {
        // tres planos de profundidade: longe (pequeno, lento), meio e perto
        const depth = Math.random();
        const crystal = depth > 0.86;
        const r = crystal ? rand(4.2, 7.5) : depth < 0.55 ? rand(1.1, 1.8) : rand(1.8, 3.1);
        return {
            x: rand(0, xmas.w || window.innerWidth),
            y: anywhere ? rand(-20, xmas.h || window.innerHeight) : rand(-50, -10),
            r, crystal,
            vy: crystal ? rand(20, 32) : 12 + r * 9 + rand(-3, 3),
            sway: rand(10, 26) * (crystal ? 1.2 : r / 2.2),
            freq: rand(0.35, 0.9),
            phase: rand(0, Math.PI * 2),
            rot: rand(0, Math.PI * 2),
            vrot: rand(-0.9, 0.9),
            wind: rand(0.6, 1.2), // quanto o floco "sente" o vento
            a: crystal ? rand(0.75, 0.95) : depth < 0.55 ? rand(0.45, 0.7) : rand(0.7, 0.95)
        };
    }

    function drawFrame(ts) {
        if (!xmas.on) return;
        if (!xmas.last) xmas.last = ts;
        const dt = Math.min(64, ts - xmas.last) / 1000;
        xmas.last = ts;
        const ctx = xmas.ctx, W = xmas.w, H = xmas.h;
        ctx.clearRect(0, 0, W, H);
        const light = isLight();
        const set = light ? xmas.sprites.light : xmas.sprites.dark;
        const t = ts / 1000;
        // vento suave que vai e volta, como rajadas
        const gust = Math.sin(t * 0.11) * 14 + Math.sin(t * 0.37 + 1.3) * 6;
        const boost = light ? 1.12 : 1;
        // v9.0: no tema escuro so ~55% dos flocos aparecem, os do fundo bem
        // apagados (profundidade) e so metade dos cristais. Os outros continuam
        // caindo invisiveis, entao trocar de tema nao "pula" a neve.
        const nDark = Math.round(xmas.flakes.length * 0.55);

        for (let i = 0; i < xmas.flakes.length; i++) {
            const f = xmas.flakes[i];
            const hide = !light && (i >= nDark || (f.crystal && i % 2 === 1));
            f.y += f.vy * dt;
            f.x += gust * f.wind * dt;
            if (f.x < -20) f.x += W + 40; else if (f.x > W + 20) f.x -= W + 40;
            if (f.y > H + 14) { Object.assign(f, newFlake(false)); continue; }
            if (hide) { if (f.crystal) f.rot += f.vrot * dt; continue; }
            const x = f.x + Math.sin(t * f.freq + f.phase) * f.sway;
            const dim = light ? 1 : (f.crystal ? 0.6 : f.r < 1.8 ? 0.5 : 0.78);
            ctx.globalAlpha = Math.min(1, f.a * boost * dim);
            if (f.crystal) {
                f.rot += f.vrot * dt;
                const s = f.r * (light ? 2.9 : 2.5);
                ctx.save();
                ctx.translate(x, f.y);
                ctx.rotate(f.rot);
                ctx.drawImage(set.crystal, -s / 2, -s / 2, s, s);
                ctx.restore();
            } else {
                const s = light ? f.r * 5 : f.r * 3.6;
                ctx.drawImage(set.dot, x - s / 2, f.y - s / 2, s, s);
            }
        }

        // brilho dourado deixado pelo treno
        for (let i = xmas.sparks.length - 1; i >= 0; i--) {
            const p = xmas.sparks[i];
            p.life += dt;
            if (p.life >= p.max) { xmas.sparks.splice(i, 1); continue; }
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 18 * dt;
            const k = 1 - p.life / p.max;
            ctx.globalAlpha = k * 0.95;
            ctx.fillStyle = p.c;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * (0.5 + k * 0.5), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        stepSleigh(dt);
        xmas.rafId = raf(drawFrame);
    }

    // ---- treno ----
    function launchSleigh() {
        return; // v9.0: treno removido
        if (!xmas.on || !xmas.sleigh || xmas.sleighState || !xmas.santaPhase) return;
        const W = xmas.w || window.innerWidth;
        const H = xmas.h || window.innerHeight;
        const sw = Math.min(260, Math.max(160, W * 0.34));
        const leftToRight = Math.random() < 0.5;
        xmas.sleighState = {
            t: 0, dur: Math.max(9, W / 70), sw, dir: leftToRight ? 1 : -1,
            y0: rand(H * 0.12, H * 0.26), amp: rand(10, 22), sparkAcc: 0
        };
        xmas.sleigh.style.width = sw + 'px';
        xmas.sleigh.style.display = 'block';
        xmas.sleigh.style.transform = leftToRight ? '' : 'scaleX(-1)';
    }

    function stepSleigh(dt) {
        const s = xmas.sleighState;
        if (!s || !xmas.sleigh) return;
        s.t += dt;
        const W = xmas.w;
        const p = s.t / s.dur;
        if (p >= 1) {
            xmas.sleighState = null;
            xmas.sleigh.style.display = 'none';
            return;
        }
        const travel = W + s.sw * 2;
        const x = s.dir > 0 ? -s.sw + p * travel : W - p * travel;
        const y = s.y0 + Math.sin(p * Math.PI * 2.2) * s.amp - p * 30;
        const tilt = Math.cos(p * Math.PI * 2.2) * 4 * s.dir;
        const fade = Math.min(1, p * 8, (1 - p) * 8);
        xmas.sleigh.style.opacity = String(fade);
        xmas.sleigh.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + tilt + 'deg)' + (s.dir < 0 ? ' scaleX(-1)' : '');
        // pernas das renas "galopando"
        const gallop = Math.sin(s.t * 14) > 0;
        xmas.sleigh.classList.toggle('gallop', gallop);
        // rastro de faisca saindo de tras do treno
        s.sparkAcc += dt * 26;
        while (s.sparkAcc >= 1 && xmas.sparks.length < 160) {
            s.sparkAcc -= 1;
            const tailX = s.dir > 0 ? x + s.sw * 0.08 : x + s.sw * 0.92;
            xmas.sparks.push({
                x: tailX + rand(-4, 4), y: y + s.sw * 0.2 + rand(-4, 6),
                vx: -s.dir * rand(6, 30), vy: rand(-8, 10),
                r: rand(0.8, 2), life: 0, max: rand(0.7, 1.5),
                c: Math.random() < 0.75 ? '#f1d38c' : '#ffffff'
            });
        }
    }

    function scheduleSleigh(first) {
        clearTimeout(xmas.sleighTimer);
        xmas.sleighTimer = setTimeout(() => {
            if (!xmas.on || !xmas.santaPhase) return;
            if (!document.hidden) launchSleigh();
            scheduleSleigh(false);
        }, first ? 3500 : rand(45000, 75000));
    }

    // ---- varal de luzes ----
    const BULB_COLORS = ['#ff5f6d', '#ffd36b', '#62d6a2', '#7fb2ff', '#fff3d6'];
    function buildGarland() {
        const header = document.querySelector(xmas.mode === 'login' ? '.login-screen' : '.app-header');
        if (!header) return;
        const g = document.createElement('div');
        g.className = 'evo-garland';
        g.setAttribute('aria-hidden', 'true');
        const W = header.getBoundingClientRect().width || window.innerWidth;
        const n = Math.max(10, Math.min(36, Math.round(W / 34)));
        let wire = '<svg class="evo-garland-wire" viewBox="0 0 ' + n * 10 + ' 10" preserveAspectRatio="none"><path d="';
        for (let i = 0; i < n; i++) {
            const x0 = i * 10, x1 = x0 + 10;
            wire += (i === 0 ? 'M0 1 ' : '') + 'Q' + (x0 + 5) + ' 7 ' + x1 + ' 1 ';
        }
        wire += '"/></svg>';
        let bulbs = '';
        for (let i = 0; i < n; i++) {
            const c = BULB_COLORS[i % BULB_COLORS.length];
            bulbs += '<i style="left:' + ((i + 0.5) / n * 100) + '%;--c:' + c + '"></i>';
        }
        g.innerHTML = wire + bulbs;
        header.appendChild(g);
        xmas.garland = g;
        const els = Array.prototype.slice.call(g.querySelectorAll('i'));
        let tick = 0;
        const paint = () => {
            tick++;
            els.forEach((el, i) => {
                // padrao alternado + um pouco de acaso: parece pisca-pisca de verdade
                const on = ((i + tick) % 3 !== 0) || Math.random() < 0.15;
                el.classList.toggle('on', on);
            });
        };
        paint();
        xmas.garlandTimer = setInterval(paint, 700);
    }

    // ---- gorro no "E" ----
    // Gorro no "E" da marca (computador) e no avatar do cabecalho (celular).
    function addHat() {
        xmas.hats = [];
        const hosts = xmas.mode === 'login' ? ['.login-screen .login-voyage-emblem'] : ['.app-sidebar .brand-symbol', '.app-header .avatar'];
        hosts.forEach(sel => {
            const host = document.querySelector(sel);
            if (!host) return;
            const hat = document.createElement('span');
            hat.className = 'evo-santa-hat';
            hat.setAttribute('aria-hidden', 'true');
            hat.innerHTML = '<svg viewBox="0 0 40 30"><path d="M4 24 Q8 6 24 4 Q34 3 36 14 Q30 10 26 12 Q30 18 28 24 Z" fill="#c8323c"/><rect x="2" y="22" width="28" height="6" rx="3" fill="#fff"/><circle cx="36" cy="15" r="3.6" fill="#fff"/></svg>';
            host.appendChild(hat);
            xmas.hats.push(hat);
        });
    }

    // ---- neve acumulada no topo do card com a foto (v8.4) ----
    function addSnowcap() {
        if (xmas.mode !== 'app') return;
        const hero = document.querySelector('.workspace-heading');
        if (!hero) return;
        const el = document.createElement('div');
        el.className = 'evo-snowcap';
        el.setAttribute('aria-hidden', 'true');
        // crista irregular gerada na hora (cada login fica um pouco diferente)
        const n = 14;
        let d = 'M0 0 H400 V' + rand(7, 10).toFixed(1) + ' ';
        for (let i = n; i >= 0; i--) {
            const x = (i / n) * 400;
            const y = rand(6, 13);
            d += 'Q' + (x + 400 / n / 2).toFixed(1) + ' ' + (y + rand(2, 6)).toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
        }
        d += 'Z';
        let drips = '';
        for (let i = 0; i < 5; i++) {
            const x = rand(20, 380), h = rand(5, 11);
            drips += '<path d="M' + (x - 2.2).toFixed(1) + ' 8 Q' + x.toFixed(1) + ' ' + (8 + h * 2).toFixed(1) + ' ' + (x + 2.2).toFixed(1) + ' 8 Z"/>';
        }
        el.innerHTML = '<svg viewBox="0 0 400 30" preserveAspectRatio="none"><defs><linearGradient id="evoSnowG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dde9f5"/></linearGradient></defs><g fill="url(#evoSnowG)">' + drips + '<path d="' + d + '"/></g></svg>';
        hero.appendChild(el);
        xmas.snowcap = el;
    }

    // ---- Papai Noel sobre o card "Total liquido" (v8.5, js/santa.js) ----
    function addSanta() {
        if (xmas.mode !== 'app' || !window.EvoSanta || xmas.santa || !xmas.santaPhase) return;
        const card = document.getElementById('cardLiquido');
        const grid = card && card.parentElement;
        if (!card || !grid) return;
        grid.classList.add('es-layer');
        xmas.santa = window.EvoSanta.create({ host: card, layer: grid, target: document.getElementById('dashLiq') });
        // v8.6: com o Papai Noel na tela, os controles (Todos/Mensal e o mes)
        // sobem por cima dele (holiday.css)
        document.body.classList.add('evo-santa-on');
        raiseMonth();
        if (!xmas.onMonthMq) {
            xmas.onMonthMq = () => { try { raiseMonth(); } catch (e) { /* silencioso */ } };
            window.addEventListener('resize', xmas.onMonthMq);
        }
    }
    function removeSanta() {
        if (xmas.santa) { try { xmas.santa.destroy(); } catch (e) { /* silencioso */ } }
        xmas.santa = null;
        document.body.classList.remove('evo-santa-on');
        if (xmas.onMonthMq) { window.removeEventListener('resize', xmas.onMonthMq); xmas.onMonthMq = null; }
        raiseMonth(true);
    }

    // v8.6: no celular o seletor de mes (aba Mensal) abria bem em cima do
    // Papai Noel. Enquanto ele estiver na tela, SO o seletor sobe para a linha
    // do titulo "Visao Financeira", compacto e alinhado a direita (logo acima
    // da cabeca do Papai Noel). O elemento e o mesmo (mesmo id e
    // mesmo onchange): so muda de lugar, e volta ao lugar original quando o
    // Papai Noel sai (dia 26, logout) ou quando a tela fica larga (computador).
    const MONTH_MQ = '(max-width: 760px)';
    const monthHome = { parent: null, next: null };
    function raiseMonth(restore) {
        const sel = document.getElementById('monthSelectorInline');
        if (!sel) return;
        const mobile = !!(window.matchMedia && window.matchMedia(MONTH_MQ).matches);
        const bar = document.querySelector('.dashboard-title-row');
        const up = !restore && mobile && !!xmas.santa && !!bar;
        if (up) {
            if (sel.parentNode === bar) return;
            if (!monthHome.parent) { monthHome.parent = sel.parentNode; monthHome.next = sel.nextSibling; }
            bar.appendChild(sel);
            document.body.classList.add('evo-month-raised');
        } else {
            if (monthHome.parent && sel.parentNode !== monthHome.parent) {
                const nx = monthHome.next && monthHome.next.parentNode === monthHome.parent ? monthHome.next : null;
                monthHome.parent.insertBefore(sel, nx);
            }
            monthHome.parent = null; monthHome.next = null;
            document.body.classList.remove('evo-month-raised');
        }
    }

    // v8.6: Papai Noel e treno so ate o dia 25. De 26 a 31 fica so a neve
    // (e o resto da decoracao). Chamado a cada minuto pelo applyHoliday, entao
    // a troca acontece sozinha na virada do dia 25 para o 26.
    function setSantaPhase(on) {
        on = on !== false;
        if (xmas.santaPhase === on) return;
        xmas.santaPhase = on;
        if (!xmas.on) return;
        if (on) {
            addSanta();
        } else {
            removeSanta();
        }
    }

    // ---- saudacao ----
    function addGreeting(name) {
        const login = xmas.mode === 'login';
        const host = document.querySelector(login ? '.login-screen .login-hero' : '.workspace-hero-copy');
        if (!host) return;
        const el = document.createElement('div');
        el.className = 'evo-holiday-chip' + (login ? ' evo-chip-login' : '');
        const first = String(name || '').trim().split(/\s+/)[0];
        el.innerHTML = '<span class="evo-chip-star">✦</span><span>Boas festas' + (first ? ', <b>' + esc(first) + '</b>' : '') + '! Um fim de ano cheio de paz e conquistas.</span>';
        const before = login ? host.querySelector('.login-title') : host.firstChild;
        host.insertBefore(el, before || host.firstChild);
        xmas.greeting = el;
        el.style.opacity = '0';
        tween(700, k => { el.style.opacity = String(k); el.style.transform = 'translateY(' + (8 * (1 - k)) + 'px)'; });
    }

    // opts.mode: 'app' (painel, padrao) ou 'login' (tela de login, por cima dela)
    function startChristmas(opts) {
        try {
            opts = opts || {};
            const mode = opts.mode === 'login' ? 'login' : 'app';
            if (xmas.on && xmas.mode === mode) { setSantaPhase(opts.santa); return; }
            if (xmas.on) stopChristmas();
            xmas.mode = mode;
            xmas.santaPhase = opts.santa !== false;
            xmas.on = true;
            document.body.classList.add('evo-xmas-on');
            const layer = mode === 'login' ? ' evo-login-layer' : '';
            const c = document.createElement('canvas');
            c.className = 'evo-snow' + layer;
            c.setAttribute('aria-hidden', 'true');
            document.body.appendChild(c);
            xmas.canvas = c;
            xmas.ctx = c.getContext('2d');
            buildSprites();
            // v9.0: treno com renas cruzando a tela removido
            sizeCanvas();
            xmas.onResize = () => { if (xmas.on) sizeCanvas(); };
            window.addEventListener('resize', xmas.onResize);
            xmas.onVis = () => { xmas.last = 0; };
            document.addEventListener('visibilitychange', xmas.onVis);
            buildGarland();
            addHat();
            addSnowcap();
            addSanta();
            if (opts.greeting !== false) addGreeting(opts.userName);
            xmas.last = 0;
            xmas.rafId = raf(drawFrame);
        } catch (e) { /* silencioso */ }
    }

    function stopChristmas() {
        try {
            xmas.on = false;
            document.body.classList.remove('evo-xmas-on');
            if (xmas.rafId) caf(xmas.rafId);
            clearTimeout(xmas.sleighTimer);
            clearInterval(xmas.garlandTimer);
            if (xmas.onResize) window.removeEventListener('resize', xmas.onResize);
            if (xmas.onVis) document.removeEventListener('visibilitychange', xmas.onVis);
            removeSanta();
            [xmas.canvas, xmas.sleigh, xmas.garland, xmas.greeting, xmas.snowcap].concat(xmas.hats || []).forEach(el => { if (el && el.parentNode) el.parentNode.removeChild(el); });
            Object.assign(xmas, { canvas: null, sleigh: null, garland: null, hats: [], greeting: null, snowcap: null, santa: null, sleighState: null, flakes: [], sparks: [] });
        } catch (e) { /* silencioso */ }
    }

    // ================================================================
    // CONTAGEM REGRESSIVA (31/12)
    // ================================================================
    const countdown = { el: null, timer: null };
    function startCountdown(targetMs, nextYear, onZero) {
        try {
            stopCountdown();
            const host = document.querySelector('.workspace-hero-copy');
            if (!host) return;
            const el = document.createElement('div');
            el.className = 'evo-countdown';
            el.innerHTML = '<span class="evo-cd-label">Faltam</span><b class="evo-cd-time">--:--:--</b><span class="evo-cd-label">para <strong>' + nextYear + '</strong></span>';
            host.insertBefore(el, host.firstChild);
            countdown.el = el;
            if (xmas.greeting) xmas.greeting.style.display = 'none'; // no dia 31 a contagem ocupa o lugar da saudacao
            const timeEl = el.querySelector('.evo-cd-time');
            const paint = () => {
                const left = Math.max(0, targetMs - Date.now());
                const h = Math.floor(left / 3600000), m = Math.floor(left / 60000) % 60, s = Math.floor(left / 1000) % 60;
                timeEl.textContent = [h, m, s].map(v => String(v).padStart(2, '0')).join(':');
                if (left <= 0) { stopCountdown(); if (onZero) onZero(); }
            };
            paint();
            countdown.timer = setInterval(paint, 1000);
        } catch (e) { /* silencioso */ }
    }
    function stopCountdown() {
        clearInterval(countdown.timer);
        if (countdown.el && countdown.el.parentNode) countdown.el.parentNode.removeChild(countdown.el);
        countdown.el = null;
        if (xmas.greeting) xmas.greeting.style.display = '';
    }

    // ================================================================
    // VIRADA: FOGOS + MENSAGEM
    // ================================================================
    const FW_COLORS = ['#f1d38c', '#ffe9b8', '#86a5dc', '#a9c4f2', '#73b798', '#9fe0c2', '#ffffff', '#e8a0a8'];

    function fireworks(canvas) {
        const ctx = canvas.getContext('2d');
        const st = { rockets: [], parts: [], last: 0, launchAcc: 0, elapsed: 0, alive: true, rafId: null, W: 0, H: 0 };
        const size = () => {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            st.W = window.innerWidth; st.H = window.innerHeight;
            canvas.width = Math.round(st.W * dpr); canvas.height = Math.round(st.H * dpr);
            canvas.style.width = st.W + 'px'; canvas.style.height = st.H + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        size();
        window.addEventListener('resize', size);

        function launch() {
            const tx = rand(st.W * 0.12, st.W * 0.88);
            const ty = rand(st.H * 0.12, st.H * 0.42);
            const x0 = tx + rand(-40, 40);
            const dur = rand(0.9, 1.3);
            st.rockets.push({ x: x0, y: st.H + 10, x0, y0: st.H + 10, tx, ty, t: 0, dur, c: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)] });
        }
        function burst(r) {
            const n = Math.round(rand(55, 85));
            const ring = Math.random() < 0.35;
            const c2 = Math.random() < 0.5 ? r.c : FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
            for (let i = 0; i < n && st.parts.length < 1100; i++) {
                const a = (i / n) * Math.PI * 2 + rand(-0.05, 0.05);
                const sp = ring ? rand(150, 170) : rand(40, 190);
                st.parts.push({ x: r.tx, y: r.ty, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rand(1.1, 1.9), c: i % 3 === 0 ? c2 : r.c, r: rand(1.1, 2.1), tw: Math.random() < 0.3 });
            }
            // clarao
            st.parts.push({ x: r.tx, y: r.ty, vx: 0, vy: 0, life: 0, max: 0.25, c: '#fff8e6', r: 26, flash: true });
        }

        function frame(ts) {
            if (!st.alive) return;
            if (!st.last) st.last = ts;
            const dt = Math.min(50, ts - st.last) / 1000;
            st.last = ts;
            st.elapsed += dt;

            // rastro: apaga parcialmente o quadro anterior
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(0, 0, st.W, st.H);
            ctx.globalCompositeOperation = 'lighter';

            // cadencia: abertura intensa, depois um show continuo mais calmo
            const rate = st.elapsed < 5 ? 2.6 : 0.9;
            st.launchAcc += dt * rate;
            while (st.launchAcc >= 1) { st.launchAcc -= 1; launch(); }

            for (let i = st.rockets.length - 1; i >= 0; i--) {
                const r = st.rockets[i];
                r.t += dt;
                const p = Math.min(1, r.t / r.dur);
                const e = 1 - Math.pow(1 - p, 2);
                const px = r.x, py = r.y;
                r.x = r.x0 + (r.tx - r.x0) * e;
                r.y = r.y0 + (r.ty - r.y0) * e;
                ctx.strokeStyle = r.c; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.6;
                ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(r.x, r.y); ctx.stroke();
                if (p >= 1) { st.rockets.splice(i, 1); burst(r); }
            }
            for (let i = st.parts.length - 1; i >= 0; i--) {
                const q = st.parts[i];
                q.life += dt;
                if (q.life >= q.max) { st.parts.splice(i, 1); continue; }
                const drag = Math.exp(-1.6 * dt);
                q.vx *= drag; q.vy = q.vy * drag + 70 * dt;
                q.x += q.vx * dt; q.y += q.vy * dt;
                const k = 1 - q.life / q.max;
                ctx.globalAlpha = q.flash ? k * 0.35 : (q.tw && Math.random() < 0.35 ? 0.2 : k);
                ctx.fillStyle = q.c;
                ctx.beginPath(); ctx.arc(q.x, q.y, q.flash ? q.r * (1 + (1 - k)) : q.r, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            st.rafId = raf(frame);
        }
        st.rafId = raf(frame);
        return () => { st.alive = false; caf(st.rafId); window.removeEventListener('resize', size); };
    }

    // opts: { name, year (novo ano), prevYear, onStart }
    function showNewYear(opts) {
        try {
            opts = opts || {};
            const year = opts.year || new Date().getFullYear();
            const prev = opts.prevYear || (year - 1);
            const first = String(opts.name || '').trim().split(/\s+/)[0];
            const old = document.getElementById('evoNewYear');
            if (old) old.remove();

            const ov = document.createElement('div');
            ov.id = 'evoNewYear';
            ov.className = 'evo-ny';
            ov.setAttribute('role', 'dialog');
            ov.setAttribute('aria-modal', 'true');
            ov.setAttribute('aria-label', 'Feliz ' + year);
            ov.innerHTML =
                '<canvas class="evo-ny-fw" aria-hidden="true"></canvas>' +
                '<div class="evo-ny-card">' +
                    '<div class="evo-ny-years"><span>' + prev + '</span><i>→</i><span class="evo-ny-new">' + year + '</span></div>' +
                    '<h2>Obrigado' + (first ? ', ' + esc(first) : '') + '!</h2>' +
                    '<p>Obrigado por confiar na EVOLUTION e por estar com a gente durante todo o ano de ' + prev + '.</p>' +
                    '<p class="evo-ny-wish">Que ' + year + ' seja uma nova jornada, com saúde, paz, conquistas e muitos bons resultados.</p>' +
                    '<button type="button" class="evo-ny-btn">Começar minha jornada ' + year + ' <span aria-hidden="true">→</span></button>' +
                    '<div class="evo-ny-sign">Felipe Prado · EVOLUTION</div>' +
                '</div>';
            document.body.appendChild(ov);
            document.body.style.overflow = 'hidden';

            const stopFw = fireworks(ov.querySelector('.evo-ny-fw'));
            const card = ov.querySelector('.evo-ny-card');
            ov.style.opacity = '0';
            card.style.opacity = '0';
            tween(500, k => { ov.style.opacity = String(k); });
            setTimeout(() => tween(800, k => {
                card.style.opacity = String(k);
                card.style.transform = 'translateY(' + (26 * (1 - k)) + 'px) scale(' + (0.94 + 0.06 * k) + ')';
            }, null, t => { const c1 = 1.56, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }), 450);

            // ano novo "pulsando" em dourado
            const ny = ov.querySelector('.evo-ny-new');
            let pulse = true;
            (function glow(ts) {
                if (!pulse) return;
                const k = (Math.sin(ts / 520) + 1) / 2;
                ny.style.textShadow = '0 0 ' + (10 + k * 18) + 'px rgba(241,211,140,' + (0.35 + k * 0.35) + ')';
                raf(glow);
            })(0);

            const close = () => {
                pulse = false;
                tween(400, k => { ov.style.opacity = String(1 - k); }, () => {
                    stopFw();
                    ov.remove();
                    document.body.style.overflow = '';
                });
                if (opts.onStart) { try { opts.onStart(); } catch (e) { /* silencioso */ } }
            };
            ov.querySelector('.evo-ny-btn').addEventListener('click', close);
            return close;
        } catch (e) { /* silencioso */ }
    }

    window.EvoHoliday = { startChristmas, stopChristmas, startCountdown, stopCountdown, showNewYear };

    // ================================================================
    // INTEGRACAO COM O APP (EvolutionApp)
    // ================================================================
    // Configuracao global, gravada pelo ADM em config/settings.holidaySettings
    // (mesmo documento das outras chaves do painel). Vale todo ano enquanto
    // estiver ligada: o Natal liga sozinho de 1 a 31/12 e a virada de 31/12 a 07/01.
    const HOLIDAY_CACHE_KEY = 'evo_holiday_settings_v1';
    const HOLIDAY_DEFAULTS = { christmas: true, newYear: true };
    const normalize = raw => ({
        christmas: raw && raw.christmas === false ? false : true,
        newYear: raw && raw.newYear === false ? false : true
    });

    function store() {
        try { return (typeof safeStorage !== 'undefined') ? safeStorage : window.localStorage; } catch (e) { return null; }
    }
    function manausNow() {
        // Mesmo relogio do resto do app (UTC-4, sem horario de verao).
        if (typeof getManausDate === 'function') return getManausDate();
        const now = new Date();
        return new Date(now.getTime() + now.getTimezoneOffset() * 60000 - 4 * 3600000);
    }

    function boot() {
        const App = window.EvolutionApp || (typeof EvolutionApp !== 'undefined' ? EvolutionApp : null);
        if (!App || !App.prototype) return;
        const P = App.prototype;

        P.getHolidaySettings = function () {
            if (!this.holidaySettings) {
                let cached = null;
                try { const raw = store() && store().getItem(HOLIDAY_CACHE_KEY); if (raw) cached = JSON.parse(raw); } catch (e) { /* ignora */ }
                this.holidaySettings = normalize(cached || HOLIDAY_DEFAULTS);
            }
            return this.holidaySettings;
        };

        // Chamada por fetchAdminSettings com o que veio do Firestore.
        P.setHolidaySettings = function (raw) {
            if (raw === undefined) return; // documento sem a chave: mantem cache/padrao
            this.holidaySettings = normalize(raw);
            try { store() && store().setItem(HOLIDAY_CACHE_KEY, JSON.stringify(this.holidaySettings)); } catch (e) { /* ignora */ }
            if (this.currentUserId) this.applyHoliday();
            else this.applyLoginHoliday();
        };

        // Decide o que mostrar agora. Idempotente: pode ser chamada varias vezes.
        P.applyHoliday = function () {
            try {
                const H = window.EvoHoliday;
                if (!H || !this.currentUserId) return;
                const cfg = this.getHolidaySettings();
                const now = manausNow();
                const month = now.getMonth(), day = now.getDate(), hour = now.getHours();
                const name = this.currentUser || '';

                // Natal: o mes de dezembro inteiro
                // v8.6: Papai Noel + treno ate o dia 25; depois so a neve ate a virada
                if (cfg.christmas && month === 11) H.startChristmas({ userName: name, mode: 'app', santa: day <= 25 });
                else H.stopChristmas();

                // Contagem regressiva: 31/12 a partir das 18h
                if (cfg.newYear && month === 11 && day === 31 && hour >= 18) {
                    if (!this._holidayCountdown) {
                        this._holidayCountdown = true;
                        const msLeft = ((24 - hour) * 3600 - now.getMinutes() * 60 - now.getSeconds()) * 1000 - now.getMilliseconds();
                        const nextYear = now.getFullYear() + 1;
                        H.startCountdown(Date.now() + msLeft, nextYear, () => {
                            this._holidayCountdown = false;
                            setTimeout(() => this.applyHoliday(), 1500);
                        });
                    }
                } else if (this._holidayCountdown) {
                    this._holidayCountdown = false;
                    H.stopCountdown();
                }

                // Virada: 1 a 7 de janeiro, uma vez por usuario neste aparelho
                if (cfg.newYear && month === 0 && day <= 7) {
                    const year = now.getFullYear();
                    const key = 'evo_newyear_seen_' + year + '_' + this.currentUserId;
                    const st = store();
                    let seen = false;
                    try { seen = !!(st && st.getItem(key)); } catch (e) { /* ignora */ }
                    if (!seen && !this._holidayNyOpen) {
                        this._holidayNyOpen = true;
                        try { st && st.setItem(key, '1'); } catch (e) { /* ignora */ }
                        setTimeout(() => {
                            H.showNewYear({
                                name, year, prevYear: year - 1,
                                onStart: () => {
                                    this._holidayNyOpen = false;
                                    // Abre o painel ja no novo ciclo (contadores zerados — v8.3)
                                    try {
                                        const ym = year + '-01';
                                        const mi = document.getElementById('dashboardMonthInput');
                                        if (mi) mi.value = ym;
                                        this.selectedMonth = ym;
                                        if (typeof this.setDashboardMode === 'function') this.setDashboardMode('all');
                                    } catch (e) { /* ignora */ }
                                }
                            });
                        }, 900);
                    }
                }

                // Revisa a cada minuto (pega 18h do dia 31, meia-noite, fim de dezembro...)
                if (!this._holidayTicker) this._holidayTicker = setInterval(() => this.applyHoliday(), 60000);
            } catch (e) { /* silencioso */ }
        };

        // Tela de login (antes de entrar): so a decoracao de Natal, sem nome.
        P.applyLoginHoliday = function () {
            try {
                const H = window.EvoHoliday;
                if (!H || this.currentUserId) return;
                const screen = document.getElementById('loginScreen');
                if (!screen || screen.classList.contains('hidden')) return;
                const cfg = this.getHolidaySettings();
                const nowL = manausNow();
                if (cfg.christmas && nowL.getMonth() === 11) H.startChristmas({ mode: 'login', santa: nowL.getDate() <= 25 });
                else H.stopChristmas();
            } catch (e) { /* silencioso */ }
        };

        P.stopHoliday = function () {
            try {
                clearInterval(this._holidayTicker);
                this._holidayTicker = null;
                this._holidayCountdown = false;
                const H = window.EvoHoliday;
                if (H) { H.stopChristmas(); H.stopCountdown(); }
                const ny = document.getElementById('evoNewYear');
                if (ny) { ny.remove(); document.body.style.overflow = ''; }
                this._holidayNyOpen = false;
                // Depois do logout a tela de login volta: decora de novo.
                setTimeout(() => { try { this.applyLoginHoliday(); } catch (e) { /* silencioso */ } }, 400);
            } catch (e) { /* silencioso */ }
        };

        // ---- Painel ADM ----
        P.renderHolidayAdmin = function () {
            const cfg = this.getHolidaySettings();
            const a = document.getElementById('holidayXmasEnabled');
            const b = document.getElementById('holidayNewYearEnabled');
            if (a) a.checked = cfg.christmas;
            if (b) b.checked = cfg.newYear;
        };

        P.saveHolidaySettings = async function () {
            if (!this.isAdmin) { this.showToast && this.showToast('Acesso restrito a administradores.', 'error'); return; }
            const next = normalize({
                christmas: !!(document.getElementById('holidayXmasEnabled') || {}).checked,
                newYear: !!(document.getElementById('holidayNewYearEnabled') || {}).checked
            });
            const fs = (typeof db !== 'undefined') ? db : null;
            if (!fs) { this.showToast && this.showToast('Sem conexão com o servidor. Tente novamente.', 'error'); return; }
            try {
                await fs.collection('config').doc('settings').set({ holidaySettings: next }, { merge: true });
                this.setHolidaySettings(next);
                this.showToast && this.showToast('Datas comemorativas salvas.', 'success');
            } catch (e) {
                console.error('Erro ao salvar datas comemorativas:', e);
                this.showToast && this.showToast('Não foi possível salvar. Verifique a conexão.', 'error');
            }
        };
    }

    try { boot(); } catch (e) { /* silencioso */ }

    // Ao abrir o site: se ninguem entrou ainda, decora a tela de login.
    // (Se a sessao for restaurada, showMainApp chama applyHoliday e troca para o painel.)
    function loginBoot(tries) {
        try {
            const a = window.app;
            if (!a || typeof a.applyLoginHoliday !== 'function') {
                if ((tries || 0) < 40) setTimeout(() => loginBoot((tries || 0) + 1), 250);
                return;
            }
            a.applyLoginHoliday();
        } catch (e) { /* silencioso */ }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(loginBoot, 600));
    else setTimeout(loginBoot, 600);
})();
