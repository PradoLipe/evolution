// js/motion.js — EVOLUTION v8.6 · animacoes que antes eram so @keyframes
// ------------------------------------------------------------------
// No Modo de Pouca Energia do iPhone o Safari congela as animacoes CSS, e no
// Android com "remover animacoes" o visual.css zera as duracoes. Duas delas
// ficavam paradas justamente no quadro invisivel:
//   1. a borda girando do cartao de pendencias que abre ao entrar no app
//   2. o pulso (vermelho = pendente / verde = pago) e o reflexo do Historico
// Aqui as duas passam a ser movidas por requestAnimationFrame (mesma solucao
// do navio do rodape e das moedas). O CSS original continua no arquivo: se
// este script falhar, tudo volta a ser exatamente como era.
// Qualquer erro e engolido: animacao nunca pode quebrar o app.
(function () {
    'use strict';
    if (typeof window.requestAnimationFrame !== 'function') return;
    const raf = window.requestAnimationFrame.bind(window);

    // ---------- 1. Borda do resumo de pendencias ----------
    const SPIN_MS = 3000; // igual ao borderSpin 3s do estilos.css
    let spinning = false;
    function spinBorder() {
        if (spinning) return;
        spinning = true;
        const step = ts => {
            try {
                const ov = document.getElementById('pendingSummaryOverlay');
                const b = ov && ov.querySelector('.pending-overlay-border');
                if (!ov || !b || ov.classList.contains('hidden')) { spinning = false; return; }
                b.style.animation = 'none';
                b.style.setProperty('--border-angle', ((ts / SPIN_MS) * 360 % 360).toFixed(2) + 'deg');
            } catch (e) { spinning = false; return; }
            raf(step);
        };
        raf(step);
    }
    function watchOverlay(tries) {
        try {
            const ov = document.getElementById('pendingSummaryOverlay');
            if (!ov) { if ((tries || 0) < 40) setTimeout(() => watchOverlay((tries || 0) + 1), 250); return; }
            if (!ov.classList.contains('hidden')) spinBorder();
            new MutationObserver(() => { if (!ov.classList.contains('hidden')) spinBorder(); })
                .observe(ov, { attributes: true, attributeFilter: ['class'] });
        } catch (e) { /* silencioso */ }
    }

    // ---------- 2. Historico: pulso + reflexo ----------
    // Os valores sao gravados como variaveis no #histList (herdadas por todos
    // os itens); o visual.css usa essas variaveis enquanto a classe
    // .evo-hist-raf estiver no #histList.
    const PULSE_S = 2.4, SWEEP_S = 3;
    const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // ease-in-out
    const seg = (a, b, u) => Math.max(0, Math.min(1, (u - a) / (b - a)));
    let lastPaint = 0;
    function histStep(ts) {
        try {
            const list = document.getElementById('histList');
            if (list && ts - lastPaint >= 32) { // ~30 fps: suave e leve
                lastPaint = ts;
                const r = list.getBoundingClientRect();
                const onScreen = r.height > 0 && r.bottom > 0 && r.top < (window.innerHeight || 800);
                if (onScreen && list.querySelector('.history-item.paid, .history-item.pending')) {
                    if (!list.classList.contains('evo-hist-raf')) list.classList.add('evo-hist-raf');
                    const t = ts / 1000;
                    // pulso 2.4s: 0 -> 1 -> 0
                    const k = (1 - Math.cos((t % PULSE_S) / PULSE_S * Math.PI * 2)) / 2;
                    list.style.setProperty('--evo-hp-paid', '0 0 0 ' + (2 * k).toFixed(2) + 'px rgba(88,201,154,' + (0.07 * k).toFixed(3) + '), 0 8px 24px rgba(29,125,92,' + (0.11 * k).toFixed(3) + ')');
                    list.style.setProperty('--evo-hp-pend', '0 0 0 ' + (2 * k).toFixed(2) + 'px rgba(241,127,135,' + (0.08 * k).toFixed(3) + '), 0 8px 24px rgba(175,53,66,' + (0.13 * k).toFixed(3) + ')');
                    // reflexo 3s: parado ate 42%, cruza ate 72%, some
                    const u = (t % SWEEP_S) / SWEEP_S;
                    const left = -55 + 170 * ease(seg(0.42, 0.72, u));
                    const op = u < 0.42 || u > 0.72 ? 0 : (u < 0.5 ? seg(0.42, 0.5, u) : 1 - seg(0.5, 0.72, u));
                    list.style.setProperty('--evo-hs-left', left.toFixed(2) + '%');
                    list.style.setProperty('--evo-hs-op', op.toFixed(3));
                }
            }
        } catch (e) { return; }
        raf(histStep);
    }

    function boot() {
        watchOverlay(0);
        raf(histStep);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
