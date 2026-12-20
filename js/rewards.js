// js/rewards.js — EVOLUTION v9.0 (abertura com barra enchendo, fantasma do mes passado, selos do mes, sequencia de semanas, falta pouco) · antes v8.9 (barra em etapas com selos, meta com valor, linha de apoio: R$/dia ou projecao) · "Sua evolucao" + novas recompensas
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
    const bar = { b: 0, pb: 0, sc: 1, gb: 0, gpb: 0, run: false, ready: false, st: null, app: null, waiters: [],
        // v9.0: intro = 'pending' (esperando o card aparecer) | 'running' (enchendo) | 'done'
        intro: 'done', tv: 0, tpv: 0, sel: null, pulse: null, selWait: new Set(), selTip: null, selMsg: null, selPend: false, side: null, nearDone: {} };
    function wantSc() {
        const st = bar.st; if (!st) return 1;
        const bv = bar.intro !== 'done' ? bar.tv : bar.b; // v9.0
        if (!(st.prevTotal > 0)) return Math.max(bv * 1.15, 1);
        if (st.prevSame > 0 && bv < st.prevSame) return st.prevSame; // etapa 1: alcancar o ritmo
        if (bv < st.prevTotal) return st.prevTotal;
        if (hasRec(st) && bv < st.rec) return st.rec * 1.04;
        return Math.max(bv * 1.03, (hasRec(st) ? st.rec : st.prevTotal) * 1.04);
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
        const near1 = gap => st.avg > 0 && gap > 0 && gap <= st.avg; // v9.0: um servico medio resolve
        if (stage === 3) return {
            stage, near: near1(st.rec - b), h: `Você já superou ${prev} em <b>${M(app, b - st.prevTotal)}</b>`,
            s: near1(st.rec - b) ? `Falta só <b>1 serviço</b> (${M(app, st.rec - b)}) pra bater seu recorde de ${st.recName} 🔥` : proj && proj >= st.rec ? `Nesse ritmo você fecha com <b>${M(app, proj)}</b> e bate seu recorde de ${st.recName} 🔥` : need(st.rec - b, `bater seu recorde de ${st.recName}`),
            pct: Math.floor(b / st.rec * 100) + '% do recorde', goal: '🏆 ' + M(app, st.rec)
        };
        if (stage === 2) {
            const d = b - st.prevSame;
            return {
                stage, near: near1(st.prevTotal - b), h: d >= .5 ? `Você está <b>${M(app, d)} à frente</b> do ritmo de ${prev}` : `Você alcançou o ritmo de ${prev}`,
                s: near1(st.prevTotal - b) ? `Falta só <b>1 serviço</b> (${M(app, st.prevTotal - b)}) pra passar ${prev} 🔥` : proj && proj >= st.prevTotal ? `Nesse ritmo você fecha com <b>${M(app, proj)}</b> e supera ${prev} 🔥` : need(st.prevTotal - b, `passar ${prev}`),
                pct: Math.floor(b / st.prevTotal * 100) + '% de ' + prev, goal: '🏁 ' + M(app, st.prevTotal)
            };
        }
        const gap = st.prevSame - b;
        let tip = '', nn = 0;
        if (st.avg > 0) {
            const n = Math.max(1, Math.ceil(gap / st.avg)); nn = n;
            if (n <= 6) tip = n === 1 ? ' Falta só <b>1 serviço</b> e você empata 🔥' : ` Uns ${n} serviços e você empata.`;
        }
        return {
            stage, behind: true, near: nn === 1, h: `Você está a <b>${M(app, gap)}</b> do ritmo de ${prev}`,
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
        show('evoMkDay', false && pace && !pp); // v9.0: o fantasma substitui a marca do ritmo setL('evoMkDay', pct(st.prevSame)); label('evoMkDay', 'ritmo', true);
        show('evoMkPrev', pp); setL('evoMkPrev', pct(st.prevTotal)); label('evoMkPrev', '✓ ' + st.prevName, true);
        show('evoMkRec', pp && hr); setL('evoMkRec', pct(st.rec)); label('evoMkRec', pr ? '✓ recorde' : 'recorde', pr);
        const hd = $('rwHudD'), hp = $('rwHudP'), hr2 = $('rwHudR');
        if (hd) { hd.style.display = pace && !pp ? '' : 'none'; hd.style.left = pct(st.prevSame); }
        if (hp) { hp.style.display = pp ? '' : 'none'; hp.style.left = pct(st.prevTotal); }
        if (hr2) { hr2.style.display = pp && hr ? '' : 'none'; hr2.style.left = pct(st.rec); hr2.classList.toggle('ok', pr); }
        const T = texts(app, st, bar.intro !== 'done' ? bar.tv : b);
        card.classList.toggle('near', !!T.near && bar.intro === 'done');
        // v9.0: voce (bolinha na ponta) x fantasma do mes passado
        const me = $('evoMe'); if (me) { me.hidden = !(b > .5); me.style.left = pct(b); }
        const gh = $('evoGhost');
        if (gh) {
            const on = !first && st.prevSame > 0 && st.B < st.prevTotal;
            gh.hidden = !on; gh.style.left = pct(st.prevSame); gh.classList.toggle('edge', st.prevSame / sc > .78);
            const ahead = b >= st.prevSame - .01; gh.classList.toggle('passed', ahead);
            const gs = gh.querySelector('span'), gl = 'você em ' + st.prevName.slice(0, 3); if (gs && gs.textContent !== gl) gs.textContent = gl;
            if (on && bar.side === false && ahead && bar.app && vis(card)) { const c = mid(gh); burst(c.x, c.y, 16, ['#7be5cb', '#ffffff', '#f2c14e'], { sp: 3.4, g: .05, shape: ['star', 'dot'], z: 6, life: 30 }); buzz(10); }
            bar.side = on ? ahead : null;
        }
        const h = $('evoHeadline'); if (h) { h.innerHTML = T.h; h.classList.toggle('behind', !!T.behind); }
        const s = $('evoSub'); if (s) s.innerHTML = T.s;
        const p = $('evoPct'); if (p) p.textContent = T.pct;
        const hs = $('rwHudSub'); if (hs) hs.textContent = T.h.replace(/<\/?b>/g, '');
        const lb = $('evoLgB'); if (lb) lb.textContent = M(app, b);
        const lp = $('evoLgP'); if (lp) lp.textContent = M(app, bar.pb);
        const pw = $('evoPaid'); if (pw) pw.hidden = !((bar.intro !== 'done' ? bar.tpv : bar.pb) >= .5); // v9.0: nao 'pula' na abertura
        const g = $('evoGoal'); if (g) { g.hidden = !T.goal; if (T.goal && g.textContent !== T.goal) g.textContent = T.goal; }
        renderPulse(); renderSelos();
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
            // v9.0: a abertura conta como pronta quando a barra ja esta visualmente cheia (o finzinho continua suave)
            if (bar.intro === 'running' && Math.abs(bar.gb - bar.b) <= Math.max(.3, Math.abs(bar.gb) * .008) && Math.abs(bar.gpb - bar.pb) <= Math.max(.3, Math.abs(bar.gpb) * .008)) {
                bar.intro = 'done'; setTimeout(() => { renderBar(); checkSelos(); pulseNear(); }, 0);
            }
            if (bar.b !== bar.gb || bar.pb !== bar.gpb || bar.sc !== ws) raf(tick);
            else { bar.run = false; if (bar.intro === 'running') { bar.intro = 'done'; renderBar(); checkSelos(); pulseNear(); } }
        } catch (e) { bar.run = false; bar.waiters.forEach(w => w.r()); bar.waiters = []; }
    }
    function barTo(b, pb) { bar.gb = b; bar.gpb = pb; bar.tv = b; bar.tpv = pb; if (bar.intro === 'pending') bar.intro = 'running'; if (!bar.run) { bar.run = true; raf(tick); } }
    const reach = v => new Promise(r => { if (bar.b >= v - .01) r(); else { bar.waiters.push({ v, r }); setTimeout(r, 6000); } });

    P.renderEvolution = function () {
        try {
            if (!$('evoCard')) return;
            if (this._rwHold) return; // durante uma comemoracao quem move a barra e a animacao
            const st = this.getEvolutionStats();
            bar.st = st; bar.app = this;
            bar.sel = selosOf(this, st); bar.pulse = pulseOf(this, st);
            if (!bar.ready || bar.user !== this.currentUserId) {
                // v9.0: ao abrir o app a barra comeca vazia e enche quando o card aparece na tela
                bar.ready = true; bar.user = this.currentUserId;
                bar.b = bar.gb = 0; bar.pb = bar.gpb = 0; bar.tv = st.B; bar.tpv = st.PB;
                bar.intro = 'pending'; bar.side = null; bar.selWait = new Set();
                bar.sc = wantSc(); renderBar(); watchCard(); tryIntro(); return;
            }
            if (bar.intro === 'pending') { bar.tv = st.B; bar.tpv = st.PB; bar.sc = wantSc(); renderBar(); tryIntro(); return; }
            barTo(st.B, st.PB);
            renderBar();
            if (bar.intro === 'done') { checkSelos(); pulseNear(); }
        } catch (e) { /* silencioso */ }
    };


    // ================================================================
    // v9.0 · abertura, selos do mes, sequencia de semanas, falta pouco
    // ================================================================
    const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    function weekKey(ds) { // segunda-feira da semana (data local, sem fuso)
        const a = String(ds).slice(0, 10).split('-').map(Number);
        const d = new Date(a[0], a[1] - 1, a[2]); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d);
    }
    function weekBack(k) { const a = k.split('-').map(Number); const d = new Date(a[0], a[1] - 1, a[2] - 7); return ymd(d); }
    const plural = (n, s, p) => n === 1 ? s : p;
    function entriesOf(app) { return (Array.isArray(app.entries) ? app.entries : []).filter(e => e && typeof e.data === 'string' && e.data.length >= 10); }

    // v9.0b: no lugar da sequencia de semanas (quase todo mundo trabalha toda semana):
    // posicao do mes no ranking do proprio usuario + "dica do dia" que muda a cada dia
    // (numero redondo, quanto falta pra subir no ranking e curiosidades dos proprios dados).
    const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const mil = v => 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    function pulseOf(app, st) {
        const all = entriesOf(app), now = nowManaus(), curW = weekKey(isoDate(now)), year = String(now.getFullYear());
        const months = {}, wd = [0, 0, 0, 0, 0, 0, 0], curDays = new Set(), prevDays = new Set();
        let week = 0, yearN = 0, total = 0, curN = 0, prevN = 0, best = 0, bestDay = '';
        for (const e of all) {
            const b = (Number(e.bruto) || 0) / 100, mk = e.data.slice(0, 7);
            months[mk] = (months[mk] || 0) + b; total += b;
            if (weekKey(e.data) === curW) week += b;
            if (e.data.slice(0, 4) === year) yearN++;
            const a = e.data.split('-').map(Number); wd[new Date(a[0], a[1] - 1, a[2]).getDay()]++;
            if (mk === st.cur) { curN++; curDays.add(e.data); if (b > best) { best = b; bestDay = e.data.slice(8, 10); } }
            else if (mk === st.prev) { prevN++; if (parseInt(e.data.slice(8, 10), 10) <= st.sameDay) prevDays.add(e.data); }
        }
        // ranking do mes atual entre os meses do proprio usuario
        const others = Object.keys(months).filter(k => k !== st.cur && months[k] > 0).map(k => months[k]);
        const B = st.B;
        let rank = 0, N = 0, gapUp = 0;
        if (B > 0) {
            rank = 1 + others.filter(v => v > B).length; N = others.length + 1;
            const above = others.filter(v => v > B).sort((x, y) => x - y);
            if (above.length) gapUp = above[0] - B + .01;
        }
        // dicas (money: so aparecem com os valores visiveis)
        const cn = st.curName, D = [];
        if (B > 0) { const step = B < 10000 ? 1000 : 5000, alvo = (Math.floor(B / step) + 1) * step; D.push({ m: 1, t: `🎯 Faltam <b>${M(app, alvo - B)}</b> pra bater <b>${mil(alvo)}</b> em ${cn}` }); }
        if (rank > 1 && gapUp > 0) D.push({ m: 1, t: `🚀 Faltam <b>${M(app, gapUp)}</b> pra ${cn} virar seu <b>${rank - 1 === 1 ? 'melhor mês' : (rank - 1) + 'º melhor mês'}</b>` });
        if (yearN >= 5) D.push({ t: `📊 Em ${year} você já lançou <b>${yearN} serviços</b>` });
        if (curN >= 3 && prevN >= 3 && st.prevTotal > 0) {
            const pct = Math.round(((B / curN) / (st.prevTotal / prevN) - 1) * 100);
            if (pct >= 3) D.push({ t: `📈 Sua média por serviço subiu <b>${pct}%</b> em relação a ${st.prevName}` });
            else D.push({ m: 1, t: `⚖️ Sua média por serviço em ${cn}: <b>${M(app, B / curN)}</b>` });
        }
        if (best > 0 && curN >= 2) D.push({ m: 1, t: `⭐ Seu maior serviço de ${cn}: <b>${M(app, best)}</b> no dia ${bestDay}` });
        if (curDays.size >= 2) D.push({ t: `🗓️ <b>${curDays.size} dias</b> trabalhados em ${cn}` + (prevDays.size ? ` (${st.prevName}: ${prevDays.size} no mesmo período)` : '') });
        if (all.length >= 12) { const mx = Math.max.apply(null, wd), i = wd.indexOf(mx); if (mx / all.length >= .2) D.push({ t: `📅 <b>${DIAS[i]}</b> é o dia da semana em que você mais trabalha` }); }
        if (Object.keys(months).length >= 2 && total > 0) D.push({ m: 1, t: `💰 Desde que começou no Evolution: <b>${M(app, total)}</b> lançados` });
        const daily = app.financialValuesVisible !== false ? D : D.filter(d => !d.m);
        const a = now; const dayN = Math.floor(Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) / 864e5);
        return { week, rank, N, daily, dayN, cur: st.cur };
    }
    function renderPulse() {
        const el = $('evoPulse'), P0 = bar.pulse, app = bar.app; if (!el || !P0 || !app) return;
        const L = P0.daily.length, idx = L ? (P0.dayN + (bar.dailyOff || 0)) % L : -1;
        const key = P0.rank + '|' + P0.N + '|' + Math.round(P0.week) + '|' + idx + '|' + (L ? P0.daily[idx].t : '') + '|' + (bar.dailyMsg || '') + '|' + (app.financialValuesVisible !== false);
        if (el.dataset.k === key) return; el.dataset.k = key;
        if (!el.dataset.bound) {
            el.dataset.bound = '1';
            el.addEventListener('click', ev => {
                if (!(ev.target.closest && ev.target.closest('.evo-daily'))) return;
                bar.dailyOff = (bar.dailyOff || 0) + 1; bar.dailyMsg = null; renderPulse();
                const d = el.querySelector('.evo-daily'); if (d) tw(220, k => { d.style.opacity = String(.35 + .65 * k); d.style.transform = `translateX(${8 * (1 - k)}px)`; }).then(() => { d.style.transform = ''; });
            });
        }
        let left = '';
        // so mostra no podio (1o ao 3o) e nunca como 'ultimo' — no comeco do mes ele aparece quando o mes entra no top 3
        if (P0.rank >= 1 && (P0.rank === 1 || (P0.rank <= 3 && P0.rank < P0.N))) {
            const r = P0.rank, med = r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : '📈';
            const txt = r === 1 ? (P0.N === 1 ? 'Seu <b>1º mês</b> no Evolution' : '<b>Melhor mês</b> da sua história') : `<b>${r}º</b> melhor mês de ${P0.N}`;
            left = `<span class="evo-rank${r <= 3 ? ' top' : ''}">${med} ${txt}</span>`;
        }
        const right = P0.week >= .5 ? `<span class="evo-week"><b>+${M(app, P0.week)}</b> nesta semana</span>` : (left ? '<span class="evo-week">Semana nova começando</span>' : '');
        const dTxt = bar.dailyMsg || (L ? P0.daily[idx].t : '');
        const daily = dTxt ? `<button type="button" class="evo-daily${bar.dailyMsg ? ' msg' : ''}" aria-label="Próxima dica"><span>${dTxt}</span>${L > 1 && !bar.dailyMsg ? '<i aria-hidden="true">›</i>' : ''}</button>` : '';
        el.innerHTML = (left || right ? `<div class="evo-pulse-row">${left}${right}</div>` : '') + daily;
        el.hidden = !(left || right || daily);
    }
    // subiu no ranking (ex.: depois de salvar um servico): brilho no selo do ranking + aviso
    function checkRank() {
        const P0 = bar.pulse, app = bar.app; if (!P0 || !app || !(P0.rank >= 1)) return;
        const k = `evo_rank_${app.currentUserId || 'x'}_${P0.cur}`;
        let r0 = null; try { const v = localStorage.getItem(k); r0 = v == null ? null : parseInt(v, 10); } catch (e) { }
        const save = () => { try { localStorage.setItem(k, String(P0.rank)); } catch (e) { } };
        if (r0 == null || !(P0.rank < r0)) { if (r0 !== P0.rank) save(); return; }
        if (!canSee($('evoCard'))) return; // mostra quando o card aparecer
        save(); ensureDom();
        bar.dailyMsg = P0.rank === 1 ? `🏆 <b>Subiu!</b> ${cap(bar.st.curName)} agora é o seu <b>melhor mês</b>` : `🚀 <b>Subiu!</b> ${cap(bar.st.curName)} agora é seu <b>${P0.rank}º melhor mês</b>`;
        renderPulse();
        const pill = document.querySelector('#evoPulse .evo-rank');
        if (pill) { const c = mid(pill); bump(pill, .12, 420); burst(c.x, c.y, 22, ['#f2c14e', '#fff3c4', '#7be5cb'], { sp: 4, g: .08, shape: ['star', 'dot'], z: 7, life: 36 }); buzz([15, 40, 25]); }
        clearTimeout(bar.dailyMsgT); bar.dailyMsgT = setTimeout(() => { bar.dailyMsg = null; renderPulse(); }, 5000);
    }

    const SICO = {
        ship: '<path d="M3 15h18l-2.5 4.5h-13z"/><path d="M6 15V9h12v6M12 9V4"/>',
        cal: '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>',
        star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
        run: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
        flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
        trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1.5 4.5 3.5 4.8M16 6h3c0 3-1.5 4.5-3.5 4.8M12 13v4M8.5 20h7l-1-3h-5z"/>',
        coin: '<circle cx="12" cy="12" r="8"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>'
    };
    function selosOf(app, st) {
        const L = entriesOf(app).filter(e => e.data.slice(0, 7) === st.cur);
        const curW = weekKey(isoDate(nowManaus())), wk = {};
        let thisW = 0, top = false, unpaid = 0;
        for (const e of L) {
            const k = weekKey(e.data); wk[k] = (wk[k] || 0) + 1; if (k === curW) thisW++;
            if (st.avg > 0 && (Number(e.bruto) || 0) / 100 >= st.avg * 1.25) top = true;
            if (!e.pago) unpaid++;
        }
        let maxW = 0; for (const k in wk) if (wk[k] > maxW) maxW = wk[k];
        const first = !(st.prevTotal > 0), stage = stageOf(st, st.B), hr = hasRec(st), cn = st.curName;
        const faltaS = n => `${plural(n, 'falta', 'faltam')} ${n} ${plural(n, 'serviço', 'serviços')}`;
        const list = [
            { id: 'navio', ic: 'ship', name: '1º serviço do mês', done: L.length >= 1, how: `registre seu primeiro serviço de ${cn}`, desc: `primeiro serviço de ${cn} registrado` },
            { id: 'semana', ic: 'cal', name: 'Semana forte', done: maxW >= 3, how: `${faltaS(Math.max(1, 3 - thisW))} nesta semana`, desc: '3 serviços na mesma semana', near: thisW === 2 },
            { id: 'top', ic: 'star', name: 'Serviço acima da média', done: top, how: st.avg > 0 ? `um serviço de ${M(app, st.avg * 1.25)} ou mais` : 'um serviço bem acima da sua média', desc: 'um serviço 25% acima da sua média' }
        ];
        if (!first) {
            if (st.prevSame > 0) list.push({ id: 'ritmo', ic: 'run', name: 'No ritmo', done: stage >= 2, how: `${plural(1, 'falta', '')} ${M(app, st.prevSame - st.B)} pro ritmo de ${st.prevName}`, desc: `alcançou o ritmo de ${st.prevName}`, near: st.avg > 0 && st.prevSame - st.B <= st.avg });
            if (hr) list.push({ id: 'mes', ic: 'flag', name: `Superou ${st.prevName}`, done: stage >= 3, how: `faltam ${M(app, st.prevTotal - st.B)} pra passar ${st.prevName}`, desc: `passou o mês inteiro de ${st.prevName}`, near: st.avg > 0 && st.prevTotal - st.B <= st.avg });
            const alvo = hr ? st.rec : st.prevTotal;
            list.push({ id: 'rec', ic: 'trophy', name: 'Recorde', done: stage >= 4, how: `faltam ${M(app, alvo - st.B)} pro seu recorde`, desc: `${cap(cn)} é o seu melhor mês`, near: st.avg > 0 && alvo - st.B <= st.avg });
        }
        list.push({ id: 'pago', ic: 'coin', name: 'Mês em dia', done: L.length >= 3 && unpaid === 0, how: L.length < 3 ? 'pelo menos 3 serviços no mês, todos marcados como pagos' : `marque ${unpaid} ${plural(unpaid, 'serviço', 'serviços')} como ${plural(unpaid, 'pago', 'pagos')}`, desc: 'todos os serviços do mês marcados como pagos', near: L.length >= 3 && unpaid === 1 });
        return { cur: st.cur, month: cn, list };
    }
    const lit = s => s.done && bar.intro !== 'pending' && !bar.selWait.has(s.id);
    function renderSelos() {
        const box = $('evoSelos'), S = bar.sel, app = bar.app; if (!box || !S || !app) return;
        const pending = S.list.filter(s => !s.done), nx = pending.find(s => s.near) || pending[0];
        const tapped = bar.selTip && S.list.find(s => s.id === bar.selTip);
        const key = S.list.map(s => s.id + (lit(s) ? 1 : 0) + (s.near ? 'n' : '')).join(',') + '|' + (tapped ? tapped.id : '') + '|' + (bar.selMsg || '') + '|' + S.month + '|' + (app.financialValuesVisible !== false) + '|' + (nx ? nx.how : '');
        if (box.dataset.k === key) return; box.dataset.k = key;
        if (!box.dataset.bound) {
            box.dataset.bound = '1';
            box.addEventListener('click', ev => {
                const b = ev.target.closest && ev.target.closest('.evo-selo'); if (!b) return;
                bar.selTip = bar.selTip === b.dataset.s ? null : b.dataset.s; bar.selMsg = null; renderSelos();
                clearTimeout(bar.selTipT); bar.selTipT = setTimeout(() => { bar.selTip = null; renderSelos(); }, 6000);
            });
        }
        const n = S.list.filter(lit).length;
        let tip;
        if (bar.selMsg) tip = bar.selMsg;
        else if (tapped) tip = tapped.done ? `✓ <b>${tapped.name}</b> · ${tapped.desc}` : `<b>${tapped.name}</b> · ${tapped.how}`;
        else if (!nx) tip = `🏆 <b>Coleção de ${S.month} completa!</b> Você fez tudo esse mês.`;
        else tip = `<b>Próximo selo:</b> ${nx.name} · ${nx.how}`;
        box.innerHTML = `<div class="evo-selos-head"><span>Selos de ${S.month}</span><b>${n}/${S.list.length}</b></div>` +
            '<div class="evo-selos-row">' + S.list.map(s => `<button type="button" class="evo-selo${lit(s) ? ' done' : ''}${!s.done && nx && s.id === nx.id ? ' next' : ''}${tapped && tapped.id === s.id ? ' sel' : ''}" data-s="${s.id}" aria-label="${esc(s.name)}${s.done ? ' (conquistado)' : ''}"><svg viewBox="0 0 24 24">${SICO[s.ic]}</svg></button>`).join('') + '</div>' +
            `<p class="evo-selos-tip">${tip}</p>`;
    }
    function lightSelo(id, big) {
        bar.selWait.delete(id); renderSelos();
        const el = document.querySelector(`#evoSelos .evo-selo[data-s="${id}"]`); if (!el) return;
        const c = mid(el);
        tw(big ? 420 : 260, k => { el.style.transform = `scale(${.35 + .65 * k})`; }, back).then(() => { el.style.transform = ''; });
        if (big) {
            const s = bar.sel && bar.sel.list.find(x => x.id === id);
            burst(c.x, c.y, 26, ['#f2c14e', '#fff3c4', '#e7b04a', '#7be5cb'], { sp: 4.6, g: .09, shape: ['star', 'dot'], z: 7, life: 40 });
            ring(c.x, c.y, '#f2c14e', 10, 52, .6, 3); buzz([15, 40, 25]);
            if (s) { bar.selMsg = `🎉 <b>Selo novo: ${s.name}!</b> ${cap(s.desc)}.`; renderSelos(); clearTimeout(bar.selMsgT); bar.selMsgT = setTimeout(() => { bar.selMsg = null; renderSelos(); }, 4500); }
        } else burst(c.x, c.y, 6, ['#f2c14e', '#fff3c4'], { sp: 2.2, g: .05, shape: ['star'], z: 5, life: 20 });
    }
    function selKey() { return `evo_selos_${(bar.app && bar.app.currentUserId) || 'x'}_${bar.sel ? bar.sel.cur : ''}`; }
    function selLoad() { try { const v = localStorage.getItem(selKey()); return v == null ? null : new Set(JSON.parse(v)); } catch (e) { return null; } }
    function selSave(ids) { try { localStorage.setItem(selKey(), JSON.stringify(Array.from(ids))); } catch (e) { } }
    function inView(el) { if (!el) return false; const r = el.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight * .85 && r.bottom > innerHeight * .12; }
    // v9.0: visivel E sem nada por cima (ex.: o aviso de pendentes que abre junto com o app)
    function canSee(el) {
        if (!inView(el)) return false;
        const r = el.getBoundingClientRect();
        const x = Math.min(innerWidth - 2, Math.max(2, r.left + r.width / 2));
        const y = Math.min(innerHeight - 2, Math.max(2, (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2));
        const top = document.elementFromPoint(x, y);
        return !top || el.contains(top);
    }
    let seeT = null;
    function retrySee() { clearTimeout(seeT); seeT = setTimeout(() => { tryIntro(); if (bar.selPend) checkSelos(); pulseNear(); }, 700); }

    // selos que ficaram prontos depois da abertura (ex.: depois de salvar ou marcar pago)
    function checkSelos() {
        if (!bar.sel || bar.intro !== 'done') return;
        checkRank();
        const st0 = selLoad();
        if (st0 === null) { selSave(new Set(bar.sel.list.filter(s => s.done).map(s => s.id))); renderSelos(); return; } // 1a vez: so guarda
        const stored = st0;
        const fresh = bar.sel.list.filter(s => s.done && !stored.has(s.id) && !bar.selWait.has(s.id)).map(s => s.id);
        if (!fresh.length) return;
        if (!canSee($('evoCard'))) { bar.selPend = true; if (inView($('evoCard'))) retrySee(); return; }
        bar.selPend = false; ensureDom();
        fresh.forEach(id => { bar.selWait.add(id); stored.add(id); }); selSave(stored); renderSelos();
        fresh.forEach((id, i) => setTimeout(() => lightSelo(id, true), 250 + i * 650));
    }
    // "falta pouco": o card brilha dourado duas vezes (uma vez por etapa por sessao)
    function pulseNear() {
        const st = bar.st, app = bar.app, card = $('evoCard'); if (!st || !app || !card || bar.intro !== 'done') return;
        const T = texts(app, st, st.B); if (!T.near) return;
        const k = st.cur + ':' + T.stage; if (bar.nearDone[k]) return;
        if (!canSee(card)) { if (inView(card)) retrySee(); return; }
        bar.nearDone[k] = true; ensureDom();
        Promise.resolve(glow(card, 'rgba(242,193,78,.55)', 900)).then(() => glow(card, 'rgba(242,193,78,.45)', 900)).catch(() => { });
    }
    function startIntro() {
        if (bar.intro !== 'pending') return;
        ensureDom();
        const S = bar.sel, done = S ? S.list.filter(s => s.done).map(s => s.id) : [];
        const stored = selLoad();
        bar.selWait = new Set(done);
        bar.intro = 'running'; renderBar();
        selSave(new Set([].concat(stored ? Array.from(stored) : [], done)));
        barTo(bar.tv, bar.tpv);
        setTimeout(() => sweep($('evoTrack'), 700), 900);
        done.forEach((id, i) => setTimeout(() => lightSelo(id, !!stored && !stored.has(id)), 420 + i * 170));
    }
    function tryIntro() {
        if (bar.intro !== 'pending' || !bar.app) return;
        if (!entriesOf(bar.app).length) return; // ainda sem dados: espera chegarem
        const card = $('evoCard');
        if (('IntersectionObserver' in window) && !inView(card)) return;
        if (!canSee(card)) { retrySee(); return; } // tem algo por cima: tenta de novo daqui a pouco
        startIntro();
    }
    let cardIO = null;
    function watchCard() {
        const card = $('evoCard'); if (!card || !('IntersectionObserver' in window)) return;
        if (cardIO) { if (cardIO._el === card) return; cardIO.disconnect(); }
        cardIO = new IntersectionObserver(es => {
            if (!es.some(e => e.isIntersecting)) return;
            tryIntro();
            if (bar.selPend) checkSelos();
            pulseNear();
        }, { threshold: [.35] });
        cardIO._el = card; cardIO.observe(card);
    }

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
