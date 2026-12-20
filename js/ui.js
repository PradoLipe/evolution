        EvolutionApp.prototype.loadFromLocalStorage = function() {
            const key = `evo_data_${this.currentUserId}`;
            const saved = safeStorage.getItem(key);
            if (saved) {
                try {
                    this.entries = JSON.parse(saved).map(e => ({
                        ...e,
                        bruto: Number(e.bruto) || 0,
                        liquido: Number(e.liquido) || 0
                    }));
                } catch (e) {
                    this.entries = [];
                }
            }
            // Carregar navios aprendidos
            try {
                const learnedRaw = safeStorage.getItem(`evo_learned_navios_${this.currentUserId}`);
                this.learnedNavios = new Set(learnedRaw ? JSON.parse(learnedRaw) : []);
            } catch (e) {
                this.learnedNavios = new Set();
            }
        };

        EvolutionApp.prototype.migrateOldEntries = function() {
            let needsMigration = false;
            this.entries = this.entries.map(entry => {
                if (entry.pago && !entry.paymentDate) {
                    needsMigration = true;
                    entry.paymentDate = entry.data ? new Date(entry.data).toISOString() : new Date().toISOString();
                }
                entry.bruto = Number(entry.bruto) || 0;
                entry.liquido = Number(entry.liquido) || 0;
                return entry;
            });
            if (needsMigration) {
                safeStorage.setItem(`evo_data_${this.currentUserId}`, JSON.stringify(this.entries));
            }
        };

        // FIX 12: fonte unica da restricao VIP de 15 dias.
        // Antes a regra estava copiada em updateDashboard/renderHistory/changePage, mas
        // FALTAVA em renderPendingSummary e renderChart — o resumo de pendencias mostrava
        // valores que nao apareciam no dashboard nem no historico.
        // Sempre devolve um array NOVO (chamadores fazem .sort(), que mutaria this.entries).
        EvolutionApp.prototype.getVisibleEntries = function() {
            const all = (Array.isArray(this.entries) ? this.entries : []).filter(Boolean);
            if (this.isAdmin || this.isVip) return all;
            const cutoff = getManausDate();
            cutoff.setDate(cutoff.getDate() - 15);
            const cutoffStr = formatDateManaus(cutoff);
            return all.filter(e => e.data && e.data >= cutoffStr);
        };

        // ============================================
        // INTERFACE PRINCIPAL
        // ============================================
        EvolutionApp.prototype.showMainApp = function() {
            document.getElementById('loginScreen').classList.add('hidden');
            document.getElementById('mainApp').classList.remove('hidden');

            // Atualizar nome
            const userNameEl = document.getElementById('userName');
            if (userNameEl) {
                // Safe: recria o conteudo sem depender de childNodes existentes
                const vipBadgeEl = userNameEl.querySelector('#vipBadge');
                const badgeHtml = vipBadgeEl ? vipBadgeEl.outerHTML : '<span id="vipBadge" class="vip-badge hidden">VIP</span>';
                userNameEl.innerHTML = this.escHtml(this.currentUser) + ' ' + badgeHtml;
            }

            // Avatar
            const user = this.users[this.currentUserId] || {};
            const localAvatar = safeStorage.getItem(`evo_avatar_local_${this.currentUserId}`);
            const finalAvatar = localAvatar || user.avatar || user.avatarData;

            const avatarImg = document.getElementById('userAvatarImg');
            const avatarInitials = document.getElementById('userAvatarInitials');

            if (avatarInitials) avatarInitials.textContent = this.currentUser.substring(0, 2);

            if (finalAvatar) {
                if (avatarImg) { avatarImg.src = finalAvatar; avatarImg.classList.remove('hidden'); }
                if (avatarInitials) avatarInitials.classList.add('hidden');
            } else {
                if (avatarImg) avatarImg.classList.add('hidden');
                if (avatarInitials) avatarInitials.classList.remove('hidden');
            }

            // Avatar no modal de perfil + botão remover
            const modalImg = document.getElementById('profileAvatarImg');
            const modalInitials = document.getElementById('profileAvatarInitials');
            const btnDel = document.getElementById('btnDeleteAvatar');

            if (modalInitials) modalInitials.textContent = this.currentUser.substring(0, 2);

            if (finalAvatar) {
                if (modalImg) {
                    modalImg.src = finalAvatar;
                    modalImg.classList.remove('hidden');
                }
                if (modalInitials) modalInitials.classList.add('hidden');
                if (btnDel) btnDel.classList.remove('hidden');
            } else {
                if (modalImg) modalImg.classList.add('hidden');
                if (modalInitials) modalInitials.classList.remove('hidden');
                if (btnDel) btnDel.classList.add('hidden');
            }

            // Badge VIP/Admin
            const vipBadge = document.getElementById('vipBadge');
            if (vipBadge) {
                if (this.isAdmin) {
                    vipBadge.textContent = 'ADM';
                    vipBadge.className = 'adm-badge';
                    vipBadge.classList.remove('hidden');
                } else if (this.isVip) {
                    vipBadge.textContent = 'VIP';
                    vipBadge.className = 'vip-badge';
                    vipBadge.classList.remove('hidden');
                } else {
                    vipBadge.classList.add('hidden');
                }
            }

            // Nome no modal de perfil + VIP info (tempo restante/origem)
            const profileNameEl = document.getElementById('profileName');
            if (profileNameEl) profileNameEl.textContent = this.currentUser;

            this.updateVipUI();

            // Botao admin
            const btnAdmin = document.getElementById('btnAdmin');
            if (btnAdmin) {
                btnAdmin.classList.toggle('hidden', !this.isAdmin);
                const adminSep = document.getElementById('adminSep');
                if (adminSep) adminSep.classList.toggle('hidden', !this.isAdmin);
            }

            // Atualizar dashboard
            this.updateDashboard();
            this.renderHistory();
            this.renderPaymentSummary();
            this.renderChart();
            this.loadMeta();

            // Restaurar estado do toggle de resumo de pendências
            const toggleSummary = document.getElementById('togglePendingSummary');
            if (toggleSummary) toggleSummary.checked = safeStorage.getItem('evo_pending_summary_disabled') !== 'true';

            // Resumo de pendências ao abrir (showOnLogin=true)
            this.renderPendingSummary(true);

            // Aviso de encerramento gratuito (expira automaticamente apos 31/03/2026)
            this.showAnnouncementIfNeeded();

            // A viagem do rodape: o navio cruza deixando "EVOLUTION".
            // Roda a cada login, e espera sozinha qualquer modal de abertura sair
            // da frente. O app abre no topo, normalmente. O atraso da ao layout
            // do mainApp tempo de assentar antes da medicao.
            setTimeout(() => { try { window.EvoFooterVoyage?.presentOnLogin(); } catch (e) {} }, 400);

            // v8.3: Natal em dezembro e mensagem da virada (js/holiday.js)
            try { if (typeof this.applyHoliday === 'function') this.applyHoliday(); } catch (e) {}
        };

        // ============================================
        // RESUMO DE PENDENCIAS
        // ============================================
        // showOnLogin=true apenas no login; false para atualizacoes silenciosas (ex: togglePago)
        // Retorna a chave do periodo atual do dia para o usuario logado.
        // Periodos: manha (05-11h), tarde (12-17h), noite (18-04h).
        EvolutionApp.prototype._getPendingSummaryPeriodKey = function() {
            if (!this.currentUserId) return null;
            const now = getManausDate();
            const dateStr = formatDateManaus(now);
            const hour = now.getHours();
            let period;
            if (hour >= 5 && hour < 12) period = 'manha';
            else if (hour >= 12 && hour < 18) period = 'tarde';
            else period = 'noite';
            return `evo_psum_seen_${this.currentUserId}_${dateStr}_${period}`;
        };

        // Marca o periodo atual como ja exibido (chamado ao fechar ou ver pendentes).
        EvolutionApp.prototype._markPendingSummaryPeriodSeen = function() {
            const key = this._getPendingSummaryPeriodKey();
            if (key) safeStorage.setItem(key, '1');
        };

        EvolutionApp.prototype.renderPendingSummary = function(showOnLogin) {
            const overlay = document.getElementById('pendingSummaryOverlay');
            if (!overlay) return;

            // Verificar se o usuario desabilitou o informativo
            if (safeStorage.getItem('evo_pending_summary_disabled') === 'true') return;

            // Se nao e chamada de login e o overlay ja esta fechado, apenas atualiza os dados sem reabrir
            const isVisible = !overlay.classList.contains('hidden');
            if (!showOnLogin && !isVisible) return;

            // Limite de uma exibicao por periodo do dia (manha/tarde/noite).
            // Se ja foi exibido neste periodo, nao reabre — mesmo no login.
            if (showOnLogin) {
                const periodKey = this._getPendingSummaryPeriodKey();
                if (periodKey && safeStorage.getItem(periodKey) === '1') return;
            }

            // FIX 12: usa o mesmo recorte do dashboard/historico (nao-VIP: 15 dias)
            const pending = this.getVisibleEntries().filter(e => !e.pago);
            const totalLiq = pending.reduce((s, e) => s + (Number(e.liquido) || 0), 0);

            // Saudação por horário (Manaus)
            const hora = getManausDate().getHours();
            let saudacao = 'Boa noite';
            if (hora >= 5 && hora < 12) saudacao = 'Bom dia';
            else if (hora >= 12 && hora < 18) saudacao = 'Boa tarde';

            const helloEl = document.getElementById('pendingSummaryHello');
            const nameEl = document.getElementById('pendingSummaryName');
            if (helloEl) helloEl.textContent = saudacao;
            if (nameEl) nameEl.textContent = this.currentUser || 'Usuário';

            const bodyEl = document.getElementById('pendingSummaryBody');
            const clearEl = document.getElementById('pendingSummaryClear');

            if (pending.length === 0) {
                // Tudo em dia
                if (bodyEl) bodyEl.classList.add('hidden');
                if (clearEl) clearEl.classList.remove('hidden');
                overlay.classList.remove('hidden');
                return;
            }

            // Tem pendências
            if (bodyEl) bodyEl.classList.remove('hidden');
            if (clearEl) clearEl.classList.add('hidden');

            // Contagem e valor
            const countEl = document.getElementById('pendingSummaryCount');
            const valueEl = document.getElementById('pendingSummaryValue');
            const labelEl = document.getElementById('pendingSummaryLabel');
            if (countEl) countEl.textContent = pending.length;
            if (valueEl) valueEl.textContent = this.formatMoney(totalLiq);
            if (labelEl) labelEl.textContent = pending.length === 1 ? 'serviço pendente' : 'serviços pendentes';

            // Datas: mais recente e mais antigo
            const sorted = pending.filter(e => e.data).sort((a, b) => String(a.data).localeCompare(String(b.data)));
            const recentEl = document.getElementById('pendingSummaryRecent');
            const oldestEl = document.getElementById('pendingSummaryOldest');

            if (sorted.length > 0) {
                const hoje = getManausDate();
                const formatAgo = (dateStr) => {
                    const [y, m, d] = dateStr.split('-').map(Number);
                    const target = new Date(y, m - 1, d);
                    const diffMs = hoje.getTime() - target.getTime();
                    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                    if (diffDays === 0) return 'Hoje';
                    if (diffDays === 1) return 'Ontem';
                    return `${diffDays} dias atrás`;
                };
                const oldest = sorted[0];
                const recent = sorted[sorted.length - 1];
                if (oldestEl) oldestEl.textContent = formatAgo(oldest.data);
                if (recentEl) recentEl.textContent = formatAgo(recent.data);
            } else {
                if (recentEl) recentEl.textContent = '-';
                if (oldestEl) oldestEl.textContent = '-';
            }

            overlay.classList.remove('hidden');
        };

        EvolutionApp.prototype.dismissPendingSummary = function() {
            const overlay = document.getElementById('pendingSummaryOverlay');
            if (!overlay) return;
            // Marca periodo como visto para nao reabrir ate o proximo periodo
            this._markPendingSummaryPeriodSeen();
            overlay.classList.add('dismissing');
            setTimeout(() => {
                overlay.classList.add('hidden');
                overlay.classList.remove('dismissing');
            }, 350);
        };

        EvolutionApp.prototype.togglePendingSummarySetting = function(enabled) {
            safeStorage.setItem('evo_pending_summary_disabled', enabled ? 'false' : 'true');
        };

        // v5.66: "Ver pendentes" so filtrava e rolava a tela; a section do Historico
        // continuava fechada, entao o usuario chegava no rodape sem ver nada.
        // Agora a section e aberta de fato antes da rolagem.
        EvolutionApp.prototype.goToPendentes = function() {
            this.dismissPendingSummary();
            setTimeout(() => {
                this.setFilter('pending');
                const sec = document.getElementById('secHist');
                if (!sec) return;
                // Mesma regra do toggleSection: so uma section aberta por vez.
                document.querySelectorAll('.section.expanded').forEach(s => {
                    if (s !== sec) s.classList.remove('expanded');
                });
                sec.classList.add('expanded');
                // Espera a altura da section assentar para a rolagem parar no lugar certo.
                setTimeout(() => sec.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
            }, 350);
        };

        // ============================================
        // DASHBOARD
        // ============================================
        EvolutionApp.prototype.formatFinancialMoney = function(value) {
            return this.financialValuesVisible ? this.formatMoney(value) : 'R$ ••••';
        };

        EvolutionApp.prototype.updateFinancialVisibilityControl = function() {
            const button = document.getElementById('financialVisibilityToggle');
            const icon = document.getElementById('financialVisibilityIcon');
            if (!button || !icon) return;

            const isVisible = this.financialValuesVisible !== false;
            button.setAttribute('aria-pressed', String(isVisible));
            button.setAttribute('data-state', isVisible ? 'visible' : 'hidden');
            button.title = isVisible ? 'Ocultar valores' : 'Mostrar valores';
            icon.className = `ui-icon ${isVisible ? 'icon-eye' : 'icon-eye-off'}`;
        };

        EvolutionApp.prototype.toggleFinancialValues = function() {
            this.financialValuesVisible = !this.financialValuesVisible;
            safeStorage.setItem('evo_financial_values_visible', this.financialValuesVisible ? '1' : '0');
            this.updateFinancialVisibilityControl();
            this.updateDashboard();
        };

        EvolutionApp.prototype.setDashboardMode = function(mode, save = true) {
            const monthInput = document.getElementById('dashboardMonthInput');

            // Depois de usar o "limpar" do seletor nativo, o input pode ficar
            // vazio. Ao voltar para Mensal, restaura o último mês usado (ou o
            // mês atual) antes de atualizar o painel, para que a opção não
            // seja imediatamente revertida para "Todos".
            if (mode === 'month' && monthInput && !monthInput.value) {
                monthInput.value = this.selectedMonth || getCurrentMonthStringManaus();
            }

            this.dashboardMode = mode;
            if (save) safeStorage.setItem('evo_dashboard_mode', mode);

            const pill = document.getElementById('dashboardSegmentedControl');
            const btnAll = document.getElementById('btnFilterAll');
            const btnMonth = document.getElementById('btnFilterMonth');
            const monthSelector = document.getElementById('monthSelectorInline');

            if (pill) pill.setAttribute('data-state', mode);
            btnAll?.setAttribute('aria-pressed', String(mode === 'all'));
            btnMonth?.setAttribute('aria-pressed', String(mode === 'month'));

            if (mode === 'all') {
                btnAll?.classList.add('active');
                btnMonth?.classList.remove('active');
                monthSelector?.classList.remove('visible');
            } else {
                btnAll?.classList.remove('active');
                btnMonth?.classList.add('active');
                monthSelector?.classList.add('visible');
            }

            this.updateDashboard();
        };

        EvolutionApp.prototype.updateDashboard = function() {
            const mode = this.dashboardMode;
            const monthInput = document.getElementById('dashboardMonthInput');
            const monthVal = monthInput ? monthInput.value : '';

            // Limpar o período volta a mostrar todos os registros. Ao tocar em
            // "Mensal" novamente, setDashboardMode restaura um mês válido.
            if (mode === 'month' && !monthVal) {
                this.setDashboardMode('all');
                return;
            }

            if (mode === 'month' && monthVal) {
                this.selectedMonth = monthVal;
                safeStorage.setItem('evo_dashboard_month', monthVal);
            }

            // Restricao VIP: nao-VIP ve apenas ultimos 15 dias
            const allEntries = this.getVisibleEntries();

            // v8.3: ciclo anual. A partir de 2027 cada ano e uma nova jornada — ao
            // escolher um ano no seletor de periodo, o "Todos" (e todos os cards)
            // passa a somar so os registros daquele ano, comecando do zero.
            // 2026 e anteriores continuam juntos no ciclo antigo, exatamente como
            // eram antes desta versao. Nenhum registro e apagado: o Historico
            // segue mostrando tudo.
            const cycleYear = this.getDashboardCycleYear(monthVal);

            let filtered = [];
            if (mode === 'all') {
                filtered = allEntries.filter(e => this.isEntryInDashboardCycle(e, cycleYear));
            } else if (mode === 'month' && monthVal) {
                filtered = allEntries.filter(e => {
                    if (!e.data) return false;
                    const parts = e.data.split('-');
                    return parts.length === 3 && `${parts[0]}-${parts[1]}` === monthVal;
                });
            }

            let tb = 0, tl = 0, p = 0, pg = 0, cp = 0, cpg = 0;
            filtered.forEach(e => {
                const b = Number(e.bruto) || 0;
                const l = Number(e.liquido) || 0;
                tb += b;
                tl += l;
                if (e.pago) {
                    pg += l;
                    cpg++;
                } else {
                    p += l;
                    cp++;
                }
            });

            // v9.0: no "Todos" de 2027 em diante, o card Pendente continua mostrando
            // TODOS os pendentes (como sempre foi), inclusive os de anos anteriores —
            // ex.: servicos de dezembro que so sao pagos em janeiro. Bruto, Liquido e
            // Recebido seguem so com o ano escolhido, e o PDF (por data) nao muda.
            let carried = 0;
            const carriedYears = new Set();
            if (mode === 'all' && cycleYear >= FIRST_ANNUAL_CYCLE_YEAR) {
                allEntries.forEach(e => {
                    if (e.pago) return;
                    const y = parseInt(String(e.data || '').slice(0, 4), 10);
                    if (!Number.isFinite(y) || y >= cycleYear) return;
                    p += Number(e.liquido) || 0;
                    cp++;
                    carried++;
                    carriedYears.add(y);
                });
            }

            this.updateFinancialVisibilityControl();
            document.getElementById('dashBruto').textContent = this.formatFinancialMoney(tb);
            document.getElementById('dashLiq').textContent = this.formatFinancialMoney(tl);
            document.getElementById('dashPend').textContent = this.formatFinancialMoney(p);
            document.getElementById('dashPago').textContent = this.formatFinancialMoney(pg);
            const carriedLabel = carriedYears.size === 1 ? `de ${[...carriedYears][0]}` : 'de anos anteriores';
            document.getElementById('countPend').textContent = `${cp} serviço${cp !== 1 ? 's' : ''}` + (carried ? ` · ${carried} ${carriedLabel}` : '');
            document.getElementById('countPago').textContent = `${cpg} serviço${cpg !== 1 ? 's' : ''}`;

            const brutoMeta = document.querySelector('#cardBruto .stat-meta');
            if (brutoMeta) {
                brutoMeta.textContent = (mode === 'all' && cycleYear >= FIRST_ANNUAL_CYCLE_YEAR)
                    ? `Acumulado ${cycleYear}`
                    : 'Acumulado';
            }

            this.updateMetaProgress();
        };

        // v8.3: primeiro ano que abre um ciclo proprio no painel.
        const FIRST_ANNUAL_CYCLE_YEAR = 2027;

        // Ano do ciclo = ano escolhido no seletor de periodo (ou o ultimo usado,
        // ou o ano atual em Manaus).
        EvolutionApp.prototype.getDashboardCycleYear = function(monthVal) {
            const source = monthVal || this.selectedMonth || getCurrentMonthStringManaus();
            const year = parseInt(String(source).slice(0, 4), 10);
            if (Number.isFinite(year) && year > 1900) return year;
            return parseInt(getCurrentMonthStringManaus().slice(0, 4), 10);
        };

        EvolutionApp.prototype.isEntryInDashboardCycle = function(entry, cycleYear) {
            const entryYear = parseInt(String(entry?.data || '').slice(0, 4), 10);
            if (cycleYear < FIRST_ANNUAL_CYCLE_YEAR) {
                // Ciclo antigo: tudo ate 2026 (registro sem data continua contando, como antes).
                return !Number.isFinite(entryYear) || entryYear < FIRST_ANNUAL_CYCLE_YEAR;
            }
            return entryYear === cycleYear;
        };

        // ============================================
        // HISTORICO
        // ============================================
        EvolutionApp.prototype.getPaymentDateKey = function(rawDate) {
            if (!rawDate) return '';
            const date = new Date(rawDate);
            if (isNaN(date.getTime())) return '';
            try {
                const parts = new Intl.DateTimeFormat('en-US', {
                    timeZone: 'America/Manaus', year: 'numeric', month: '2-digit', day: '2-digit'
                }).formatToParts(date).reduce((acc, part) => {
                    if (part.type !== 'literal') acc[part.type] = part.value;
                    return acc;
                }, {});
                return `${parts.year}-${parts.month}-${parts.day}`;
            } catch (e) {
                return getCurrentDateStringManaus();
            }
        };

        // O resumo e uma confirmacao temporaria: cada pagamento fica nele por 5 horas
        // a partir do instante em que foi marcado, independentemente da virada do dia.
        const PAYMENT_SUMMARY_WINDOW_MS = 5 * 60 * 60 * 1000;

        EvolutionApp.prototype.getRecentPaidEntries = function(now = Date.now()) {
            return (this.entries || [])
                .filter(entry => {
                    if (!entry?.pago || !entry.paymentDate) return false;
                    const paidAt = new Date(entry.paymentDate).getTime();
                    return Number.isFinite(paidAt) && paidAt <= now && (now - paidAt) < PAYMENT_SUMMARY_WINDOW_MS;
                })
                .sort((a, b) => new Date(b.paymentDate || 0) - new Date(a.paymentDate || 0));
        };

        EvolutionApp.prototype.schedulePaymentSummaryRefresh = function(entries) {
            if (this._paymentSummaryTimer) clearTimeout(this._paymentSummaryTimer);
            if (!entries?.length) return;
            const nextExpiry = Math.min(...entries.map(entry => new Date(entry.paymentDate).getTime() + PAYMENT_SUMMARY_WINDOW_MS));
            const delay = Math.max(250, nextExpiry - Date.now() + 50);
            this._paymentSummaryTimer = setTimeout(() => this.renderPaymentSummary(), delay);
        };

        EvolutionApp.prototype.formatPaymentSummaryTime = function(rawDate) {
            const date = new Date(rawDate);
            if (isNaN(date.getTime())) return '';
            try {
                return new Intl.DateTimeFormat('pt-BR', {
                    timeZone: 'America/Manaus', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'
                }).format(date);
            } catch (e) {
                return date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
            }
        };

        EvolutionApp.prototype.renderPaymentSummary = function() {
            const notice = document.getElementById('paymentSummaryNotice');
            if (!notice) return;
            const entries = this.getRecentPaidEntries();
            if (entries.length === 0) {
                notice.classList.add('hidden');
                if (this._paymentSummaryTimer) clearTimeout(this._paymentSummaryTimer);
                return;
            }

            const gross = entries.reduce((sum, entry) => sum + (Number(entry.bruto) || 0), 0);
            const net = entries.reduce((sum, entry) => sum + (Number(entry.liquido) || 0), 0);
            const count = document.getElementById('paymentSummaryCount');
            const grossEl = document.getElementById('paymentSummaryGross');
            const netEl = document.getElementById('paymentSummaryNet');
            if (count) count.textContent = `${entries.length} navio${entries.length !== 1 ? 's' : ''}`;
            if (grossEl) grossEl.textContent = this.formatMoney(gross);
            if (netEl) netEl.textContent = this.formatMoney(net);
            notice.classList.remove('hidden');
            this.schedulePaymentSummaryRefresh(entries);
        };

        EvolutionApp.prototype.openPaymentSummary = function() {
            const entries = this.getRecentPaidEntries();
            const list = document.getElementById('paymentSummaryList');
            const grossTotal = document.getElementById('paymentSummaryGrossTotal');
            const netTotal = document.getElementById('paymentSummaryNetTotal');

            const gross = entries.reduce((sum, entry) => sum + (Number(entry.bruto) || 0), 0);
            const net = entries.reduce((sum, entry) => sum + (Number(entry.liquido) || 0), 0);
            if (grossTotal) grossTotal.textContent = this.formatMoney(gross);
            if (netTotal) netTotal.textContent = this.formatMoney(net);
            if (list) {
                list.innerHTML = entries.length
                    ? entries.map(entry => `
                        <div class="payment-summary-row">
                            <div class="payment-summary-row-header">
                                <div class="payment-summary-row-main">
                                    <span class="payment-summary-row-name">🚢 ${this.escHtml(entry.navio || 'Sem nome')}</span>
                                    <span class="payment-summary-row-time">Pago em ${this.formatPaymentSummaryTime(entry.paymentDate)}</span>
                                </div>
                                <span class="payment-summary-row-status">✓ Pago</span>
                            </div>
                            <div class="payment-summary-row-values">
                                <div class="payment-summary-row-value gross"><span>Bruto</span><strong>${this.formatMoney(Number(entry.bruto) || 0)}</strong></div>
                                <div class="payment-summary-row-value net"><span>Líquido</span><strong>${this.formatMoney(Number(entry.liquido) || 0)}</strong></div>
                            </div>
                            <button type="button" class="payment-summary-undo" data-payment-undo-request="${this.escHtml(entry.id)}" aria-label="Desfazer pagamento de ${this.escHtml(entry.navio || 'navio sem nome')}">↩ Desfazer pagamento</button>
                            <div class="payment-summary-confirm hidden" data-payment-confirm-panel="${this.escHtml(entry.id)}" role="group" aria-label="Confirmar alteração do pagamento">
                                <span class="payment-summary-confirm-question">Desfazer este pagamento?</span>
                                <div class="payment-summary-confirm-actions">
                                    <button type="button" class="payment-summary-confirm-btn cancel" data-payment-undo-cancel>Cancelar</button>
                                    <button type="button" class="payment-summary-confirm-btn confirm" data-payment-undo-confirm="${this.escHtml(entry.id)}">Sim, desfazer</button>
                                </div>
                            </div>
                        </div>
                    `).join('')
                    : '<div class="empty-state" style="padding: 20px 0;">Nenhum pagamento recente.</div>';
                list.onclick = async (event) => {
                    const requestButton = event.target.closest?.('button[data-payment-undo-request]');
                    const cancelButton = event.target.closest?.('button[data-payment-undo-cancel]');
                    const confirmButton = event.target.closest?.('button[data-payment-undo-confirm]');

                    if (requestButton && list.contains(requestButton)) {
                        list.querySelectorAll('.payment-summary-confirm').forEach(panel => panel.classList.add('hidden'));
                        list.querySelectorAll('.payment-summary-row.confirming').forEach(row => row.classList.remove('confirming'));
                        const row = requestButton.closest('.payment-summary-row');
                        const panel = row?.querySelector('.payment-summary-confirm');
                        row?.classList.add('confirming');
                        panel?.classList.remove('hidden');
                        panel?.querySelector('[data-payment-undo-confirm]')?.focus();
                        return;
                    }

                    if (cancelButton && list.contains(cancelButton)) {
                        const row = cancelButton.closest('.payment-summary-row');
                        row?.querySelector('.payment-summary-confirm')?.classList.add('hidden');
                        row?.classList.remove('confirming');
                        row?.querySelector('[data-payment-undo-request]')?.focus();
                        return;
                    }

                    if (confirmButton && list.contains(confirmButton)) {
                        confirmButton.disabled = true;
                        await this.undoPaymentFromSummary(confirmButton.dataset.paymentUndoConfirm);
                    }
                };
            }
            this.openModal('paymentSummaryModal');
        };

        EvolutionApp.prototype.undoPaymentFromSummary = async function(id) {
            const entry = (this.entries || []).find(item => String(item.id) === String(id));
            if (!entry || !entry.pago) {
                this.showToast('Este pagamento já foi desfeito', 'info');
                this.openPaymentSummary();
                return;
            }

            await this.togglePago(id);
            this.openPaymentSummary();
        };

        EvolutionApp.prototype.clearHistoryMonth = function() {
            this.setMonth('');
        };

        EvolutionApp.prototype.formatHistoryMonth = function(month) {
            const match = String(month || '').match(/^(\d{4})-(\d{2})$/);
            if (!match) return '';

            const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
            const monthIndex = Number(match[2]) - 1;
            if (monthIndex < 0 || monthIndex >= meses.length) return '';
            return `${meses[monthIndex]} de ${match[1]}`;
        };

        EvolutionApp.prototype.refreshHistoryMonthSelect = function() {
            const monthSelect = document.getElementById('monthSelect');
            if (!monthSelect) return;

            const selectedMonth = /^\d{4}-\d{2}$/.test(this.historyMonth || '') ? this.historyMonth : '';
            let visibleEntries = typeof this.getVisibleEntries === 'function'
                ? this.getVisibleEntries()
                : (this.entries || []);

            if (this.currentFilter === 'paid') {
                visibleEntries = visibleEntries.filter(entry => entry.pago);
            }

            const availableMonths = new Set();
            visibleEntries.forEach(entry => {
                const month = String(entry.data || '').substring(0, 7);
                if (/^\d{4}-\d{2}$/.test(month)) availableMonths.add(month);
            });
            if (selectedMonth) availableMonths.add(selectedMonth);

            monthSelect.replaceChildren(new Option('Todos os meses', ''));
            [...availableMonths].sort().reverse().forEach(month => {
                monthSelect.add(new Option(this.formatHistoryMonth(month), month));
            });

            monthSelect.value = selectedMonth;
            const selectedLabel = selectedMonth ? this.formatHistoryMonth(selectedMonth) : 'Todos os meses';
            monthSelect.setAttribute('aria-label', `Período do histórico: ${selectedLabel}`);
            monthSelect.title = selectedLabel;
        };

        EvolutionApp.prototype.setFilter = function(f) {
            if (!['all', 'pending', 'paid'].includes(f)) f = 'pending';
            this.currentFilter = f;
            this.currentPage = 1;
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            document.getElementById(`filter-${f}`)?.classList.add('active');

            const monthSelector = document.getElementById('monthSelector');
            if (f === 'all' || f === 'paid') {
                if (monthSelector) monthSelector.style.display = 'flex';
                const savedMonth = safeStorage.getItem('evo_history_month');
                if (savedMonth && /^\d{4}-\d{2}$/.test(savedMonth)) {
                    this.historyMonth = savedMonth;
                } else {
                    if (savedMonth) safeStorage.removeItem('evo_history_month'); // formato antigo (so mes, sem ano)
                    this.historyMonth = null;
                }
                this.refreshHistoryMonthSelect();
            } else {
                if (monthSelector) monthSelector.style.display = 'none';
                this.historyMonth = null;
            }

            safeStorage.setItem('evo_history_filter', f);
            this.updateHistSubtitle();
            this.renderHistory();
        };

        EvolutionApp.prototype.setMonth = function(month) {
            this.historyMonth = /^\d{4}-\d{2}$/.test(month || '') ? month : null;
            this.currentPage = 1;

            if (this.historyMonth) {
                safeStorage.setItem('evo_history_month', this.historyMonth);
            } else {
                safeStorage.removeItem('evo_history_month');
            }

            this.refreshHistoryMonthSelect();
            this.updateHistSubtitle();
            this.renderHistory();
        };

        EvolutionApp.prototype.updateHistSubtitle = function() {
            const subtitle = document.getElementById('histSubtitle');
            if (!subtitle) return;

            if (this.historyMonth) {
                const prefixo = this.currentFilter === 'paid' ? 'Recebidos de ' : 'Registros de ';
                subtitle.textContent = `${prefixo}${this.formatHistoryMonth(this.historyMonth)}`;
            } else {
                const subs = {
                    all: 'Todos os registros • todos os meses',
                    pending: 'Aguardando pagamento',
                    paid: 'Valores recebidos • todos os meses'
                };
                subtitle.textContent = subs[this.currentFilter] || subs.all;
            }
        };

        EvolutionApp.prototype.restoreHistoryPrefs = function() {
            const savedFilter = safeStorage.getItem('evo_history_filter');
            const filter = ['all', 'pending', 'paid'].includes(savedFilter) ? savedFilter : 'pending';
            this.setFilter(filter);
        };

        EvolutionApp.prototype.renderHistory = function() {
            const list = document.getElementById('histList');
            if (!list) return;
            if (this.currentFilter === 'all' || this.currentFilter === 'paid') {
                this.refreshHistoryMonthSelect();
            }
            this.renderPaymentSummary();

            // Restricao VIP: nao-VIP ve apenas ultimos 15 dias
            let filtered = this.getVisibleEntries();

            if (this.currentFilter === 'pending') {
                filtered = filtered.filter(e => !e.pago);
                filtered.sort((a, b) => new Date(a.data) - new Date(b.data));
            } else if (this.currentFilter === 'paid') {
                filtered = filtered.filter(e => e.pago);
                if (this.historyMonth) {
                    filtered = filtered.filter(e => e.data && e.data.substring(0, 7) === this.historyMonth);
                }
                // Ordena pelo ultimo marcado como pago primeiro (paymentDate); entradas sem
                // paymentDate valido (dado antigo/corrompido) caem por ultimo, nunca no topo.
                filtered.sort((a, b) => {
                    const tsA = a.paymentDate ? new Date(a.paymentDate).getTime() : NaN;
                    const tsB = b.paymentDate ? new Date(b.paymentDate).getTime() : NaN;
                    const validA = !isNaN(tsA);
                    const validB = !isNaN(tsB);
                    if (validA && validB) return tsB - tsA;
                    if (validA) return -1;
                    if (validB) return 1;
                    return (new Date(b.data) - new Date(a.data));
                });
            } else {
                if (this.historyMonth) {
                    filtered = filtered.filter(e => e.data && e.data.substring(0, 7) === this.historyMonth);
                }
                filtered.sort((a, b) => new Date(b.data) - new Date(a.data));
            }

            if (filtered.length === 0) {
                list.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><span class="ui-icon icon-inbox" aria-hidden="true"></span></div><div style="font-size:0.85rem;font-weight:600;">Nenhum registro</div></div>';
                return;
            }

            const totalPages = Math.ceil(filtered.length / this.itemsPerPage);
            // FIX 4: se a lista encolheu (ex: marcar varios como pagos estando na
            // ultima pagina), currentPage podia apontar para uma pagina inexistente
            // e o historico aparecia vazio com "Pagina 3 de 2".
            if (this.currentPage > totalPages) this.currentPage = totalPages;
            if (this.currentPage < 1) this.currentPage = 1;
            const start = (this.currentPage - 1) * this.itemsPerPage;
            const paged = filtered.slice(start, start + this.itemsPerPage);

            let html = paged.map(e => `
                <div class="history-item ${e.pago ? 'paid' : 'pending'} ${String(this.expandedHistoryId) === String(e.id) ? 'expanded' : ''}" id="history-item-${this.escHtml(e.id)}" data-entry-id="${this.escHtml(e.id)}">
                    <div class="history-main-row" data-history-action="toggle">
                        <div class="history-main">
                            <div class="history-ship">${this.escHtml(e.navio)}</div>
                            <div class="history-meta">${this.escHtml(e.dataF)} • ${this.escHtml(this.getPortLabel(e.porto))} • ${this.escHtml(e.turno)}</div>
                            <span class="status-badge ${e.pago ? 'paid' : 'pending'}">${e.pago ? '✓ PAGO' : 'PENDENTE'}</span>
                        </div>
                        <div class="history-values">
                            <div class="history-liquid">${this.formatMoney(e.liquido)}</div>
                            <div class="history-bruto">B: ${this.formatMoney(e.bruto)}</div>
                        </div>
                        <div class="history-expand-icon"><span class="ui-icon icon-chevron" aria-hidden="true"></span></div>
                    </div>
                    <div class="history-details">
                        <div class="details-grid">
                            <div class="detail-item"><div class="detail-label">Porto</div><div class="detail-value">${this.escHtml(this.getPortLabel(e.porto))}</div></div>
                            <div class="detail-item"><div class="detail-label">Data</div><div class="detail-value">${this.escHtml(e.dataF)}</div></div>
                            <div class="detail-item"><div class="detail-label">Turno</div><div class="detail-value">${this.escHtml(e.turno)}</div></div>
                            <div class="detail-item"><div class="detail-label">Tipo</div><div class="detail-value">${e.tipo === 'normal' ? 'Normal' : 'Feriado'}</div></div>
                            <div class="detail-item"><div class="detail-label">Conf.</div><div class="detail-value">${this.escHtml(String(e.conferentes))}</div></div>
                        </div>
                        <div class="history-actions-row">
                            <button class="action-btn" data-history-action="pay">${e.pago ? '↩ Desfazer' : '✓ Pagar'}</button>
                            <button class="action-btn" data-history-action="copy"><span class="ui-icon icon-report" aria-hidden="true"></span> Copiar</button>
                            <button class="action-btn" data-history-action="edit"><span class="ui-icon icon-edit" aria-hidden="true"></span> Editar</button>
                            <button class="action-btn delete" data-history-action="delete"><span class="ui-icon icon-trash" aria-hidden="true"></span> Excluir</button>
                        </div>
                    </div>
                </div>
            `).join('');

            if (totalPages > 1) {
                html += `<div class="pagination-controls">
                    <button class="page-btn" onclick="app.changePage(-1)" ${this.currentPage === 1 ? 'disabled' : ''}>←</button>
                    <span class="page-info">Pagina ${this.currentPage} de ${totalPages}</span>
                    <button class="page-btn" onclick="app.changePage(1)" ${this.currentPage === totalPages ? 'disabled' : ''}>→</button>
                </div>`;
            }

            list.innerHTML = html;
            // IDs vindos de backups ou da nuvem são dados, nunca código JavaScript.
            list.onclick = (event) => {
                const action = event.target.closest?.('[data-history-action]');
                if (!action || !list.contains(action)) return;
                const item = action.closest('[data-entry-id]');
                if (!item || !list.contains(item)) return;
                const id = item.dataset.entryId;
                event.stopPropagation();
                switch (action.dataset.historyAction) {
                    case 'toggle': this.toggleHistoryDetail(id); break;
                    case 'pay': this.togglePago(id); break;
                    case 'copy': this.copyEntryDetails(id); break;
                    case 'edit': this.openEditModal(id); break;
                    case 'delete': this.deleteEntry(id); break;
                }
            };
        };

        EvolutionApp.prototype.toggleHistoryDetail = function(id) {
            // Protecao defensiva: se nenhum modal esta aberto, garante que o scroll da pagina nao fica travado
            if ((this._openModalCount || 0) === 0) {
                document.body.style.overflow = '';
            }

            const sid = String(id);
            const item = document.getElementById(`history-item-${sid}`);
            if (!item) return;

            if (String(this.expandedHistoryId) === sid) {
                item.classList.remove('expanded');
                this.expandedHistoryId = null;
            } else {
                if (this.expandedHistoryId) {
                    const prev = document.getElementById(`history-item-${this.expandedHistoryId}`);
                    if (prev) prev.classList.remove('expanded');
                }
                item.classList.add('expanded');
                this.expandedHistoryId = sid;
            }
        };

        EvolutionApp.prototype.changePage = function(delta) {
            // Restricao VIP: nao-VIP ve apenas ultimos 15 dias
            let filtered = this.getVisibleEntries();
            if (this.currentFilter === 'pending') {
                filtered = filtered.filter(e => !e.pago);
            } else if (this.currentFilter === 'paid') {
                filtered = filtered.filter(e => e.pago);
            }
            if (this.historyMonth && this.currentFilter !== 'pending') {
                filtered = filtered.filter(e => e.data && e.data.substring(0, 7) === this.historyMonth);
            }
            const totalPages = Math.ceil(filtered.length / this.itemsPerPage) || 1;
            this.currentPage = Math.min(Math.max(1, this.currentPage + delta), totalPages);
            this.renderHistory();
        };

        // Vibração haptica: Android via Vibration API, iOS via AudioContext (pulso silencioso)
        EvolutionApp.prototype.triggerHaptic = function(type = 'medium') {
            // Android / Chrome: Vibration API
            if (typeof navigator.vibrate === 'function') {
                const patterns = { light: [30], medium: [60], success: [40, 30, 80] };
                try { navigator.vibrate(patterns[type] || patterns.medium); } catch (_) {}
            }
            // FIX 13: iOS Safari — AudioContext fechado corretamente em todos os caminhos
            let ctx = null;
            try {
                ctx = new (window.AudioContext || window.webkitAudioContext)();
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.connect(gain);
                gain.connect(ctx.destination);
                gain.gain.setValueAtTime(0.00001, ctx.currentTime);
                osc.frequency.setValueAtTime(type === 'success' ? 200 : 150, ctx.currentTime);
                const duration = type === 'success' ? 0.12 : 0.06;
                osc.start(ctx.currentTime);
                osc.stop(ctx.currentTime + duration);
                osc.onended = () => { try { ctx.close(); } catch(_) {} };
                // Garantia: fecha apos o dobro do tempo esperado
                setTimeout(() => { try { if (ctx.state !== 'closed') ctx.close(); } catch(_) {} }, (duration * 1000) + 200);
            } catch (_) {
                if (ctx) { try { ctx.close(); } catch(__) {} }
            }
        };

        EvolutionApp.prototype.togglePago = async function(id) {
            const e = this.entries.find(x => String(x.id) === String(id));
            if (!e) return;

            e.pago = !e.pago;
            if (e.pago) {
                e.paymentDate = new Date().toISOString();
                this.triggerPaymentAnimation(e.liquido);
                this.triggerHaptic('success'); // vibração ao confirmar pagamento
            } else {
                delete e.paymentDate;
                this.triggerHaptic('light'); // vibração leve ao desmarcar
            }

            safeStorage.setItem(`evo_data_${this.currentUserId}`, JSON.stringify(this.entries));
            // FIX 3: esta chamada precisa vir ANTES de updateDashboard(). O dashboard
            // chama updateMetaProgress() sem argumento (allowCelebration=false), o que
            // ja marcava metaGoalReached=true e impedia a celebracao de disparar aqui.
            // allowCelebration=true: única ação que pode disparar a celebração de meta
            if (e.pago) this.updateMetaProgress(true);
            this.updateDashboard();
            this.renderHistory();
            this.renderPaymentSummary();
            // Atualizar calendario imediatamente ao alterar status de pagamento
            if (typeof this.renderCalendar === 'function') { this.syncCalendarMonthWithEntries(true); this.renderCalendar(); }
            // Atualizar resumo de pendencias
            this.renderPendingSummary();
            this.persistData();

            this.showToast(e.pago ? '✓ Marcado como pago' : '↩ Marcado como pendente', 'success');
        };

        // FIX 5 + FIX 6: confirma definitivamente a exclusao que estava aguardando o
        // "Desfazer" e sincroniza com o Firebase.
        // Antes: (a) uma segunda exclusao dentro dos 5s cancelava o timer da primeira,
        // que nunca chegava ao Firebase; (b) o mes do registro excluido nao entrava na
        // lista de sincronizacao quando ele era o ULTIMO registro daquele mes, entao o
        // documento remoto ficava com o registro e ele voltava em outro aparelho.
        EvolutionApp.prototype._finalizePendingDelete = function() {
            if (this._undoTimer) { clearTimeout(this._undoTimer); this._undoTimer = null; }
            const deleted = this._undoEntry;
            if (!deleted) return;
            this._undoEntry = null;
            // Retira da tela o toast desta exclusao — a partir daqui ela ja foi confirmada
            // e o botao "Desfazer" nao teria mais efeito.
            if (this._undoToastEl) { try { this._undoToastEl.remove(); } catch(_) {} this._undoToastEl = null; }

            const monthsToSync = new Set([
                ...this.collectEntryMonths(),
                getCurrentMonthStringManaus()
            ]);
            // Mes do registro excluido, mesmo que nao reste nenhum registro nele
            if (deleted.data && deleted.data.length >= 7) {
                monthsToSync.add(deleted.data.substring(0, 7));
            }
            this.markHistoryMonthsPending([...monthsToSync]);
            this.persistData();
        };

        EvolutionApp.prototype.deleteEntry = function(id) {
            const entry = this.entries.find(e => String(e.id) === String(id));
            if (!entry) return;

            // Se havia outra exclusao aguardando o "Desfazer", confirma ela agora em vez
            // de simplesmente cancelar o timer dela (senao aquela exclusao nunca subia).
            this._finalizePendingDelete();

            // Guarda para possivel undo. As copias ficam tambem em variaveis locais para
            // que o toast DESTA exclusao sempre restaure ESTE registro — antes o callback
            // lia this._undoEntry no momento do clique e podia restaurar outro registro.
            const undoEntry = { ...entry };
            const undoIndex = this.entries.findIndex(e => String(e.id) === String(id));
            this._undoEntry = undoEntry;
            this._undoIndex = undoIndex;

            // Registrar no tombstone imediatamente (evita ressurreicao do Firebase)
            this.addDeletedId(id);
            this.entries = this.entries.filter(e => String(e.id) !== String(id));
            safeStorage.setItem(`evo_data_${this.currentUserId}`, JSON.stringify(this.entries));

            this.expandedHistoryId = null;
            // Recalcular currentPage para nao apontar para pagina vazia
            const remaining = this.currentFilter === 'pending'
                ? this.entries.filter(e => !e.pago)
                : this.currentFilter === 'paid'
                    ? this.entries.filter(e => e.pago)
                    : this.entries;
            const maxPage = Math.ceil(remaining.length / this.itemsPerPage) || 1;
            if (this.currentPage > maxPage) this.currentPage = maxPage;
            this.updateDashboard();
            this.renderHistory();
            this.renderChart();
            this.updateMetaProgress();
            if (typeof this.renderCalendar === 'function') { this.syncCalendarMonthWithEntries(true); this.renderCalendar(); }
            this.renderPendingSummary();
            this.hideNavioSuggestions('calcNavio');
            this.hideNavioSuggestions('relNavio');

            this._undoToastEl = this.showUndoToast('Registro excluído', () => {
                // So restaura se ESTA exclusao ainda for a pendente. Se ela ja foi
                // confirmada (5s) ou substituida por outra, o botao nao faz nada.
                if (this._undoEntry !== undoEntry) return;
                if (this._undoTimer) { clearTimeout(this._undoTimer); this._undoTimer = null; }
                this._undoEntry = null;
                this._undoToastEl = null;

                // Remover do tombstone para nao bloquear restauracao
                try {
                    const ids = this.getDeletedIds();
                    ids.delete(String(undoEntry.id));
                    const arr = [...ids].slice(-2000);
                    safeStorage.setItem(this.getDeletedIdsKey(), JSON.stringify(arr));
                } catch(_) {}
                // Reinserir na posicao original
                const idx = Math.min(undoIndex >= 0 ? undoIndex : 0, this.entries.length);
                this.entries.splice(idx, 0, undoEntry);
                safeStorage.setItem(`evo_data_${this.currentUserId}`, JSON.stringify(this.entries));
                this.updateDashboard();
                this.renderHistory();
                this.renderChart();
                this.updateMetaProgress();
                if (typeof this.renderCalendar === 'function') { this.syncCalendarMonthWithEntries(true); this.renderCalendar(); }
                this.renderPendingSummary();
                this.showToast('Registro restaurado', 'success');
            });

            // Apos 5s confirma a exclusao e sincroniza
            this._undoTimer = setTimeout(() => this._finalizePendingDelete(), 5000);
        };

        EvolutionApp.prototype.executeDelete = function() {
            // Mantido para compatibilidade com o modal de confirmacao (nao usado no fluxo principal)
            if (!this.pendingDeleteId) return;
            this.deleteEntry(this.pendingDeleteId);
            this.closeModal('confirmModal');
            this.pendingDeleteId = null;
        };

        EvolutionApp.prototype.copyEntryDetails = function(id) {
            const e = this.entries.find(x => String(x.id) === String(id));
            if (!e) return;
            const text = `${e.navio} - ${e.dataF}
Porto: ${this.getPortLabel(e.porto)}
Turno: ${e.turno}
Tipo: ${e.tipo}
Bruto: ${this.formatMoney(e.bruto)}
Liquido: ${this.formatMoney(e.liquido)}`;
            this.copyToClipboard(text, 'Copiado!');
        };

        // ============================================
        // CALENDÁRIO E EDIÇÃO
        // ============================================

        // Turnos aceitos pelos seletores do app. Registros antigos (sem turno) ou
        // com valor fora desta lista sao simplesmente ignorados pelas sugestoes.
        EvolutionApp.prototype.isKnownTurno = function(turno) {
            if (['07x15', '15x23', '23x07', '07x19', '19x07'].indexOf(String(turno || '')) !== -1) return true;
            // v8.0: turno personalizado valido (ex.: 13x23) tambem e sugerido.
            return typeof EvolutionShifts !== 'undefined' && EvolutionShifts.isValidShift(turno);
        };

        // ============================================
        // v8.0: TURNO PERSONALIZADO
        // ============================================
        // prefix: 'calc' (Registrar Producao), 'rel' (Gerar Relatorio), 'edit' (Editar registro)
        EvolutionApp.prototype._turnoIds = function(prefix) {
            const base = prefix === 'rel' ? 'relTurno' : prefix === 'edit' ? 'editTurno' : 'calcTurno';
            return { select: base, box: `${base}Custom`, start: `${base}Inicio`, end: `${base}Fim`, info: `${base}CustomInfo` };
        };

        /**
         * Le o turno escolhido no formulario. Para o turno personalizado valida
         * Inicio/Fim e devolve o rotulo HHxHH (ex.: "13x23").
         * @returns {{ok:boolean, turno:string|null, custom?:boolean, error?:string}}
         */
        EvolutionApp.prototype.readSelectedTurno = function(prefix) {
            const ids = this._turnoIds(prefix);
            const sel = document.getElementById(ids.select);
            if (!sel || !sel.value) return { ok: false, turno: null, error: 'Selecione um turno.' };
            if (sel.value !== EvolutionShifts.CUSTOM_SHIFT_VALUE) return { ok: true, turno: sel.value, custom: false };
            const result = EvolutionShifts.validateCustomShift(
                document.getElementById(ids.start)?.value,
                document.getElementById(ids.end)?.value
            );
            return result.ok
                ? { ok: true, turno: result.label, custom: true }
                : { ok: false, turno: null, custom: true, error: result.error };
        };

        EvolutionApp.prototype.getSelectedTurno = function(prefix) {
            const info = this.readSelectedTurno(prefix);
            return info.ok ? info.turno : null;
        };

        // Seleciona um turno salvo (pre-definido ou personalizado) no formulario.
        EvolutionApp.prototype.setSelectedTurno = function(prefix, turno) {
            const ids = this._turnoIds(prefix);
            const sel = document.getElementById(ids.select);
            if (!sel) return;
            if (EvolutionShifts.isCustomShift(turno)) {
                const parsed = EvolutionShifts.parseShiftLabel(turno);
                sel.value = EvolutionShifts.CUSTOM_SHIFT_VALUE;
                this.updateCustomTurnoUI(prefix);
                const start = document.getElementById(ids.start);
                const end = document.getElementById(ids.end);
                if (start) start.value = String(parsed.start).padStart(2, '0');
                if (end) end.value = String(parsed.end).padStart(2, '0');
            } else {
                sel.value = turno || '';
            }
            this.updateCustomTurnoUI(prefix);
        };

        // Mostra/oculta os campos Inicio/Fim e o resumo "Turno selecionado: 13x23".
        EvolutionApp.prototype.updateCustomTurnoUI = function(prefix) {
            const ids = this._turnoIds(prefix);
            const sel = document.getElementById(ids.select);
            const box = document.getElementById(ids.box);
            if (!sel || !box) return;
            const isCustom = sel.value === EvolutionShifts.CUSTOM_SHIFT_VALUE;
            box.style.display = isCustom ? '' : 'none';
            if (!isCustom) return;
            [ids.start, ids.end].forEach(id => {
                const field = document.getElementById(id);
                if (field && !field.options.length) field.innerHTML = EvolutionShifts.hourOptionsHtml('');
            });
            const info = document.getElementById(ids.info);
            if (!info) return;
            const result = this.readSelectedTurno(prefix);
            const startValue = document.getElementById(ids.start)?.value;
            const endValue = document.getElementById(ids.end)?.value;
            info.classList.toggle('is-error', !result.ok && !!startValue && !!endValue);
            info.textContent = result.ok
                ? `Turno selecionado: ${result.turno}`
                : (startValue && endValue ? result.error : 'Informe o horário de início e de fim.');
        };

        // Assinatura da divisao dos campos de producao exibidos (ex.: "13h-19h|19h-23h").
        EvolutionApp.prototype._turnoFieldsKey = function(segs) {
            return (segs && segs.length === 2) ? segs.map(seg => seg.rate || seg.label).join('|') : 'total';
        };

        EvolutionApp.prototype._rememberTurnoFields = function(prefix, segs) {
            if (!this._turnoFieldsSignature) this._turnoFieldsSignature = {};
            this._turnoFieldsSignature[prefix] = this._turnoFieldsKey(segs);
        };

        // Inicio/Fim alterados: so recria os campos de producao se a divisao mudar,
        // para nao apagar o que o usuario ja digitou.
        EvolutionApp.prototype.onCustomTurnoChanged = function(prefix) {
            if (prefix !== 'edit') this.markTurnoAsChosen(prefix);
            this.updateCustomTurnoUI(prefix);
            const turno = this.getSelectedTurno(prefix);
            const segs = turno ? EvolutionShifts.getShiftSegments(turno) : [];
            const signature = this._turnoFieldsKey(segs);
            if (this._turnoFieldsSignature && this._turnoFieldsSignature[prefix] === signature) {
                // Mesma divisao (ex.: 13x23 -> 14x23): so atualiza os titulos dos campos.
                if (segs.length === 2) {
                    ['P1', 'P2'].forEach((suffix, index) => {
                        const label = document.getElementById(`${prefix}${suffix}`)?.closest('.input-group')?.querySelector('.input-label');
                        if (label) label.textContent = segs[index].label;
                    });
                }
                return;
            }
            if (prefix === 'rel') this.toggleRelatorioCampos();
            else if (prefix === 'edit') this.adjustEditFields();
            else this.adjustCalcFields();
        };

        // Momento em que o registro foi gravado. Usa o timestamp da gravacao e cai
        // para a data da producao quando o registro e antigo e nao tem timestamp.
        EvolutionApp.prototype._entryStamp = function(entry) {
            if (!entry) return 0;
            const t = Date.parse(entry.timestamp || entry.createdAt || '');
            if (!isNaN(t)) return t;
            const d = Date.parse(`${entry.data || ''}T00:00:00`);
            return isNaN(d) ? 0 : d;
        };

        // ULTIMO registro salvo: o mais recente pela data de gravacao.
        EvolutionApp.prototype.getLastSavedEntry = function() {
            const list = (Array.isArray(this.entries) ? this.entries : []).filter(Boolean);
            if (!list.length) return null;
            return list.reduce((best, e) => (this._entryStamp(e) >= this._entryStamp(best) ? e : best), list[0]);
        };

        // Turno do ULTIMO registro salvo. Se o registro mais recente for antigo e
        // nao tiver turno, procura o registro mais recente que tenha um turno valido.
        // Sem nenhum registro utilizavel, devolve null (o formulario fica como esta).
        EvolutionApp.prototype.getLastSavedTurno = function() {
            const list = (Array.isArray(this.entries) ? this.entries : [])
                .filter(e => e && this.isKnownTurno(e.turno));
            if (!list.length) return null;
            return list.reduce((best, e) => (this._entryStamp(e) >= this._entryStamp(best) ? e : best), list[0]).turno;
        };

        // O usuario escolheu o turno na tela: a partir daqui nenhuma sugestao
        // automatica sobrescreve essa escolha.
        EvolutionApp.prototype.onTurnoChanged = function(prefix) {
            if (!this._turnoManualChoice) this._turnoManualChoice = {};
            this._turnoManualChoice[prefix === 'rel' ? 'rel' : 'calc'] = true;
            this.updateCustomTurnoUI(prefix);
            if (prefix === 'rel') this.toggleRelatorioCampos();
            else this.adjustCalcFields();
        };

        EvolutionApp.prototype.markTurnoAsChosen = function(prefix) {
            if (!this._turnoManualChoice) this._turnoManualChoice = {};
            this._turnoManualChoice[prefix === 'rel' ? 'rel' : 'calc'] = true;
        };

        // Formulario em uso: navio ou producao ja digitados. Trocar o turno recria
        // os campos de producao (FIX 9) e apagaria o que a pessoa escreveu.
        EvolutionApp.prototype.isTurnoFormBusy = function(prefix) {
            const navio = document.getElementById(prefix === 'rel' ? 'relNavio' : 'calcNavio');
            if (navio && String(navio.value || '').trim() !== '') return true;
            const ids = prefix === 'rel' ? ['relP1', 'relP2', 'relPT'] : ['calcP1', 'calcP2', 'calcPT'];
            return ids.some(id => {
                const el = document.getElementById(id);
                return el && String(el.value || '').trim() !== '';
            });
        };

        /**
         * Preenche o turno de um formulario (registro de producao ou relatorio) com
         * o turno do ULTIMO registro salvo. Nao mexe em escolha manual do usuario,
         * em formulario ja preenchido, nem em secao fechada.
         */
        EvolutionApp.prototype.applySuggestedTurno = function(prefix) {
            const isRel = prefix === 'rel';
            const sel = document.getElementById(isRel ? 'relTurno' : 'calcTurno');
            if (!sel) return;
            if (this._turnoManualChoice && this._turnoManualChoice[isRel ? 'rel' : 'calc']) return;
            const sec = document.getElementById(isRel ? 'secRel' : 'secNew');
            // FIX 9: a funcao e chamada pelo mesmo clique que abre E fecha a secao.
            if (sec && !sec.classList.contains('expanded')) return;
            if (this.isTurnoFormBusy(prefix)) return;
            const best = this.getLastSavedTurno();
            if (!best || this.getSelectedTurno(prefix) === best) return;
            this.setSelectedTurno(prefix, best);
            if (isRel) this.toggleRelatorioCampos();
            else this.adjustCalcFields();
        };

        /**
         * Sugere o turno do ultimo registro salvo nos dois formularios que usam
         * turno: Registrar Producao e Gerar Relatorio. Antes desta versao a
         * sugestao era o turno MAIS FREQUENTE do historico, o que fazia o app
         * "esquecer" o turno escolhido na vez anterior.
         */
        EvolutionApp.prototype.suggestDefaultTurno = function() {
            try {
                this.adjustCalcTipoForDate?.();
                this.applySuggestedTurno('calc');
                this.applySuggestedTurno('rel');
            } catch (err) {
                console.error('Erro ao sugerir turno', err);
            }
        };

        /**
         * Atualiza os campos de edicao conforme o turno selecionado. Similar a adjustCalcFields,
         * mas opera nos elementos de edicao (editP1, editP2, editPT). Quando o turno e 15x23,
         * exibe 2 campos de producao; nos demais, apenas o total.
         */
        EvolutionApp.prototype.adjustEditFields = function() {
            const turno = this.getSelectedTurno('edit');
            const container = document.getElementById('editCampos');
            if (!container) return;
            const segs = turno ? EvolutionShifts.getShiftSegments(turno) : [];
            this._rememberTurnoFields('edit', segs);
            if (segs.length === 2) {
                container.innerHTML = `<div class="input-row"><div class="input-group"><label class="input-label">${segs[0].label}</label><input type="number" id="editP1" placeholder="0"></div><div class="input-group"><label class="input-label">${segs[1].label}</label><input type="number" id="editP2" placeholder="0"></div></div>`;
            } else {
                container.innerHTML = `<div class="input-group"><label class="input-label">Producao Total</label><input type="number" id="editPT" placeholder="0"></div>`;
            }
        };

        /**
         * Abre o modal de edicao de registro, preenchendo os campos com os dados
         * da entrada escolhida. Mantem o ID original para que a atualizacao seja feita
         * na mesma posicao do array de entradas.
         * @param {string|number} id ID da entrada a ser editada
         */
        EvolutionApp.prototype.openEditModal = function(id) {
            const entry = this.entries.find(e => String(e.id) === String(id));
            if (!entry) return;
            // Guardar o id em edicao para salvar posteriormente
            this.editingEntryId = entry.id;
            // Preencher campos
            const navioInput = document.getElementById('editNavio');
            const dataInput = document.getElementById('editData');
            const confInput = document.getElementById('editQtdConf');
            const turnoInput = document.getElementById('editTurno');
            const tipoInput = document.getElementById('editTipo');
            const portoInput = document.getElementById('editPorto');
            if (navioInput) navioInput.value = entry.navio || '';
            if (dataInput) dataInput.value = entry.data || '';
            if (confInput) confInput.value = entry.conferentes || 1;
            if (turnoInput) this.setSelectedTurno('edit', entry.turno || '');
            if (tipoInput) tipoInput.value = entry.tipo || 'normal';
            // v8.6: com o BrIta oculto, o campo Porto so aparece se o registro ja e BrIta
            if (portoInput) {
                try { this._applyPortVisibility('editPorto', entry.porto === 'brita'); } catch (e) {}
                portoInput.value = entry.porto || 'brmao';
            }
            this.adjustEditTipoForDate?.(true);
            // Ajustar campos de producao
            this.adjustEditFields();
            // FIX 7: Verificacao de nulo antes de acessar .value nos campos de producao
            if (EvolutionShifts.isSplitShift(entry.turno)) {
                const p1 = document.getElementById('editP1');
                const p2 = document.getElementById('editP2');
                if (p1) p1.value = Array.isArray(entry.valores) ? (entry.valores[0] || '') : '';
                if (p2) p2.value = Array.isArray(entry.valores) ? (entry.valores[1] || '') : '';
            } else {
                const pt = document.getElementById('editPT');
                if (pt) pt.value = Array.isArray(entry.valores) ? (entry.valores[0] || '') : '';
            }
            // Abrir modal
            this.openModal('editModal');
        };

        /**
         * Salva as alteracoes feitas no modal de edicao. Recalcula os valores
         * brutos e liquidos com base nas novas informacoes e atualiza o objeto de entrada
         * mantendo o mesmo ID. Em seguida, atualiza a interface, salva localmente
         * e sincroniza com o Firestore.
         */
        EvolutionApp.prototype.saveEditedEntry = function() {
            if (!this.editingEntryId) return;
            const navio = document.getElementById('editNavio')?.value?.toUpperCase().trim() || '';
            const data = document.getElementById('editData')?.value || '';
            const conf = parseInt(document.getElementById('editQtdConf')?.value) || 1;
            const turnoInfo = this.readSelectedTurno('edit');
            if (!turnoInfo.ok && turnoInfo.custom) {
                this.showToast(turnoInfo.error, 'error');
                return;
            }
            const turno = turnoInfo.ok ? turnoInfo.turno : '';
            this.adjustEditTipoForDate?.();
            const tipo = document.getElementById('editTipo')?.value || 'normal';
            const porto = document.getElementById('editPorto')?.value || 'brmao';
            if (!navio || !data || !turno) {
                this.showToast('Preencha todos os campos', 'error');
                return;
            }
            let valores;
            if (EvolutionShifts.isSplitShift(turno)) {
                const p1 = document.getElementById('editP1')?.value || 0;
                const p2 = document.getElementById('editP2')?.value || 0;
                valores = [p1, p2];
            } else {
                const pt = document.getElementById('editPT')?.value || 0;
                valores = [pt];
            }
            const existingEntry = this.entries.find(e => String(e.id) === String(this.editingEntryId));
            if (porto === 'brita' && !this.portSettings?.britaEnabled && existingEntry?.porto !== 'brita') {
                this.showBritaUnavailable();
                return;
            }
            const res = this.calcularValores(tipo, turno, valores, conf, porto);
            // Encontrar entrada para atualizar
            const idx = this.entries.findIndex(e => String(e.id) === String(this.editingEntryId));
            if (idx !== -1) {
                const [y, m, d] = data.split('-');
                this.entries[idx] = {
                    ...this.entries[idx],
                    navio,
                    data,
                    dataF: `${d}/${m}/${y}`,
                    turno,
                    porto,
                    tipo,
                    valores,
                    conferentes: conf,
                    bruto: res.bruto,
                    liquido: res.liquido
                };
                // FIX 23: alimenta as sugestoes tambem quando o navio e alterado na edicao
                this.learnNavioName(navio);
                safeStorage.setItem(`evo_data_${this.currentUserId}`, JSON.stringify(this.entries));
                // Atualizar dashboards e listas
                this.updateDashboard();
                this.renderHistory();
                this.renderChart();
                this.updateMetaProgress();
                // Atualizar calendario e sugestoes
                if (typeof this.renderCalendar === 'function') { this.syncCalendarMonthWithEntries(true); this.renderCalendar(); }
                this.renderPendingSummary();
                // Sugerir turno mais utilizado novamente
                this.suggestDefaultTurno();
                // Atualizar caixas de sugestoes (esconder ja que o usuario nao esta digitando)
                this.hideNavioSuggestions('calcNavio');
                this.hideNavioSuggestions('relNavio');
                this.persistData();
                this.showToast('Registro atualizado!', 'success');
            }
            this.closeModal('editModal');
            this.editingEntryId = null;
        };

        /**
         * Exibe sugestões de nomes de navio baseadas no historico. A lista e filtrada
         * pelo valor digitado e exclui sugestoes previamente removidas. Itens podem ser
         * removidos por long press de 3 segundos, apos confirmacao do usuario.
         * @param {string} fieldId ID do campo de input (calcNavio ou relNavio)
         */
        EvolutionApp.prototype.learnNavioName = function(name) {
            if (!name || !this.currentUserId) return;
            if (!this.learnedNavios) this.learnedNavios = new Set();
            this.learnedNavios.add(name.toUpperCase().trim());
            // Limita a 500 entradas
            if (this.learnedNavios.size > 500) {
                const arr = Array.from(this.learnedNavios);
                this.learnedNavios = new Set(arr.slice(-500));
            }
            safeStorage.setItem(`evo_learned_navios_${this.currentUserId}`, JSON.stringify(Array.from(this.learnedNavios)));
        };

        // FIX 8: registra o listener que fecha as sugestoes ao clicar fora.
        // logout() remove esse listener, mas ele so era criado em init() — que roda uma
        // unica vez. Depois de sair e entrar de novo na mesma aba, as sugestoes ficavam
        // presas na tela. Idempotente: pode ser chamado quantas vezes for.
        EvolutionApp.prototype.bindNavioOutsideClick = function() {
            if (this._clickOutsideNavioHandler) return;
            this._clickOutsideNavioHandler = (event) => {
                if (!event.target.closest('.navio-suggestions')) {
                    this.hideNavioSuggestions('calcNavio');
                    this.hideNavioSuggestions('relNavio');
                }
            };
            document.addEventListener('click', this._clickOutsideNavioHandler);
        };

        EvolutionApp.prototype.hideNavioSuggestions = function(fieldId) {
            const container = document.getElementById(fieldId + 'Suggestions');
            const wrapper = container?.closest('.navio-suggestions');
            if (container) {
                container.style.display = 'none';
                container.innerHTML = '';
            }
            if (wrapper) wrapper.classList.remove('open');
        };

        EvolutionApp.prototype._onNavioInput = function(inputEl, fieldId) {
            // Atualiza botão limpar
            const clearBtn = document.getElementById(fieldId + 'Clear');
            if (clearBtn) clearBtn.classList.toggle('visible', inputEl.value.length > 0);
            this.showNavioSuggestions(fieldId);
        };

        EvolutionApp.prototype.clearNavioInput = function(fieldId) {
            const inputEl = document.getElementById(fieldId);
            if (inputEl) inputEl.value = '';
            const clearBtn = document.getElementById(fieldId + 'Clear');
            if (clearBtn) clearBtn.classList.remove('visible');
            this.hideNavioSuggestions(fieldId);
            inputEl?.focus();
        };

        EvolutionApp.prototype.showNavioSuggestions = function(fieldId) {
            try {
                const inputEl = document.getElementById(fieldId);
                if (!inputEl) return;
                const container = document.getElementById(fieldId + 'Suggestions');
                if (!container) return;
                const wrapper = container.closest('.navio-suggestions');
                const query = inputEl.value.toUpperCase().trim();

                // Atualizar botão limpar
                const clearBtn = document.getElementById(fieldId + 'Clear');
                if (clearBtn) clearBtn.classList.toggle('visible', inputEl.value.length > 0);

                // Só exibe sugestões após o usuário digitar pelo menos 1 caractere
                if (!query) {
                    this.hideNavioSuggestions(fieldId);
                    return;
                }

                const navioMap = new Map();
                // Navios aprendidos (persistem mesmo apos exclusao de registros)
                (this.learnedNavios || []).forEach(name => {
                    if (!name || this.removedNavioSuggestions?.has(name)) return;
                    if (!navioMap.has(name)) navioMap.set(name, { name, count: 0, lastDate: '' });
                });
                // Navios dos registros atuais (sobrescrevem com dados de uso real)
                (this.entries || []).forEach(e => {
                    if (!e?.navio || this.removedNavioSuggestions?.has(e.navio)) return;
                    const prev = navioMap.get(e.navio);
                    const dateValue = e.data || '';
                    if (!prev) {
                        navioMap.set(e.navio, { name: e.navio, count: 1, lastDate: dateValue });
                        return;
                    }
                    prev.count += 1;
                    if (dateValue > (prev.lastDate || '')) prev.lastDate = dateValue;
                });

                let filtered = Array.from(navioMap.values());
                // Filtra apenas nomes que COMEÇAM com o que foi digitado
                filtered = filtered.filter(item => item.name.startsWith(query));
                filtered.sort((a, b) => {
                    if ((b.lastDate || '') !== (a.lastDate || '')) return (b.lastDate || '').localeCompare(a.lastDate || '');
                    return a.name.localeCompare(b.name);
                });
                filtered = filtered.slice(0, 6);

                if (filtered.length === 0) {
                    this.hideNavioSuggestions(fieldId);
                    return;
                }

                container.innerHTML = '';
                filtered.forEach(itemData => {
                    const item = document.createElement('div');
                    item.className = 'navio-suggestion-item';
                    // Exibe apenas o nome do navio, sem data/contagem
                    item.innerHTML = `<span class="navio-suggestion-title">${this.escHtml(itemData.name)}</span>`;
                    item.addEventListener('click', (ev) => {
                        ev.stopPropagation();
                        inputEl.value = itemData.name;
                        const cb = document.getElementById(fieldId + 'Clear');
                        if (cb) cb.classList.add('visible');
                        this.hideNavioSuggestions(fieldId);
                    });
                    let pressTimer;
                    const start = () => { pressTimer = setTimeout(() => {
                        this._pendingRemoveNavio = { name: itemData.name, fieldId };
                        this.openConfirmModal('removeNavio', `Remover "${itemData.name}" das sugestoes?`, itemData.name);
                    }, 2000); };
                    const cancel = () => clearTimeout(pressTimer);
                    item.addEventListener('touchstart', start, { passive: true });
                    item.addEventListener('mousedown', start);
                    ['touchend', 'touchcancel', 'mouseup', 'mouseleave'].forEach(evt => item.addEventListener(evt, cancel));
                    container.appendChild(item);
                });
                container.style.display = 'block';
                if (wrapper) wrapper.classList.add('open');
            } catch (err) {
                console.error('Erro sugestoes navio:', err);
            }
        };

        EvolutionApp.prototype.executeRemoveNavio = function(navioName) {
            if (!navioName) return;
            if (!this.removedNavioSuggestions) this.removedNavioSuggestions = new Set();
            this.removedNavioSuggestions.add(navioName);
            if (this.removedNavioSuggestions.size > 500) {
                const _arr = Array.from(this.removedNavioSuggestions);
                this.removedNavioSuggestions = new Set(_arr.slice(-500));
            }
            safeStorage.setItem('evo_removed_navio', JSON.stringify(Array.from(this.removedNavioSuggestions)));
            const fieldId = this._pendingRemoveNavio?.fieldId;
            if (fieldId) this.showNavioSuggestions(fieldId);
            this._pendingRemoveNavio = null;
        };

        EvolutionApp.prototype.syncCalendarMonthWithEntries = function(forceBestMonth = false) {
            const monthInput = document.getElementById('calendarMonth');
            if (!monthInput) return;
            const savedManualMonth = safeStorage.getItem('evo_calendar_month');
            let targetMonth = savedManualMonth || monthInput.value || this.selectedMonth || getCurrentMonthStringManaus();
            const hasEntries = Array.isArray(this.entries) && this.entries.length > 0;
            if (hasEntries && !savedManualMonth && !monthInput.value) {
                const sorted = [...this.entries].filter(e => e?.data).sort((a, b) => String(b.data).localeCompare(String(a.data)));
                if (sorted[0]?.data) targetMonth = sorted[0].data.substring(0, 7);
            }
            monthInput.value = targetMonth;
        };

        EvolutionApp.prototype.handleCalendarMonthChange = function() {
            const monthInput = document.getElementById('calendarMonth');
            if (!monthInput) return;
            const monthVal = monthInput.value || '';

            // Restricao VIP: nao-VIP so pode ver o mes atual
            if (!this.isAdmin && !this.isVip) {
                const currentMonth = getCurrentMonthStringManaus();
                if (monthVal && monthVal !== currentMonth) {
                    monthInput.value = currentMonth;
                    this.requireVip('O calendário de meses anteriores é um recurso exclusivo para usuários VIP. Apenas o mês atual está disponível.');
                    return;
                }
            }

            safeStorage.setItem('evo_calendar_month', monthVal);
            // Sincroniza mes do calendario no Firestore para outros dispositivos
            if (db && this.currentUserId && monthVal) {
                db.collection('users').doc(this.currentUserId).set({
                    calendarMonth: monthVal
                }, { merge: true }).catch(e => console.error('Erro ao salvar mes do calendario:', e));
            }
            this.renderCalendar();
        };

        EvolutionApp.prototype.renderCalendar = function() {
            const monthInput = document.getElementById('calendarMonth');
            const grid = document.getElementById('calendarGrid');
            if (!grid) return;

            this.syncCalendarMonthWithEntries();
            let monthStr = monthInput?.value || safeStorage.getItem('evo_calendar_month') || this.selectedMonth || getCurrentMonthStringManaus();
            if (!monthStr) monthStr = getCurrentMonthStringManaus();

            // Restricao VIP: nao-VIP so pode ver o mes atual
            if (!this.isAdmin && !this.isVip) {
                monthStr = getCurrentMonthStringManaus();
            }

            if (monthInput) monthInput.value = monthStr;

            const [year, month] = monthStr.split('-');
            if (!year || !month) return;
            const yearNum = parseInt(year, 10);
            const monthNum = parseInt(month, 10);
            const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
            const firstDay = new Date(yearNum, monthNum - 1, 1).getDay();
            const weekNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
            const todayStr = getCurrentDateStringManaus();
            let html = '';
            weekNames.forEach(n => { html += `<div class="calendar-day header">${n}</div>`; });
            for (let i = 0; i < firstDay; i++) html += `<div class="calendar-day empty"></div>`;

            let totalServicos = 0;
            let totalPagos = 0;
            let totalPendentes = 0;

            for (let d = 1; d <= daysInMonth; d++) {
                const dd = d.toString().padStart(2, '0');
                const mm = month.padStart(2, '0');
                const dateStr = `${year}-${mm}-${dd}`;
                const entriesForDay = (this.entries || []).filter(e => e && e.data === dateStr);
                let statusClass = '';
                let extraClass = dateStr === todayStr ? 'today' : '';
                if (entriesForDay.length > 0) {
                    totalServicos += entriesForDay.length;
                    const paidCount = entriesForDay.filter(e => e.pago).length;
                    totalPagos += paidCount;
                    totalPendentes += (entriesForDay.length - paidCount);
                    const allPaid = paidCount === entriesForDay.length;
                    statusClass = allPaid ? 'paid has-service' : 'pending has-service';
                }
                const hasService = statusClass.includes('has-service');
                const clickAttr = hasService ? `onclick="app.openDaySummary('${dateStr}')"` : '';
                const cursorStyle = hasService ? '' : 'style="cursor:default;"';
                html += `<div class="calendar-day ${statusClass} ${extraClass}" data-date="${dateStr}" ${clickAttr} ${cursorStyle}>${d}</div>`;
            }
            grid.innerHTML = html;
            document.getElementById('calendarTotalServicos').textContent = totalServicos;
            document.getElementById('calendarTotalPagos').textContent = totalPagos;
            document.getElementById('calendarTotalPendentes').textContent = totalPendentes;
        };

        /**
         * Abre o modal de resumo do dia, exibindo os registros do dia selecionado.
         * Mostra navio, data, turno, valores e um botao para edicao de cada registro.
         * @param {string} dateStr Data no formato YYYY-MM-DD
         */
        EvolutionApp.prototype.openDaySummary = function(dateStr) {
            try {
                const list = (this.entries || []).filter(e => e && e.data === dateStr);
                if (list.length === 0) return; // Só abre se houver registro

                const modalTitle = document.getElementById('daySummaryTitle');
                const content = document.getElementById('daySummaryContent');
                if (!content) return;

                if (modalTitle) {
                    const parts = dateStr.split('-');
                    modalTitle.textContent = parts.length === 3
                        ? `${parts[2]}/${parts[1]}/${parts[0]}`
                        : 'Resumo do Dia';
                }

                const totalBruto = list.reduce((s,e) => s + (Number(e.bruto)||0), 0);
                const totalLiq = list.reduce((s,e) => s + (Number(e.liquido)||0), 0);
                const paidCount = list.filter(e => e.pago).length;

                const summaryBar = `
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0 16px;">
                    <div style="background:rgba(0,212,255,0.07);border:1px solid rgba(0,212,255,0.18);border-radius:10px;padding:10px;text-align:center;">
                        <div style="font-size:0.58rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:1px;font-weight:700;margin-bottom:4px;">Servicos</div>
                        <div style="font-family:'JetBrains Mono',monospace;font-weight:800;color:var(--primary);font-size:1rem;">${list.length}</div>
                    </div>
                    <div style="background:rgba(0,217,166,0.07);border:1px solid rgba(0,217,166,0.2);border-radius:10px;padding:10px;text-align:center;">
                        <div style="font-size:0.58rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:1px;font-weight:700;margin-bottom:4px;">Liquido</div>
                        <div style="font-family:'JetBrains Mono',monospace;font-weight:800;color:var(--success);font-size:0.85rem;">${this.formatMoney(totalLiq)}</div>
                    </div>
                    <div style="background:rgba(255,184,0,0.07);border:1px solid rgba(255,184,0,0.2);border-radius:10px;padding:10px;text-align:center;">
                        <div style="font-size:0.58rem;color:var(--text-secondary);text-transform:uppercase;letter-spacing:1px;font-weight:700;margin-bottom:4px;">Pagos</div>
                        <div style="font-family:'JetBrains Mono',monospace;font-weight:800;color:var(--warning);font-size:1rem;">${paidCount}/${list.length}</div>
                    </div>
                </div>`;

                const cards = list.map(e => {
                    const statusColor = e.pago ? 'var(--success)' : 'var(--warning)';
                    const statusIcon = e.pago ? '✓' : '•';
                    const statusLabel = e.pago ? 'Pago' : 'Pendente';
                    const barColor = e.pago ? 'rgba(0,217,166,0.35)' : 'rgba(255,184,0,0.35)';
                    return `
                    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;overflow:hidden;margin-bottom:8px;position:relative;">
                        <div style="height:3px;background:${barColor};"></div>
                        <div style="padding:12px;">
                            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                                <div style="font-weight:800;font-size:0.9rem;color:var(--text);">${this.escHtml(e.navio)}</div>
                                <span style="font-size:0.65rem;font-weight:700;color:${statusColor};background:rgba(${e.pago?'0,217,166':'255,184,0'},0.12);border:1px solid ${statusColor};padding:2px 8px;border-radius:20px;">${statusIcon} ${statusLabel}</span>
                            </div>
                            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:0.72rem;color:var(--text-secondary);">
                                <div>🕐 Turno: <strong style="color:var(--text);">${this.escHtml(e.turno)}</strong></div>
                                <div><span class="ui-icon icon-report" aria-hidden="true"></span> Tipo: <strong style="color:var(--text);">${e.tipo === 'feriado' ? 'Feriado' : 'Normal'}</strong></div>
                                <div>💰 Bruto: <strong style="color:var(--info);">${this.formatMoney(e.bruto)}</strong></div>
                                <div>💎 Liquido: <strong style="color:var(--success);">${this.formatMoney(e.liquido)}</strong></div>
                            </div>
                            <div style="margin-top:10px;text-align:right;">
                                <button style="background:var(--surface-elevated);border:1px solid var(--border);color:var(--text-secondary);padding:5px 12px;border-radius:8px;font-size:0.7rem;font-weight:700;cursor:pointer;" data-day-entry-id="${this.escHtml(e.id)}"><span class="ui-icon icon-edit" aria-hidden="true"></span> Editar</button>
                            </div>
                        </div>
                    </div>`;
                }).join('');

                content.innerHTML = summaryBar + cards;
                content.onclick = (event) => {
                    const button = event.target.closest?.('button[data-day-entry-id]');
                    if (!button || !content.contains(button)) return;
                    this.openEditModal(button.dataset.dayEntryId);
                    this.closeModal('daySummaryModal');
                };
                this.openModal('daySummaryModal');
            } catch (err) {
                console.error('Erro ao abrir resumo do dia', err);
            }
        };

        // ============================================
        // META
        // ============================================
        EvolutionApp.prototype.loadMeta = function() {
            const key = `evo_meta_${this.currentUserId}`;
            const s = safeStorage.getItem(key);
            const startDate = safeStorage.getItem(`evo_meta_start_${this.currentUserId}`);
            const goalReached = safeStorage.getItem(`evo_meta_reached_${this.currentUserId}`);

            if (s) {
                this.metaMensal = parseInt(s);
                this.metaStartDate = startDate ? new Date(startDate) : null;
                this.metaGoalReached = goalReached === 'true';
                this.renderMetaCard();
            }
            // Fallback assincrono: carrega do Firestore se localStorage esta vazio (outro navegador)
            this.loadMetaFromFirestore();
        };

        EvolutionApp.prototype.saveMeta = function() {
            const input = document.getElementById('metaInput');
            const rawValue = input.value.replace(/[.]/g, '').replace(',', '.');
            const v = parseFloat(rawValue);

            if (!v || v <= 0) {
                this.showToast('Digite um valor válido', 'error');
                return;
            }

            this.metaMensal = Math.round(v * 100);
            this.metaStartDate = new Date();
            this.metaGoalReached = false;

            safeStorage.setItem(`evo_meta_${this.currentUserId}`, this.metaMensal);
            safeStorage.setItem(`evo_meta_start_${this.currentUserId}`, this.metaStartDate.toISOString());
            safeStorage.setItem(`evo_meta_reached_${this.currentUserId}`, 'false');

            this.renderMetaCard();
            this.toggleMetaEditor();
            this.showToast('Nova meta definida!', 'success');
            // allowCelebration=false: não celebrar ao definir meta (evita falso positivo)
            this.updateMetaProgress(false);
            // Sincroniza meta no Firestore para outros dispositivos
            this.syncMetaToFirestore();
        };

        EvolutionApp.prototype.renderMetaCard = function() {
            if (this.metaMensal > 0) {
                document.getElementById('metaCard').style.display = 'block';
                document.getElementById('metaValor').textContent = this.formatFinancialMoney(this.metaMensal);
                this.updateMetaProgress();
            }
        };

        EvolutionApp.prototype.updateMetaProgress = function(allowCelebration = false) {
            if (this.metaMensal <= 0) return;

            let totalLiquido = 0;
            const startTs = this.metaStartDate ? this.metaStartDate.getTime() : 0;

            this.entries.forEach(e => {
                if (e.pago) {
                    let paymentTs = e.paymentDate ? new Date(e.paymentDate).getTime() : (e.data ? new Date(e.data).getTime() : 0);
                    if (!isNaN(paymentTs) && (!startTs || paymentTs >= startTs)) {
                        totalLiquido += Number(e.liquido) || 0;
                    }
                }
            });

            const p = Math.min((totalLiquido / this.metaMensal) * 100, 100);
            document.getElementById('metaProgress').style.width = p + '%';
            const faltam = this.metaMensal - totalLiquido;
            if (p >= 100) {
                document.getElementById('metaAtual').textContent = '✓ Meta atingida!';
            } else if (!this.financialValuesVisible) {
                document.getElementById('metaAtual').textContent = 'Valores ocultos';
            } else {
                document.getElementById('metaAtual').textContent = `${this.formatMoney(totalLiquido)} recebido • Faltam ${this.formatMoney(Math.max(0, faltam))}`;
            }
            document.getElementById('metaPercent').textContent = Math.round(p) + '%';

            if (p >= 100 && !this.metaGoalReached && allowCelebration) {
                this.metaGoalReached = true;
                safeStorage.setItem(`evo_meta_reached_${this.currentUserId}`, 'true');
                this.syncMetaToFirestore();
                this.triggerGoalCelebration();
            } else if (p >= 100 && !this.metaGoalReached) {
                // Marca como atingida sem disparar celebração (carga inicial / edição)
                this.metaGoalReached = true;
                safeStorage.setItem(`evo_meta_reached_${this.currentUserId}`, 'true');
                this.syncMetaToFirestore();
            }
        };

        EvolutionApp.prototype.toggleMetaEditor = function() {
            const e = document.getElementById('metaEditor');
            if (!e) return;
            const isHidden = e.style.display === 'none' || !e.style.display;
            e.style.display = isHidden ? 'block' : 'none';

            if (isHidden && this.metaMensal > 0) {
                document.getElementById('metaInput').value = (this.metaMensal / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
            }

            // Botao cancelar aparece dentro do metaEditor (no config), apenas quando ha meta ativa
            const cancelContainer = document.getElementById('cancelMetaContainer');
            if (cancelContainer) {
                if (isHidden && this.metaMensal > 0) {
                    cancelContainer.innerHTML = `
                        <button class="btn btn-glass" onclick="app.cancelMeta()" style="margin-top: 8px; width: 100%; border-color: var(--danger); color: var(--danger);">
                            🗑 Cancelar Meta Atual
                        </button>`;
                } else {
                    cancelContainer.innerHTML = '';
                }
            }
        };

        EvolutionApp.prototype.cancelMeta = function() {
            if (!confirm('Deseja cancelar a meta atual? O progresso sera perdido.')) return;
            this.metaMensal = 0;
            this.metaStartDate = null;
            this.metaGoalReached = false;
            safeStorage.removeItem(`evo_meta_${this.currentUserId}`);
            safeStorage.removeItem(`evo_meta_start_${this.currentUserId}`);
            safeStorage.removeItem(`evo_meta_reached_${this.currentUserId}`);
            document.getElementById('metaCard').style.display = 'none';
            document.getElementById('metaEditor').style.display = 'none';
            document.getElementById('cancelMetaContainer').innerHTML = '';
            this.showToast('Meta cancelada', 'info');
            // Limpa do Firestore tambem
            if (db && this.currentUserId) {
                db.collection('users').doc(this.currentUserId).set({
                    meta: null, metaStartDate: null, metaGoalReached: false
                }, { merge: true }).catch(e => console.error('Erro ao limpar meta no Firestore:', e));
            }
        };

        // Salva meta mensal no Firestore para sincronizar entre dispositivos
        EvolutionApp.prototype.syncMetaToFirestore = async function() {
            if (!db || !this.currentUserId) return;
            try {
                await db.collection('users').doc(this.currentUserId).set({
                    meta: this.metaMensal,
                    metaStartDate: this.metaStartDate ? this.metaStartDate.toISOString() : null,
                    metaGoalReached: this.metaGoalReached || false
                }, { merge: true });
            } catch (e) {
                console.error('Erro ao sincronizar meta no Firestore:', e);
            }
        };

        // Carrega meta do Firestore como fallback quando localStorage esta vazio (outro navegador/dispositivo)
        EvolutionApp.prototype.loadMetaFromFirestore = async function() {
            if (!db || !this.currentUserId) return;
            // So busca do Firestore se localStorage nao tem meta
            const localMeta = safeStorage.getItem(`evo_meta_${this.currentUserId}`);
            if (localMeta) return; // localStorage tem prioridade
            try {
                const doc = await db.collection('users').doc(this.currentUserId).get();
                if (!doc.exists) return;
                const data = doc.data();
                if (!data.meta || data.meta <= 0) return;
                // Popula a meta com os dados do Firestore
                this.metaMensal = parseInt(data.meta) || 0;
                this.metaStartDate = data.metaStartDate ? new Date(data.metaStartDate) : null;
                this.metaGoalReached = data.metaGoalReached || false;
                // Sincroniza no localStorage para proximas cargas
                safeStorage.setItem(`evo_meta_${this.currentUserId}`, this.metaMensal);
                if (this.metaStartDate) safeStorage.setItem(`evo_meta_start_${this.currentUserId}`, this.metaStartDate.toISOString());
                safeStorage.setItem(`evo_meta_reached_${this.currentUserId}`, this.metaGoalReached ? 'true' : 'false');
                this.renderMetaCard();
                this.updateMetaProgress(false);
            } catch (e) {
                console.error('Erro ao carregar meta do Firestore:', e);
            }
        };

        EvolutionApp.prototype.formatMetaInput = function(input) {
            const digits = input.value.replace(/[^\d]/g, '');
            if (!digits) {
                input.value = '';
                return;
            }
            const cents = parseInt(digits, 10);
            input.value = (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        };

        EvolutionApp.prototype.triggerGoalCelebration = function() {
            // Confetes visuais
            const container = document.getElementById('goalCelebrationContainer');
            container.innerHTML = '<div class="goal-celebration" id="celebrationOverlay"></div>';
            const overlay = document.getElementById('celebrationOverlay');
            const colors = ['#2563eb', '#00d9a6', '#d4af37', '#ef4444', '#1e3a8a', '#ffb800'];

            for (let i = 0; i < 100; i++) {
                const firework = document.createElement('div');
                firework.className = 'firework';
                firework.style.background = colors[Math.floor(Math.random() * colors.length)];
                firework.style.left = Math.random() * 100 + '%';
                firework.style.top = Math.random() * 100 + '%';
                const angle = Math.random() * Math.PI * 2;
                const distance = 100 + Math.random() * 300;
                firework.style.setProperty('--fx', `${Math.cos(angle) * distance}px`);
                firework.style.setProperty('--fy', `${Math.sin(angle) * distance}px`);
                const fwDelay = Math.random() * 0.5;
                firework.style.animationDelay = fwDelay + 's';
                overlay.appendChild(firework);
                // v8.3: movido por rAF (sobrevive ao Modo de Pouca Energia do iPhone)
                if (window.EvoRaf) window.EvoRaf.play(firework, {
                    duration: 2500, delay: fwDelay * 1000, easing: 'ease-out',
                    frames: [
                        { at: 0, x: 0, y: 0, s: 1, o: 1 },
                        { at: 1, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, s: 0, o: 0 }
                    ]
                });
            }
            setTimeout(() => { if (container) container.innerHTML = ''; }, 3000);

            // Modal de celebracao (persistente - requer clique do usuario)
            const msg = GOAL_MESSAGES[Math.floor(Math.random() * GOAL_MESSAGES.length)];
            const existing = document.getElementById('goalModalOverlay');
            if (existing) existing.remove();

            const modal = document.createElement('div');
            modal.id = 'goalModalOverlay';
            modal.style.cssText = `
                position: fixed; inset: 0; z-index: 200000;
                display: flex; align-items: center; justify-content: center;
                background: rgba(0,0,0,0.6); backdrop-filter: blur(6px);
                animation: goalBgIn 0.4s ease forwards;
            `;
            modal.innerHTML = `
                <div style="
                    background: var(--glass); backdrop-filter: blur(24px);
                    border: 2px solid var(--success); border-radius: 28px;
                    padding: 44px 48px; text-align: center; max-width: 340px; width: 90%;
                    box-shadow: 0 0 80px rgba(0,217,166,0.5), 0 20px 60px rgba(0,0,0,0.5);
                    animation: goalCardIn 0.5s cubic-bezier(0.34,1.56,0.64,1) forwards;
                ">
                    <div style="font-size: 4rem; margin-bottom: 16px; animation: goalIconSpin 0.6s ease 0.2s both;">🏆</div>
                    <h2 style="
                        font-size: 1.6rem; font-weight: 800; margin-bottom: 12px;
                        background: var(--gradient-success); -webkit-background-clip: text; -webkit-text-fill-color: transparent;
                        letter-spacing: 1px;
                    ">${msg.title}</h2>
                    <p style="font-size: 1rem; color: var(--text); font-weight: 500; line-height: 1.5; margin-bottom: 28px; opacity: 0.9;">${msg.message}</p>
                    <div style="background: rgba(0,217,166,0.1); border: 1px solid rgba(0,217,166,0.3); border-radius: 12px; padding: 12px 16px; margin-bottom: 24px; font-size: 0.8rem; color: var(--success); font-weight: 700; letter-spacing: 0.5px;">
                        ✅ META 100% ATINGIDA
                    </div>
                    <button onclick="document.getElementById('goalModalOverlay').remove()" style="
                        background: var(--gradient-success); color: white; border: none;
                        padding: 14px 40px; border-radius: 14px; font-size: 1rem; font-weight: 800;
                        cursor: pointer; width: 100%; font-family: inherit;
                        box-shadow: 0 4px 20px rgba(0,217,166,0.4);
                        letter-spacing: 0.5px;
                    ">🎉 Continuar</button>
                </div>
            `;
            document.body.appendChild(modal);
        };

        EvolutionApp.prototype.triggerPaymentAnimation = function(amount) {
            const emojis = ['💰', '🤑', '💵', '💲', '🪙'];
            for (let i = 0; i < 30; i++) {
                const particle = document.createElement('div');
                particle.className = 'money-particle';
                particle.textContent = emojis[Math.floor(Math.random() * emojis.length)];
                particle.style.left = (window.innerWidth / 2) + 'px';
                particle.style.top = (window.innerHeight / 2) + 'px';
                particle.style.setProperty('--tx', `${(Math.random() - 0.5) * window.innerWidth * 1.2}px`);
                particle.style.setProperty('--ty', `${(Math.random() - 1) * window.innerHeight * 0.8}px`);
                particle.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
                document.body.appendChild(particle);
                // v8.3: movido por rAF (sobrevive ao Modo de Pouca Energia do iPhone)
                if (window.EvoRaf) window.EvoRaf.play(particle, {
                    duration: 1000, easing: 'ease-out',
                    frames: [
                        { at: 0,   x: 0, y: 0, s: 0.5, r: 0, o: 0 },
                        { at: 0.1, x: 0, y: 0, s: 1, r: 0, o: 1 },
                        { at: 1,   x: parseFloat(particle.style.getPropertyValue('--tx')) || 0, y: parseFloat(particle.style.getPropertyValue('--ty')) || 0, s: 1.2, r: parseFloat(particle.style.getPropertyValue('--rot')) || 0, o: 0 }
                    ]
                });
                setTimeout(() => particle.remove(), 1000);
            }

            const floatEl = document.createElement('div');
            floatEl.className = 'payment-float-value';
            floatEl.textContent = `+ ${this.formatMoney(amount)}`;
            floatEl.style.left = '50%';
            floatEl.style.top = '50%';
            document.body.appendChild(floatEl);
            if (window.EvoRaf) window.EvoRaf.play(floatEl, window.EvoRaf.FLOAT_UP); // v8.3
            setTimeout(() => floatEl.remove(), 1500);
        };

        // ============================================
        // GRAFICO
        // ============================================
        // Domingo 00:00 da semana-calendario a que a data pertence (fuso de Manaus).
        EvolutionApp.prototype.getWeekStart = function(date) {
            const base = new Date(date.getTime());
            base.setHours(0, 0, 0, 0);
            base.setDate(base.getDate() - base.getDay());
            return base;
        };

        // Soma o bruto (em centavos) de cada dia de uma semana-calendario completa,
        // de domingo 00:00 a sabado 23:59:59. Dias sem producao entram como zero,
        // mantendo os sete dias alinhados entre as duas semanas.
        EvolutionApp.prototype.getWeekSeries = function(weekStart, entries) {
            const pts = [];
            let total = 0;
            const labels = [];
            for (let i = 0; i < 7; i++) {
                const d = new Date(weekStart.getTime());
                d.setDate(weekStart.getDate() + i);
                // FIX 15: formatDateManaus evita o desvio de timezone do toISOString
                const ds = formatDateManaus(d);
                const v = entries.filter(e => e.data === ds).reduce((s, e) => s + (Number(e.bruto) || 0), 0);
                total += v;
                pts.push({ val: v / 100, dateStr: ds });
                labels.push(String(d.getDate()).padStart(2, '0'));
            }
            return { pts, total, labels };
        };

        EvolutionApp.prototype.renderChart = function() {
            const svg = document.getElementById('evolutionChart');
            if (!svg) return;

            const days = 7;
            const today = getManausDate();
            // Semanas-calendario completas (domingo 00:00 -> sabado 23:59:59), nao
            // mais uma janela movel de 7 dias.
            const currWeekStart = this.getWeekStart(today);
            const prevWeekStart = new Date(currWeekStart.getTime());
            prevWeekStart.setDate(currWeekStart.getDate() - 7);

            // FIX 12: usa o mesmo recorte do dashboard/historico (nao-VIP: 15 dias)
            const visible = this.getVisibleEntries();

            const curr = this.getWeekSeries(currWeekStart, visible);
            const prev = this.getWeekSeries(prevWeekStart, visible);
            const cPts = curr.pts, cTot = curr.total;
            const pPts = prev.pts, pTot = prev.total;

            document.getElementById('chartTotalCurr').textContent = this.formatMoney(cTot);
            document.getElementById('chartTotalPrev').textContent = this.formatMoney(pTot);

            // Rotulos: apenas os dias da semana, na mesma ordem das duas series.
            const labelsEl = document.getElementById('chartDayLabels');
            if (labelsEl) {
                const names = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
                labelsEl.innerHTML = names.map(n => `<span class="chart-day-label">${n}</span>`).join('');
            }
            // Datas de inicio e fim de cada semana-calendario, fora do eixo.
            const rangeEl = document.getElementById('chartWeekRange');
            if (rangeEl) {
                const fmt = (ds) => { const [y, m, d] = ds.split('-'); return `${d}/${m}`; };
                rangeEl.textContent = `Semana atual ${fmt(cPts[0].dateStr)}–${fmt(cPts[6].dateStr)} · anterior ${fmt(pPts[0].dateStr)}–${fmt(pPts[6].dateStr)}`;
            }

            let g = 0;
            if (pTot > 0) g = ((cTot - pTot) / pTot) * 100;
            else if (cTot > 0) g = 100;

            const gEl = document.getElementById('chartGrowth');
            gEl.textContent = (g > 0 ? '+' : '') + Math.round(g) + '%';
            gEl.className = 'chart-growth ' + (g >= 0 ? 'positive' : 'negative');

            const w = 300, h = 160, p = 10;
            const vals = [...cPts.map(p => p.val), ...pPts.map(p => p.val)];
            const max = Math.max(...vals, 10);

            const calc = (pts) => pts.map((pt, i) => ({
                x: days <= 1 ? w / 2 : (i / (days - 1)) * (w - 2 * p) + p,
                y: h - p - ((pt.val / max) * (h - 2 * p))
            }));

            const cP = calc(cPts), pP = calc(pPts);

            const path = (pts) => {
                let d = `M ${pts[0].x} ${pts[0].y}`;
                for (let i = 0; i < pts.length - 1; i++) {
                    const p1 = pts[i], p2 = pts[i + 1];
                    d += ` C ${p1.x + (p2.x - p1.x) / 3} ${p1.y}, ${p2.x - (p2.x - p1.x) / 3} ${p2.y}, ${p2.x} ${p2.y}`;
                }
                return d;
            };

            const cL = path(cP), pL = path(pP);

            const weekColor = g >= 0 ? 'var(--success)' : 'var(--danger)';
            const weekColorHex = g >= 0 ? '#00d9a6' : '#ef4444';

            document.getElementById('chartTotalCurr').style.color = weekColor;

            let html = `<defs><linearGradient id="gradChart" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" style="stop-color:${weekColorHex};stop-opacity:0.4"/><stop offset="100%" style="stop-color:${weekColorHex};stop-opacity:0"/></linearGradient></defs>`;
            html += `<path class="chart-area-path" d="${cL} L ${cP[cP.length - 1].x} ${h - p} L ${cP[0].x} ${h - p} Z"/>`;
            html += `<path class="chart-line-prev" d="${pL}"/>`;
            html += `<path class="chart-line-path" d="${cL}" style="stroke:${weekColor};filter:drop-shadow(0 0 8px ${weekColorHex})"/>`;
            cP.forEach(pt => html += `<circle class="chart-point" cx="${pt.x}" cy="${pt.y}" r="4" style="stroke:${weekColor}"/>`);

            svg.innerHTML = html;
        };
