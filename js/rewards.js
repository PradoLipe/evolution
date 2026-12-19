// js/rewards.js — EVOLUTION v8.9 (barra em etapas com selos, meta com valor, linha de apoio: R$/dia ou projecao) · "Sua evolucao" + novas recompensas
// ------------------------------------------------------------------
// 1. Card "Sua evolucao" (no lugar da antiga Meta): compara o mes atual com
//    o mes anterior do PROPRIO usuario, calculado sozinho pelos registros.
//    Frase principal = ritmo (mesmo dia do mes anterior). Barra = quanto do
//    mes anterior inteiro ja foi feito. Depois de superar: recorde.
// 2. Salvar producao: 4 niveis de comemoracao escolhidos pelo valor bruto
//    (base / acima da media / melhor do mes / superou o mes ou recorde).
// 3. Marcar como pago: moedas ate o card "Recebido". Varios seguidos somam no
//    mesmo painel e a comemoracao maior acontece uma vez so, no fim.
// Quando o card do total esta fora da tela, um painel desce no topo (a pagina
// nunca rola sozinha). Tudo por requestAnimationFrame (Modo de Pouca Energia).
// Qualquer erro e engolido: animacao nunca pode quebrar o app.
(function () {
    'use strict';
    if (typeof EvolutionApp === 'undefined' || !EvolutionApp.prototype) return;
    const P = EvolutionApp.prototype;
    const raf = f => requestAnimationFrame(f);
    const SL = 1.6; // velocidade "media" aprovada na previa

    // ---------- utilitarios ----------
    const eo = k => 1 - Math.pow(1 - k, 3);
    const eio = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const back = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
    const lin = k => k;
    const tw = (ms, fn, ease = eo) => new Promise(r => {
        ms *= SL; const t0 = performance.now();
        const f = t => { const k = Math.min(1, (t - t0) / ms); try { fn(ease(k), k); } catch (e) { r(); return; } k < 1 ? raf(f) : r(); };
        raf(f);
    });
    const wait = ms => new Promise(r => setTimeout(r, ms * SL));
    const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
    const pad = n => String(n).padStart(2, '0');
    const money = v => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const money0 = v => 'R$ ' + Math.round(v || 0).toLocaleString('pt-BR');
    const parseMoney = t => {
        if (!t || /•/.test(t)) return null;
        const n = parseFloat(String(t).replace(/[^\d,-]/g, '').replace(',', '.'));
        return isFinite(n) ? n : null;
    };
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const $ = id => document.getElementById(id);
    const mid = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };
    const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.top >= 8 && r.bottom <= innerHeight - 8; };
    const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } };
    function nowManaus() { try { return getManausDate(); } catch (e) { return new Date(); } }
    function isoDate(d) { try { return formatDateManaus(d); } catch (e) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); } }
    const M = (app, v) => app.financialValuesVisible !== false ? money0(v) : 'R$ ••••';
    const Mc = (app, v) => app.financialValuesVisible !== false ? money(v) : 'R$ ••••';

    // ---------- estatisticas (sempre dos registros do proprio usuario) ----------
    P.getEvolutionStats = function (excludeId) {
        const now = nowManaus();
        const y = now.getFullYear(), m = now.getMonth() + 1, day = now.getDate();
        const cur = y + '-' + pad(m);
        const pd = new Date(y, m - 2, 1);
        const prev = pd.getFullYear() + '-' + pad(pd.getMonth() + 1);
        const prevDays = new Date(y, m - 1, 0).getDate();
        const sameDay = Math.min(day, prevDays);
        const cut = new Date(now.getTime()); cut.setDate(cut.getDate() - 60);
        const cutS = isoDate(cut);
        const list = (Array.isArray(this.entries) ? this.entries : []).filter(e => e && typeof e.data === 'string' && e.data.length >= 10 && (excludeId == null || String(e.id) !== String(excludeId)));
        const months = {};
        let B = 0, PB = 0, prevTotal = 0, prevSame = 0, best = 0, curCount = 0, aSum = 0, aN = 0;
        for (const e of list) {
            const b = (Number(e.bruto) || 0) / 100, k = e.data.slice(0, 7); // registros em centavos
            months[k] = (months[k] || 0) + b;
            if (k === cur) { B += b; if (e.pago) PB += b; curCount++; if (b > best) best = b; }
            else if (k === prev) { prevTotal += b; if (parseInt(e.data.slice(8, 10), 10) <= sameDay) prevSame += b; }
            if (e.data >= cutS && k <= cur) { aSum += b; aN++; }
        }
        let rec = 0, recKey = null;
        for (const k in months) if (k < cur && months[k] > rec) { rec = months[k]; recKey = k; }
        return {
            cur, prev, day, sameDay, B, PB, prevTotal, prevSame, best, curCount,
            avg: aN >= 4 ? aSum / aN : null, rec, recKey,
            daysLeft: new Date(y, m, 0).getDate() - day,
            prevName: MONTHS[pd.getMonth()], curName: MONTHS[m - 1],
            recName: recKey ? MONTHS[parseInt(recKey.slice(5), 10) - 1] : ''
        };
    };
    const hasRec = st => st.prevTotal > 0 && st.rec > st.prevTotal + .5;

    // ---------- barra "Sua evolucao" (card + miniatura do painel) ----------
    const bar = { b: 0, pb: 0, sc: 1, gb: 0, gpb: 0, run: false, ready: false, st: null, app: null, waiters: [] };
    function wantSc() {
        const st = bar.st; if (!st) return 1;
        if (!(st.prevTotal > 0)) return Math.max(bar.b * 1.15, 1);
        if (st.prevSame > 0 && bar.b < st.prevSame) return st.prevSame; // etapa 1: alcancar o ritmo
        if (bar.b < st.prevTotal) return st.prevTotal;
        if (hasRec(st) && bar.b < st.rec) return st.rec * 1.04;
        return Math.max(bar.b * 1.03, (hasRec(st) ? st.rec : st.prevTotal) * 1.04);
    }
    function setW(id, v) { const el = $(id); if (el) el.style.width = v; }
    function setL(id, v) { const el = $(id); if (el) el.style.left = v; }
    // etapa atual: 0 primeiro mes, 1 abaixo do ritmo, 2 a frente do ritmo, 3 passou o mes anterior (falta recorde), 4 recorde
    function stageOf(st, b) {
        if (!(st.prevTotal > 0)) return 0;
        const hr = hasRec(st);
        if (b >= st.prevTotal) return hr && b < st.rec ? 3 : 4;
        return st.prevSame > 0 && b < st.prevSame ? 1 : 2;
    }
    function texts(app, st, b) {
        const stage = stageOf(st, b);
        if (stage === 0) return {
            stage, h: `Seu primeiro mês no Evolution`, behind: false,
            s: `Tudo o que você registrar em ${st.curName} vira a sua base. A partir do mês que vem você acompanha sua evolução aqui.`,
            pct: `${M(app, b)} produzidos`, goal: null
        };
        const prev = st.prevName, p3 = prev.slice(0, 3);
        const dim = st.day + st.daysLeft, left = st.daysLeft + 1; // dias que restam contando hoje
        const proj = st.day >= 5 ? b / st.day * dim : null; // projecao so depois de alguns dias
        const need = (gap, alvo) => left <= 1
            ? `Último dia do mês: faltam <b>${M(app, gap)}</b> para ${alvo}.`
            : `Faltam <b>${M(app, gap)}</b> para ${alvo}: <b>${M(app, gap / left)}/dia</b> até o dia ${dim}.`;
        if (stage === 4) return {
            stage, h: hasRec(st) ? `Novo recorde: <b>${M(app, b - st.rec)}</b> acima do seu melhor mês` : `Novo recorde: <b>${M(app, b - st.prevTotal)}</b> acima de ${prev}`,
            s: proj && proj > b + 1 && left > 1 ? `Nesse ritmo você fecha ${st.curName} com <b>${M(app, proj)}</b>.` : `${cap(st.curName)} já é o seu melhor mês. Cada serviço aumenta o recorde.`,
            pct: '🏆 Melhor mês', goal: null
        };
        if (stage === 3) return {
            stage, h: `Você já superou ${prev} em <b>${M(app, b - st.prevTotal)}</b>`,
            s: proj && proj >= st.rec ? `Nesse ritmo você fecha com <b>${M(app, proj)}</b> e bate seu recorde de ${st.recName} 🔥` : need(st.rec - b, `bater seu recorde de ${st.recName}`),
            pct: Math.floor(b / st.rec * 100) + '% do recorde', goal: '🏆 ' + M(app, st.rec)
        };
        if (stage === 2) {
            const d = b - st.prevSame;
            return {
                stage, h: d >= .5 ? `Você está <b>${M(app, d)} à frente</b> do ritmo de ${prev}` : `Você alcançou o ritmo de ${prev}`,
                s: proj && proj >= st.prevTotal ? `Nesse ritmo você fecha com <b>${M(app, proj)}</b> e supera ${prev} 🔥` : need(st.prevTotal - b, `passar ${prev}`),
                pct: Math.floor(b / st.prevTotal * 100) + '% de ' + prev, goal: '🏁 ' + M(app, st.prevTotal)
            };
        }
        const gap = st.prevSame - b;
        let tip = '';
        if (st.avg > 0) {
            const n = Math.max(1, Math.ceil(gap / st.avg));
            if (n <= 6) tip = n === 1 ? ' Um serviço e você empata.' : ` Uns ${n} serviços e você empata.`;
        }
        return {
            stage, behind: true, h: `Você está a <b>${M(app, gap)}</b> do ritmo de ${prev}`,
            s: `Até ${st.sameDay}/${p3} você tinha <b>${M(app, st.prevSame)}</b>.` + tip,
            pct: Math.floor(b / st.prevSame * 100) + '% do ritmo', goal: '🏁 ' + M(app, st.prevSame)
        };
    }
    function stepsHtml(st, stage) {
        if (stage === 0) return '';
        const CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
        const hr = hasRec(st);
        const list = [];
        if (st.prevSame > 0) list.push({ l: 'Ritmo', done: stage >= 2 });
        list.push({ l: cap(st.prevName), done: stage >= 3 });
        list.push({ l: 'Recorde', done: stage >= 4 });
        if (!hr && list.length > 1) { /* sem recorde antigo: passar o mes anterior ja e o recorde */ list[list.length - 2].done = stage >= 3; }
        let cur = false;
        return list.map((it, i) => {
            let c = 'next';
            if (it.done) c = 'done'; else if (!cur) { c = 'cur'; cur = true; }
            return (i ? '<span class="evo-sep" aria-hidden="true">›</span>' : '') + `<span class="evo-step ${c}">${c === 'done' ? CK : ''}${it.l}</span>`;
        }).join('');
    }
    function renderBar() {
        const st = bar.st, app = bar.app; if (!st || !app) return;
        const card = $('evoCard'); if (!card) return;
        const first = !(st.prevTotal > 0), b = bar.b, sc = bar.sc || 1;
        const pct = v => Math.max(0, Math.min(100, v / sc * 100)) + '%';
        card.classList.toggle('first', first);
        setW('evoFillB', pct(b)); setW('evoFillP', pct(bar.pb)); setW('rwHudFB', pct(b)); setW('rwHudFP', pct(bar.pb));
        const pp = !first && b >= st.prevTotal, hr = hasRec(st), pr = hr && b >= st.rec;
        const show = (id, on) => { const el = $(id); if (el) el.hidden = !on; };
        const label = (id, t, ok) => { const el = $(id); if (!el) return; el.classList.toggle('ok', !!ok); const s = el.querySelector('span'); if (s && s.textContent !== t) s.textContent = t; };
        const pace = !first && b >= st.prevSame; // ja alcancou o ritmo: o alvo vira o mes anterior inteiro
        show('evoMkDay', pace && !pp); setL('evoMkDay', pct(st.prevSame)); label('evoMkDay', 'ritmo', true);
        show('evoMkPrev', pp); setL('evoMkPrev', pct(st.prevTotal)); label('evoMkPrev', '✓ ' + st.prevName, true);
        show('evoMkRec', pp && hr); setL('evoMkRec', pct(st.rec)); label('evoMkRec', pr ? '✓ recorde' : 'recorde', pr);
        const hd = $('rwHudD'), hp = $('rwHudP'), hr2 = $('rwHudR');
        if (hd) { hd.style.display = pace && !pp ? '' : 'none'; hd.style.left = pct(st.prevSame); }
        if (hp) { hp.style.display = pp ? '' : 'none'; hp.style.left = pct(st.prevTotal); }
        if (hr2) { hr2.style.display = pp && hr ? '' : 'none'; hr2.style.left = pct(st.rec); hr2.classList.toggle('ok', pr); }
        const T = texts(app, st, b);
        const h = $('evoHeadline'); if (h) { h.innerHTML = T.h; h.classList.toggle('behind', !!T.behind); }
        const s = $('evoSub'); if (s) s.innerHTML = T.s;
        const p = $('evoPct'); if (p) p.textContent = T.pct;
        const hs = $('rwHudSub'); if (hs) hs.textContent = T.h.replace(/<\/?b>/g, '');
        const lb = $('evoLgB'); if (lb) lb.textContent = M(app, b);
        const lp = $('evoLgP'); if (lp) lp.textContent = M(app, bar.pb);
        const pw = $('evoPaid'); if (pw) pw.hidden = !(bar.pb >= .5);
        const g = $('evoGoal'); if (g) { g.hidden = !T.goal; if (T.goal && g.textContent !== T.goal) g.textContent = T.goal; }
        const sp = $('evoSteps'); if (sp) { const key = T.stage + '|' + st.prevName + '|' + hasRec(st) + '|' + (st.prevSame > 0); if (sp.dataset.k !== key) { sp.dataset.k = key; sp.innerHTML = stepsHtml(st, T.stage); sp.hidden = !T.stage; } }
    }
    function tick() {
        try {
            const f = 1 - Math.pow(1 - .075, 1 / SL);
            bar.b += (bar.gb - bar.b) * f; bar.pb += (bar.gpb - bar.pb) * f;
            if (Math.abs(bar.gb - bar.b) < .3) bar.b = bar.gb;
            if (Math.abs(bar.gpb - bar.pb) < .3) bar.pb = bar.gpb;
            const ws = wantSc(); bar.sc += (ws - bar.sc) * f; if (Math.abs(ws - bar.sc) < .5) bar.sc = ws;
            bar.waiters = bar.waiters.filter(w => { if (bar.b >= w.v - .01) { w.r(); return false; } return true; });
            renderBar();
            if (bar.b !== bar.gb || bar.pb !== bar.gpb || bar.sc !== ws) raf(tick); else bar.run = false;
        } catch (e) { bar.run = false; bar.waiters.forEach(w => w.r()); bar.waiters = []; }
    }
    function barTo(b, pb) { bar.gb = b; bar.gpb = pb; if (!bar.run) { bar.run = true; raf(tick); } }
    const reach = v => new Promise(r => { if (bar.b >= v - .01) r(); else { bar.waiters.push({ v, r }); setTimeout(r, 6000); } });

    P.renderEvolution = function () {
        try {
            if (!$('evoCard')) return;
            if (this._rwHold) return; // durante uma comemoracao quem move a barra e a animacao
            const st = this.getEvolutionStats();
            bar.st = st; bar.app = this;
            if (!bar.ready || bar.user !== this.currentUserId) {
                bar.ready = true; bar.user = this.currentUserId;
                bar.b = bar.gb = st.B; bar.pb = bar.gpb = st.PB; bar.sc = wantSc(); renderBar(); return;
            }
            barTo(st.B, st.PB);
            renderBar();
        } catch (e) { /* silencioso */ }
    };

    // ---------- a Meta antiga sai do app (dados no Firebase ficam intactos) ----------
    P.updateMetaProgress = function () { this.renderEvolution(); };
    P.loadMeta = function () { this.metaMensal = 0; };
    P.loadMetaFromFirestore = function () { };
    P.renderMetaCard = function () { };
    P.saveMeta = function () { };
    P.cancelMeta = function () { };
    P.toggleMetaEditor = function () { };
    P.syncMetaToFirestore = function () { };

    // ---------- elementos flutuantes (criados uma vez) ----------
    const ICO = {
        blue: '<svg viewBox="0 0 24 24" fill="none" stroke="#b9d6f5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/></svg>',
        gold: '<svg viewBox="0 0 24 24" fill="none" stroke="#f2c14e" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 14.5h2"/></svg>'
    };
    function ensureDom() {
        if ($('rwHud')) return;
        const d = document.createElement('div');
        d.innerHTML =
            '<div class="rw-hud" id="rwHud" aria-hidden="true"><div class="evo-glow"></div><div class="rw-sheen"></div><div class="rw-hud-ic" id="rwHudI"></div><div><small id="rwHudL"></small><b id="rwHudV"></b></div>' +
            '<div class="rw-hud-bar"><div class="evo-fill-b" id="rwHudFB"></div><div class="evo-fill-p" id="rwHudFP"></div><i id="rwHudD" class="ok"></i><i id="rwHudP" class="ok"></i><i id="rwHudR"></i></div><div class="rw-hud-sub" id="rwHudSub"></div></div>' +
            '<div class="rw-toast" id="rwToast" role="status"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2c1 3.5 5 5.6 5 10a5 5 0 0 1-10 0c0-2 1-3.4 2-4.3.2 1.6 1 2.6 2 2.9C11 8.3 11.4 5 12 2z" fill="#7be5cb"/></svg><span id="rwToastTx"></span></div>' +
            '<div class="rw-ms" id="rwMs" role="dialog" aria-modal="true" aria-labelledby="rwMsT"><div class="rw-msc" id="rwMsc"><svg class="rw-rays" id="rwRays" viewBox="-100 -100 200 200"></svg>' +
            '<svg class="rw-tro" viewBox="0 0 110 110" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="rwTg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#c3871a"/></linearGradient></defs>' +
            '<path class="rw-tp" d="M33 18h44v22c0 14-10 24-22 24S33 54 33 40z" fill="url(#rwTg)" stroke="#fff3c4" stroke-width="2"/><path class="rw-tp" d="M33 24H21c0 12 6 18 14 19M77 24h12c0 12-6 18-14 19" stroke="#f2c14e" stroke-width="5"/>' +
            '<path class="rw-tp" d="M49 64v12h12V64M38 90h34l-4-14H42z" fill="url(#rwTg)" stroke="#fff3c4" stroke-width="2"/><path class="rw-tp" d="M55 26l3.5 7 7.5 1-5.5 5.3 1.3 7.7L55 43.3 48.2 47l1.3-7.7L44 34l7.5-1z" fill="#fff8de"/></svg>' +
            '<h3 id="rwMsT"></h3><div class="rw-big" id="rwMsBig"></div><p id="rwMsP"></p><p class="rw-nx" id="rwMsN"></p><button type="button" id="rwMsB">Continuar</button></div></div>' +
            '<canvas class="rw-fx" id="rwFx"></canvas>';
        while (d.firstChild) document.body.appendChild(d.firstChild);
        sizeFx(); addEventListener('resize', sizeFx);
        if (bar.st) renderBar();
    }

    // ---------- particulas (canvas) ----------
    let PT = [], RG = [], fxRun = false, cx = null;
    function sizeFx() { const cv = $('rwFx'); if (!cv) return; const dp = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dp; cv.height = innerHeight * dp; cx = cv.getContext('2d'); cx.setTransform(dp, 0, 0, dp, 0, 0); }
    function fxLoop() {
        if (!cx) { fxRun = false; return; }
        cx.clearRect(0, 0, innerWidth, innerHeight); const q = 1 / SL;
        RG = RG.filter(g => { g.t += 1 / 60 / SL; const k = g.t / g.d; if (k >= 1) return false; cx.globalAlpha = (1 - k) * .9; cx.strokeStyle = g.c; cx.lineWidth = g.w * (1 - k) + .5; cx.beginPath(); cx.arc(g.x, g.y, g.r0 + (g.r1 - g.r0) * eo(k), 0, 7); cx.stroke(); return true; });
        PT = PT.filter(p => {
            const dr = 1 - (1 - p.drag) * q; p.vx *= dr; p.vy = p.vy * dr + p.g * q * q; p.x += p.vx * q; p.y += p.vy * q; p.rot += p.vr * q; p.l += q;
            const k = p.l / p.max; if (k >= 1) return false;
            cx.globalAlpha = k < .7 ? 1 : (1 - k) / .3; cx.fillStyle = p.c; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot);
            if (p.s === 'rect') { cx.scale(1, Math.cos(p.l * .2)); cx.fillRect(-p.z / 2, -p.z / 4, p.z, p.z / 2); }
            else if (p.s === 'star') { cx.beginPath(); for (let i = 0; i < 4; i++) { cx.rotate(Math.PI / 2); cx.moveTo(0, 0); cx.quadraticCurveTo(p.z * .18, p.z * .18, 0, p.z); } cx.fill(); }
            else { cx.beginPath(); cx.arc(0, 0, p.z / 2, 0, 7); cx.fill(); }
            cx.restore(); return true;
        });
        cx.globalAlpha = 1;
        if (PT.length || RG.length) raf(fxLoop); else { fxRun = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
    }
    function go() { if (!fxRun) { fxRun = true; raf(fxLoop); } }
    function burst(x, y, n, cols, o = {}) {
        for (let i = 0; i < n; i++) {
            const a = (o.a0 != null ? o.a0 : 0) + (o.spread != null ? o.spread : 6.283) * Math.random(), sp = (o.sp || 5) * (.45 + Math.random() * .8);
            PT.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), g: o.g != null ? o.g : .16, drag: o.drag || .96, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, l: 0, max: (o.life || 55) + Math.random() * 25, z: (o.z || 7) * (.6 + Math.random() * .8), c: cols[i % cols.length], s: o.shape ? o.shape[i % o.shape.length] : 'dot' });
        }
        go();
    }
    function ring(x, y, c, r0, r1, d = .55, w = 4) { RG.push({ x, y, c, r0, r1, d, w, t: 0 }); go(); }
    const CONF = ['#f2c14e', '#e7b04a', '#7be5cb', '#ffffff', '#0e6b5a', '#8fb6e3'];
    function cannons() {
        for (let w = 0; w < 3; w++) setTimeout(() => {
            burst(0, innerHeight, 40, CONF, { a0: -Math.PI * .42, spread: Math.PI * .2, sp: 17, g: .22, drag: .985, shape: ['rect', 'rect', 'star', 'dot'], z: 10, life: 95 });
            burst(innerWidth, innerHeight, 40, CONF, { a0: -Math.PI * .78, spread: Math.PI * .2, sp: 17, g: .22, drag: .985, shape: ['rect', 'rect', 'star', 'dot'], z: 10, life: 95 });
        }, w * 260 * SL);
    }

    // ---------- efeitos de apoio ----------
    function bump(el, amt = .04, ms = 260) { if (!el) return; return tw(ms, (k, l) => { el.style.transform = `scale(${1 + amt * Math.sin(l * Math.PI)})`; }, lin).then(() => { el.style.transform = ''; }); }
    function glow(card, col, ms = 900) {
        if (!card) return;
        let g = card.querySelector(':scope > .evo-glow');
        if (!g) { g = document.createElement('div'); g.className = 'evo-glow'; if (getComputedStyle(card).position === 'static') card.style.position = 'relative'; card.appendChild(g); }
        return tw(ms, (k, l) => { g.style.opacity = String(Math.sin(l * Math.PI) * .9); g.style.boxShadow = `inset 0 0 0 2px ${col}, 0 0 28px ${col}`; }, lin);
    }
    function sweep(el, ms = 650) { const sh = el && el.querySelector('.evo-sheen, .rw-sheen'); if (!sh) return; return tw(ms, (k, l) => { sh.style.opacity = String(Math.sin(l * Math.PI)); sh.style.left = (-60 + 180 * k) + '%'; }, eio); }
    function chip(text, cls, x, y) {
        const c = document.createElement('div'); c.className = 'rw-chip ' + cls; c.textContent = text; document.body.appendChild(c);
        const w = c.offsetWidth, xx = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2));
        return tw(1400, (k, l) => { const pop = l < .18 ? back(l / .18) : 1; c.style.transform = `translate(${xx}px,${y - 46 * eo(l)}px) scale(${.6 + .4 * pop})`; c.style.opacity = String(l < .7 ? 1 : 1 - (l - .7) / .3); }, lin).then(() => c.remove());
    }
    let toastQ = Promise.resolve();
    function toast(html) {
        toastQ = toastQ.then(async () => {
            const t = $('rwToast'); if (!t) return; $('rwToastTx').innerHTML = html;
            // distancia em px ate sair inteiro da tela (antes era % da altura do aviso e sobrava um pedaco atras do menu)
            const off = () => t.offsetHeight + (parseFloat(getComputedStyle(t).bottom) || 0) + 40;
            t.style.visibility = 'visible'; t.style.opacity = '1';
            try {
                await tw(420, k => { t.style.transform = `translate(-50%,${off() * (1 - k)}px)`; }, back);
                await wait(1900);
                await tw(320, k => { t.style.transform = `translate(-50%,${off() * k}px)`; t.style.opacity = String(1 - k); }, k => k * k);
            } finally { t.style.visibility = 'hidden'; t.style.opacity = '0'; t.style.transform = ''; }
        }).catch(() => { });
    }

    // ---------- painel do topo ----------
    let hudKind = null, hudTimer = null;
    function hudFill(kind, label, text) { const h = $('rwHud'); h.className = 'rw-hud ' + kind; $('rwHudI').innerHTML = ICO[kind]; $('rwHudL').textContent = label; $('rwHudV').textContent = text; }
    async function hudShow(kind, label, text) {
        clearTimeout(hudTimer);
        if (hudKind) { if (hudKind !== kind) { hudKind = kind; hudFill(kind, label, text); } return; }
        hudKind = kind; hudFill(kind, label, text); renderBar();
        await tw(420, k => { $('rwHud').style.transform = `translate(-50%,${-190 + 190 * k}%)`; }, back);
    }
    function hudHide(ms) {
        clearTimeout(hudTimer);
        hudTimer = setTimeout(() => { if (!hudKind) return; hudKind = null; tw(320, k => { if (!hudKind) $('rwHud').style.transform = `translate(-50%,${-190 * k}%)`; }, k => k * k); }, ms * SL);
    }
    // alvo da animacao: o card de verdade (se estiver na tela) ou o painel do topo
    async function target(kind, cardId, valId, label, text) {
        const card = $(cardId), val = $(valId);
        if (!hudKind && card && val && vis(card)) return { card, val, hud: false };
        await hudShow(kind, label, text);
        return { card: $('rwHud'), val: $('rwHudV'), hud: true };
    }
    const chipY = T => T.hud ? T.card.getBoundingClientRect().bottom + 46 : mid(T.val).r.top - 6;

    // ---------- momento especial ----------
    function msSeenKey(app, st, k) { return `evo_rw_ms_${app.currentUserId || 'x'}_${st.cur}_${k}`; }
    function msSeen(app, st, k) { try { return localStorage.getItem(msSeenKey(app, st, k)) === '1'; } catch (e) { return false; } }
    function msMark(app, st, k) { try { localStorage.setItem(msSeenKey(app, st, k), '1'); } catch (e) { } }
    function milestone(app, st, kind) {
        return new Promise(res => {
            const ms = $('rwMs'), msc = $('rwMsc');
            const isPrev = kind === 'prev';
            const ref = isPrev ? st.prevTotal : st.rec;
            const recordToo = !isPrev || !hasRec(st);
            $('rwMsT').textContent = isPrev && hasRec(st) ? `Você superou ${st.prevName}!` : 'Novo recorde!';
            $('rwMsBig').textContent = '+ ' + Mc(app, st.B - ref);
            $('rwMsP').textContent = isPrev && hasRec(st)
                ? `${cap(st.curName)} já passou o mês inteiro de ${st.prevName}` + (st.daysLeft > 0 ? `, e ainda faltam ${st.daysLeft} dias.` : '.')
                : `${cap(st.curName)} agora é o seu melhor mês no Evolution` + (isPrev ? `, acima de ${st.prevName}.` : `, acima de ${st.recName}.`);
            $('rwMsN').textContent = isPrev && hasRec(st) ? `Próximo alvo: seu recorde de ${st.recName} (${M(app, st.rec)}).` : 'Cada serviço daqui pra frente aumenta o recorde.';
            if (!recordToo) { /* so superou o mes anterior */ }
            $('rwRays').innerHTML = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.283; return `<path d="M0 0L${Math.cos(a - .1) * 100} ${Math.sin(a - .1) * 100}L${Math.cos(a + .1) * 100} ${Math.sin(a + .1) * 100}z" fill="#f2c14e"/>`; }).join('');
            ms.style.display = 'flex'; ms.style.opacity = '0';
            let open = true;
            const spin = t => { if (!open) return; $('rwRays').style.transform = `rotate(${t / 60 / SL}deg)`; raf(spin); }; raf(spin);
            tw(300, k => { ms.style.opacity = String(k); });
            tw(620, k => { msc.style.transform = `translateY(${40 * (1 - k)}px) scale(${.7 + .3 * k})`; }, back);
            const parts = Array.from(msc.querySelectorAll('.rw-tp'));
            parts.forEach(p => { p.style.opacity = '0'; p.style.transformOrigin = '55px 50px'; });
            parts.forEach((p, i) => setTimeout(() => tw(420, k => { p.style.opacity = String(Math.min(1, k * 1.5)); p.style.transform = `translateY(${14 * (1 - k)}px) scale(${.6 + .4 * k})`; }, back), (160 + i * 110) * SL));
            const big = $('rwMsBig'), amount = st.B - ref;
            if (app.financialValuesVisible !== false) setTimeout(() => tw(800, k => { big.textContent = '+ ' + money(amount * k); }, eio), 360 * SL);
            setTimeout(() => { const c = mid(msc); ring(c.x, c.r.top + 90, '#f2c14e', 30, 220, .8, 6); cannons(); buzz([30, 60, 30, 60, 80]); }, 300 * SL);
            const close = async () => {
                if (!open) return; open = false; $('rwMsB').onclick = null; ms.onclick = null;
                await tw(260, k => { ms.style.opacity = String(1 - k); msc.style.transform = `scale(${1 - .06 * k})`; }, lin);
                ms.style.display = 'none'; res();
            };
            $('rwMsB').onclick = close; ms.onclick = e => { if (e.target === ms) close(); };
            setTimeout(() => { try { $('rwMsB').focus({ preventScroll: true }); } catch (e) { } }, 400);
        });
    }

    // ---------- regra dos niveis ----------
    function classify(app, st, v, inCur) {
        if (inCur && st.prevTotal > 0) {
            const marks = [{ v: st.prevTotal, k: 'prev' }];
            if (hasRec(st)) marks.push({ v: st.rec, k: 'rec' });
            let hit = null;
            for (const mk of marks) if (st.B < mk.v && st.B + v >= mk.v && !msSeen(app, st, mk.k)) hit = mk; // fica com o maior
            if (hit) return { tier: 'marco', mark: hit };
        }
        if (inCur && st.curCount >= 3 && v > st.best) return { tier: 'top' };
        if (st.avg && v >= st.avg * 1.25) return { tier: 'boa', pct: Math.round((v / st.avg - 1) * 100) };
        return { tier: 'base' };
    }
    function paceText(app, st) {
        if (!(st.prevTotal > 0)) return `${M(app, st.B)} em ${st.curName} até agora`;
        if (st.B >= st.prevTotal) return `<b>${M(app, st.B - st.prevTotal)}</b> acima de ${st.prevName}`;
        const d = st.B - st.prevSame;
        return d >= 0 ? `agora você está <b>${M(app, d)} à frente</b> do ritmo de ${st.prevName}` : `você está a <b>${M(app, -d)}</b> do ritmo de ${st.prevName}`;
    }

    // ---------- 1. salvar producao ----------
    const CK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const STAR = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z"/></svg>';
    const UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16l6-6 4 4 6-7M15 7h5v5"/></svg>';

    const origConfirm = P.confirmSaveEntry;
    if (typeof origConfirm === 'function') {
        P.confirmSaveEntry = function () {
            if (this._pendingEntry) {
                try { this._rwBefore = { bruto: parseMoney(($('dashBruto') || {}).textContent), st: this.getEvolutionStats() }; } catch (e) { this._rwBefore = null; }
                this._rwHold = true; this._rwQuiet = true;
            }
            try { return origConfirm.apply(this, arguments); }
            finally {
                this._rwQuiet = false;
                if (this._rwHold && !this._rwSaving && !this._rwPaying) { this._rwHold = false; this.renderEvolution(); }
            }
        };
    }
    // o toast "Registro salvo!" / "Marcado como pago" da lugar a mensagem nova
    const origToast = P.showToast;
    if (typeof origToast === 'function') {
        P.showToast = function (msg) {
            if (this._rwQuiet && (msg === 'Registro salvo!' || msg === '✓ Marcado como pago')) return;
            return origToast.apply(this, arguments);
        };
    }

    P.celebrateEntrySaved = function (entry, fromRect) {
        this._rwSaving = true;
        rewardSave(this, entry, fromRect).catch(() => { }).finally(() => {
            this._rwSaving = false;
            if (!this._rwPaying) { this._rwHold = false; this.renderEvolution(); }
        });
    };

    async function rewardSave(app, entry, fromRect) {
        ensureDom();
        const before = app._rwBefore || {}; app._rwBefore = null;
        const st0 = before.st || app.getEvolutionStats(entry.id);
        const v = (Number(entry.bruto) || 0) / 100; // centavos -> reais
        const inCur = typeof entry.data === 'string' && entry.data.slice(0, 7) === st0.cur;
        const cls = classify(app, st0, v, inCur), tier = cls.tier;
        const big = tier !== 'base', gold = tier === 'top' || tier === 'marco';
        const st1 = app.getEvolutionStats();
        bar.st = st1; bar.app = app;

        // cartao que aparece
        const f = document.createElement('div'); f.className = 'rw-fly ' + tier;
        const BADGE = { boa: UP + 'Acima da sua média', top: STAR + 'Melhor serviço do mês', marco: STAR + 'Serviço que virou o mês' };
        f.innerHTML = (big ? `<div class="rw-badge ${tier}">${BADGE[tier]}</div>` : '') +
            `<svg class="rw-ck" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="none" stroke="${gold ? '#f2c14e' : '#7be5cb'}" stroke-width="3" stroke-dasharray="95" stroke-dashoffset="95"/><path d="M10 17.5l5 5 9-10" fill="none" stroke="${gold ? '#c3871a' : '#0e6b5a'}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="24" stroke-dashoffset="24"/></svg>` +
            `<div><strong>${esc(entry.navio)}</strong><span>${esc(entry.dataF || '')}${entry.turno ? ' · ' + esc(entry.turno) : ''}</span></div><em>${esc(Mc(app, v))}</em>`;
        f.style.opacity = '0';
        document.body.appendChild(f);
        const ckC = f.querySelector('circle'), ckP = f.querySelector('path[stroke-dasharray="24"]'), badge = f.querySelector('.rw-badge');
        if (badge) badge.style.opacity = '0';
        const fw = f.offsetWidth, fh = f.offsetHeight;
        const sy0 = fromRect ? fromRect.top + fromRect.height / 2 : innerHeight * .45;
        const x = Math.max(8, Math.min(innerWidth - fw - 8, innerWidth / 2 - fw / 2)), y = Math.max(80, Math.min(innerHeight - fh - 120, sy0 - fh / 2));
        const place = (xx, yy, s, o) => { f.style.transform = `translate(${xx}px,${yy}px) scale(${s})`; f.style.opacity = String(o); };
        await tw(big ? 440 : 340, k => place(x, y + 36 * (1 - k), (big ? .5 : .6) + (big ? .5 : .4) * k, Math.min(1, k * 1.6)), back);
        const cc = x + fw / 2, cy = y + fh / 2;
        if (tier === 'base') { ring(cc, cy, '#7be5cb', 20, fw * .6, .5, 4); burst(cc, cy, 14, ['#7be5cb', '#b8f3e4', '#ffffff'], { sp: 4.5, g: .1, z: 7, life: 40 }); buzz(14); }
        if (tier === 'boa') { ring(cc, cy, '#7be5cb', 20, fw * .75, .55, 5); setTimeout(() => ring(cc, cy, '#0e6b5a', 20, fw * .6, .5, 3), 120 * SL); burst(cc, cy, 32, ['#7be5cb', '#0e6b5a', '#ffffff', '#b8f3e4'], { sp: 6.5, g: .12, shape: ['dot', 'star', 'dot'], z: 8 }); buzz([14, 40, 20]); }
        if (gold) {
            ring(cc, cy, '#f2c14e', 20, fw * .85, .6, 6); setTimeout(() => ring(cc, cy, '#7be5cb', 20, fw * .7, .55, 4), 110 * SL); setTimeout(() => ring(cc, cy, '#ffffff', 20, fw * .5, .45, 3), 220 * SL);
            burst(cc, cy, 54, ['#f2c14e', '#fff3c4', '#e7b04a', '#7be5cb', '#ffffff'], { sp: 8, g: .13, shape: ['star', 'dot', 'star', 'rect'], z: 9, life: 62 }); buzz([18, 40, 18, 40, 30]);
        }
        if (badge) tw(380, k => { badge.style.opacity = String(k); badge.style.transform = `translateX(-50%) translateY(${8 * (1 - k)}px) scale(${.5 + .5 * k})`; }, back);

        const after = parseMoney(($('dashBruto') || {}).textContent);
        const finalTxt = ($('dashBruto') || {}).textContent || '';
        const fromV = before.bruto != null ? before.bruto : (after != null ? after - v : null);
        const Tp = target('blue', 'cardBruto', 'dashBruto', 'Total Bruto', fromV != null ? Mc(app, fromV) : finalTxt);
        await tw(200, k => ckC.setAttribute('stroke-dashoffset', String(95 * (1 - k))));
        await tw(150, k => ckP.setAttribute('stroke-dashoffset', String(24 * (1 - k))));
        const T = await Tp;
        if (!T.hud && fromV != null && app.financialValuesVisible !== false) T.val.textContent = money(fromV);
        await wait(big ? 260 : 90);

        // voa: para o registro no historico (se estiver na tela) ou para o total
        const sx = cc, sy = cy;
        const curve = (k, tx, ty, lift) => { const cxp = (sx + tx) / 2 + 60, cyp = Math.min(sy, ty) - lift; return [(1 - k) * (1 - k) * sx + 2 * (1 - k) * k * cxp + k * k * tx, (1 - k) * (1 - k) * sy + 2 * (1 - k) * k * cyp + k * k * ty]; };
        const tc = gold ? '#f2c14e' : '#7be5cb';
        const trail = (px, py) => { if (Math.random() < (big ? .8 : .45)) { PT.push({ x: px + (Math.random() - .5) * fw * .5, y: py + fh * .3, vx: 0, vy: .4, g: .02, drag: .98, rot: 0, vr: 0, l: 0, max: 28, z: big ? 6 : 5, c: tc, s: gold ? 'star' : 'dot' }); go(); } };
        let row = null;
        try { row = document.querySelector(`#histList [data-entry-id="${CSS.escape(String(entry.id))}"]`); } catch (e) { }
        if (row && vis(row)) {
            row.style.opacity = '0';
            await tw(560, k => { const r = mid(row); const [px, py] = curve(k, r.x, r.y, 110); place(px - fw / 2, py - fh / 2, 1 - .18 * k, 1 - .85 * Math.max(0, (k - .75) / .25)); trail(px, py); }, eio);
            f.remove(); row.style.opacity = '';
            const t = mid(row); ring(t.x, t.y, tc, 10, t.r.width * .55, .45, 3);
            tw(380, k => { row.style.transform = `scale(${.94 + .06 * k})`; }, back).then(() => { row.style.transform = ''; });
        } else {
            await tw(560, k => { const t = mid(T.val); const [px, py] = curve(k, t.x, t.y, 60); place(px - fw / 2, py - fh / 2, 1 - .75 * k, 1 - Math.max(0, (k - .7) / .3)); trail(px, py); }, eio);
            f.remove();
        }
        buzz(12);

        // total sobe contando + barra avanca
        const c = mid(T.val);
        chip('+ ' + Mc(app, v), 'b', c.x, chipY(T));
        glow(T.card, gold ? 'rgba(231,176,74,.6)' : 'rgba(143,182,227,.6)');
        bump(T.hud ? T.val : T.card, big ? .07 : .04, 320);
        burst(c.x, T.hud ? T.card.getBoundingClientRect().bottom : c.r.top + 10, big ? 22 : 10, gold ? ['#f2c14e', '#fff3c4', '#8fb6e3'] : ['#8fb6e3', '#2b5f93', '#ffffff'], { sp: 3.5, g: .08, up: T.hud ? -1 : 1.2, shape: ['star'], z: 9, life: 40 });
        barTo(st1.B, st1.PB);
        if (big) { sweep($('evoTrack'), 900); if (T.hud) sweep(T.card, 800); }
        if (fromV != null && after != null && app.financialValuesVisible !== false) await tw(big ? 1000 : 750, k => { T.val.textContent = money(fromV + (after - fromV) * k); }, eio);
        else await wait(600);
        if (T.hud) T.val.textContent = finalTxt; const real = $('dashBruto'); if (real) real.textContent = finalTxt;

        if (tier === 'marco') {
            await reach(cls.mark.v);
            msMark(app, st0, cls.mark.k);
            const mkEl = $(cls.mark.k === 'prev' ? 'evoMkPrev' : 'evoMkRec');
            if (mkEl && vis(mkEl)) { const m = mid(mkEl); ring(m.x, m.y + 7, '#58c9a2', 6, 40, .5, 3); burst(m.x, m.y + 7, 12, ['#58c9a2', '#7be5cb', '#fff'], { sp: 3, g: .06, shape: ['star'], z: 8, life: 30 }); }
            await wait(500);
            if (T.hud) hudHide(0);
            await milestone(app, st1, cls.mark.k);
        } else {
            if (T.hud) hudHide(1100);
            const pace = inCur ? paceText(app, st1) : '';
            const tail = pace ? ' · ' + pace : '';
            if (tier === 'base') toast(inCur ? `+ ${M(app, v)}${tail}` : `Registro salvo · ${M(app, v)}`);
            if (tier === 'boa') toast(`Serviço <b>${cls.pct}% acima</b> da sua média${tail}`);
            if (tier === 'top') toast(`<b>Melhor serviço de ${st1.curName}</b>${tail}`);
        }
    }

    // ---------- 2. marcar como pago ----------
    P.triggerPaymentAnimation = function () { }; // substituida pelas moedas abaixo
    const COIN = '<svg viewBox="0 0 26 26"><defs><radialGradient id="rwCg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#f2c14e"/><stop offset="1" stop-color="#b47a14"/></radialGradient></defs><circle cx="13" cy="13" r="12" fill="url(#rwCg)" stroke="#9a6a12" stroke-width="1.2"/><circle cx="13" cy="13" r="8.6" fill="none" stroke="#fff2c0" stroke-opacity=".7" stroke-width="1"/><text x="13" y="17" text-anchor="middle" font-family="Inter,sans-serif" font-size="9.5" font-weight="800" fill="#7a4f08">R$</text></svg>';
    const payBtn = id => { try { return document.querySelector(`#histList [data-entry-id="${CSS.escape(String(id))}"] [data-history-action="pay"]`); } catch (e) { return null; } };
    let sess = null;
    function roll(s) {
        if (s.dead) return;
        if (!s.T) { raf(() => roll(s)); return; }
        if (s.masked) { if (!s.done) raf(() => roll(s)); return; }
        s.shown += (s.goal - s.shown) * (1 - Math.pow(1 - .16, 1 / SL));
        if (Math.abs(s.goal - s.shown) < .005) s.shown = s.goal;
        s.T.val.textContent = money(s.shown);
        if (!s.done || s.shown !== s.goal) raf(() => roll(s));
    }

    const origToggle = P.togglePago;
    if (typeof origToggle === 'function') {
        P.togglePago = async function (id) {
            const e = (Array.isArray(this.entries) ? this.entries : []).find(x => String(x.id) === String(id));
            if (!e || e.pago) return origToggle.apply(this, arguments); // desmarcar: sem festa
            const oldBtn = payBtn(id), rect = oldBtn ? oldBtn.getBoundingClientRect() : null;
            const before = parseMoney(($('dashPago') || {}).textContent);
            this._rwHold = true; this._rwQuiet = true; this._rwPaying = true;
            let r;
            try { r = await origToggle.apply(this, arguments); }
            finally { this._rwQuiet = false; }
            try { rewardPay(this, e, rect, before); }
            catch (err) { this._rwPaying = false; this._rwHold = false; this.renderEvolution(); }
            return r;
        };
    }

    async function rewardPay(app, e, oldRect, before) {
        ensureDom();
        const after = parseMoney(($('dashPago') || {}).textContent);
        const masked = app.financialValuesVisible === false || before == null || after == null;
        const delta = masked ? 0 : after - before;
        const st = app.getEvolutionStats(); bar.st = st; bar.app = app;
        const inCur = typeof e.data === 'string' && e.data.slice(0, 7) === st.cur;
        const eb = (Number(e.bruto) || 0) / 100;
        if (!sess) {
            const s = { start: masked ? 0 : before, shown: masked ? 0 : before, goal: masked ? 0 : before, pend: 0, sum: 0, n: 0, idle: null, done: false, masked, T: null };
            s.ready = target('gold', 'dashPago', 'dashPago', 'Recebido', masked ? 'R$ ••••' : money(before)).then(T => {
                s.T = T; if (T.card && T.card.id !== 'rwHud') s.T.card = T.card.closest('.stat-card') || T.card;
            });
            sess = s; roll(s);
        }
        const s = sess; s.pend++; s.sum += (Number(e.liquido) || 0) / 100; s.n++; clearTimeout(s.idle);
        if (!masked && !s.masked) s.final = after;
        // botao "Pago" recem-desenhado: pulo + brilho verde
        const nb = payBtn(e.id);
        const nr = nb ? nb.getBoundingClientRect() : null;
        const pr = nr && nr.width ? nr : (oldRect && oldRect.width ? oldRect : null);
        const pc = pr ? { x: pr.left + pr.width / 2, y: pr.top + pr.height / 2 } : { x: innerWidth / 2, y: innerHeight * .6 };
        if (nb) tw(420, k => { nb.style.transform = `scale(${.8 + .2 * k})`; }, back).then(() => { nb.style.transform = ''; });
        ring(pc.x, pc.y, '#4fd3a0', 16, 64, .45, 4);
        burst(pc.x, pc.y, 14, ['#4fd3a0', '#11865f', '#ffffff'], { sp: 4, g: .1, z: 7, life: 34 });
        buzz([14, 40, 14]);
        await s.ready;
        const N = 6, flights = [];
        for (let i = 0; i < N; i++) {
            flights.push(wait(i * 55).then(() => {
                const c = document.createElement('div'); c.className = 'rw-coin'; c.innerHTML = COIN; document.body.appendChild(c);
                const st0 = { x: pc.x + (Math.random() - .5) * 20, y: pc.y }, side = (i % 2 ? 1 : -1) * (30 + Math.random() * 45), lift = 110 + Math.random() * 30;
                return tw(560 + Math.random() * 80, (k, l) => {
                    const t = mid(s.T.val);
                    const c1x = st0.x + side, c1y = Math.min(st0.y, t.y) - lift;
                    const px = (1 - k) * (1 - k) * st0.x + 2 * (1 - k) * k * c1x + k * k * t.x, py = (1 - k) * (1 - k) * st0.y + 2 * (1 - k) * k * c1y + k * k * t.y;
                    const sc = l < .15 ? back(l / .15) : 1 - .35 * Math.max(0, (l - .8) / .2);
                    c.style.transform = `translate(${px}px,${py}px) scale(${sc * Math.cos(l * Math.PI * 5)},${sc})`;
                }, eio).then(() => {
                    c.remove(); const t = mid(s.T.val);
                    s.goal += delta / N;
                    if (inCur) barTo(bar.gb, bar.gpb + eb / N);
                    burst(t.x, t.y, 5, ['#f2c14e', '#fff3c4', '#e7b04a'], { sp: 3, g: .06, shape: ['star'], z: 8, life: 26 });
                    bump(s.T.hud ? s.T.val : s.T.card, .04, 170); buzz(6);
                    if (i === 0) glow(s.T.card, 'rgba(231,176,74,.6)', 900);
                });
            }));
        }
        await Promise.all(flights);
        s.pend--;
        if (s.pend === 0) s.idle = setTimeout(() => finale(app, s), 600 * SL);
    }
    async function finale(app, s) {
        if (sess === s) sess = null;
        if (s.final != null) s.goal = s.final;
        const T = s.T, cd = T.card.getBoundingClientRect(), c = mid(T.val);
        sweep(T.card, 600); sweep($('evoTrack'), 800);
        chip('+ ' + Mc(app, s.sum) + ' recebido' + (s.n > 1 ? ` · ${s.n} navios` : ''), 'g', c.x, chipY(T));
        if (T.hud) burst(cd.left + cd.width / 2, cd.bottom - 4, 44, CONF, { a0: Math.PI * .08, spread: Math.PI * .84, sp: 7, g: .18, drag: .975, shape: ['rect', 'rect', 'star', 'dot'], z: 9, life: 65 });
        else burst(cd.left + cd.width / 2, cd.top + 6, 44, CONF, { a0: -Math.PI * .95, spread: Math.PI * .9, sp: 8, g: .2, drag: .975, up: 1, shape: ['rect', 'rect', 'star', 'dot'], z: 9, life: 65 });
        buzz([20, 60, 30]);
        await wait(500);
        s.done = true;
        await wait(300);
        s.dead = true;
        app._rwPaying = false;
        if (!app._rwSaving) app._rwHold = false;
        try { app.updateDashboard(); } catch (e) { } // texto final exato dos cards e da barra
        if (T.hud) hudHide(900);
    }
})();
