import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";

// Estado global da visualização da conciliação OFX
const viewState = {
    data: null,
    currentFilterStatus: 'all',
    currentTypeFilter: 'all',
    searchTerm: '',
    selectedIds: new Set(),
    expandedMultiIds: new Set()
};

// Variáveis de controle de modais ativos
let currentAjuste = null;
let currentVincItem = null;
let currentVincSelectedTitle = null;
let currentMultiItem = null;
let multiSelectedMap = new Map();
let openTitlesCache = { pagar: [], receber: [] };

// Estados de paginação (10 registros por página)
const vincPaginationState = {
    page: 1,
    pageSize: 10,
    allTitles: [],
    filteredTitles: []
};

const multiPaginationState = {
    page: 1,
    pageSize: 10,
    allTitles: [],
    filteredTitles: []
};

function formatarMoeda(val) {
    if (val === null || val === undefined || isNaN(val)) return 'R$ 0,00';
    const num = parseFloat(val);
    const abs = Math.abs(num);
    const formatted = abs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (num < 0 ? '- R$ ' : 'R$ ') + formatted;
}

function formatarData(dataStr) {
    if (!dataStr) return '-';
    const partes = dataStr.split('-');
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataStr;
}

/**
 * Carrega as contas bancárias ativas da empresa e inicializa Select2 com busca por texto
 */
async function carregarContasBancariasEmpresa() {
    try {
        const select = $('#ofxContaSelect');
        const response = await api_get('/contas_movimento/', {
            ativa: 'S',
            tipo_conta: 'B',
            limit: -1
        });

        const contas = response.data || [];
        select.empty();
        select.append('<option value="">Detectar automaticamente pelo extrato</option>');

        contas.forEach(conta => {
            const codigo = conta.codigo || conta.CODIGO;
            const nome = conta.nome || conta.NOME || 'Conta Bancária';
            const banco = conta.banco || conta.BANCO || '';
            const agencia = conta.agencia || conta.AGENCIA || '';
            const numConta = conta.conta || conta.CONTA || '';
            const titular = conta.titular || conta.TITULAR || '';

            let detalhes = [];
            if (banco) detalhes.push(`Banco: ${banco}`);
            if (agencia) detalhes.push(`Ag: ${agencia}`);
            if (numConta) detalhes.push(`CC: ${numConta}`);
            if (titular) detalhes.push(titular);

            const label = detalhes.length > 0 ? `${nome} (${detalhes.join(' | ')})` : nome;
            select.append(`<option value="${codigo}">${label}</option>`);
        });

        if ($.fn.select2) {
            if (select.data('select2')) {
                select.select2('destroy');
            }
            select.select2({
                theme: 'bootstrap4',
                dropdownParent: $('#modalImportarOfx'),
                width: '100%',
                placeholder: 'Digite para buscar uma conta bancária...',
                allowClear: true
            });
        }
    } catch (e) {
        console.warn('Erro ao carregar as contas bancárias da empresa:', e);
    }
}

/**
 * Recalcula totais e contadores dos cards e badges
 */
function atualizarResumos() {
    if (!viewState.data) return;

    const matched = viewState.data.matched || [];
    const partial = viewState.data.partial || [];
    const unmatched = viewState.data.unmatched || [];

    const countMatched = matched.length;
    const totalMatched = matched.reduce((acc, item) => acc + Math.abs(parseFloat(item.rawAmount || item.amount || 0)), 0);

    const countPartial = partial.length;
    const totalPartial = partial.reduce((acc, item) => acc + Math.abs(parseFloat(item.rawAmount || item.amount || 0)), 0);

    const countUnmatched = unmatched.length;
    const totalUnmatched = unmatched.reduce((acc, item) => acc + Math.abs(parseFloat(item.rawAmount || item.amount || 0)), 0);

    const countTotal = countMatched + countPartial + countUnmatched;
    const totalValue = totalMatched + totalPartial + totalUnmatched;

    viewState.data.summary = {
        matched: { count: countMatched, total: totalMatched },
        partial: { count: countPartial, total: totalPartial },
        unmatched: { count: countUnmatched, total: totalUnmatched },
        total: { count: countTotal, total: totalValue }
    };

    // Atualiza KPIs
    $('#ofxCountMatched').text(countMatched);
    $('#ofxTotalMatched').text(formatarMoeda(totalMatched));

    $('#ofxCountPartial').text(countPartial);
    $('#ofxTotalPartial').text(formatarMoeda(totalPartial));

    $('#ofxCountUnmatched').text(countUnmatched);
    $('#ofxTotalUnmatched').text(formatarMoeda(totalUnmatched));

    $('#ofxCountTotal').text(countTotal);
    $('#ofxTotalValue').text(formatarMoeda(totalValue));

    // Atualiza badges das seções
    $('#ofxBadgeMatched').text(countMatched);
    $('#ofxBadgePartial').text(countPartial);
    $('#ofxBadgeUnmatched').text(countUnmatched);
}

/**
 * Renderiza o painel completo da conciliação OFX
 */
function renderizarConciliacao(data) {
    if (!data) return;
    viewState.data = data;

    const extrato = data.extrato || {};

    // 1. Cabeçalho do Extrato
    $('#ofxBankName').text(extrato.conta_nome || 'Extrato Bancário');
    let infoConta = [];
    if (extrato.banco) infoConta.push(`Banco: ${extrato.banco}`);
    if (extrato.agencia) infoConta.push(`Ag: ${extrato.agencia}`);
    if (extrato.conta) infoConta.push(`CC: ${extrato.conta}`);
    $('#ofxBankInfo').html(`<i class="fas fa-university mr-1"></i> ${infoConta.join(' | ') || 'Conta vinculada'}`);
    $('#ofxPeriodo').text(`${formatarData(extrato.data_inicio)} até ${formatarData(extrato.data_final)}`);
    $('#ofxArquivoNome').text(extrato.arquivo || 'Arquivo OFX');

    // 2. Atualizar resumos e tabelas
    atualizarResumos();
    renderizarTabelas();
    atualizarPainelSelecao();
}

/**
 * Renderiza as tabelas de cada status
 */
function renderizarTabelas() {
    if (!viewState.data) return;

    const matched = filtrarItens(viewState.data.matched || []);
    const partial = filtrarItens(viewState.data.partial || []);
    const unmatched = filtrarItens(viewState.data.unmatched || []);

    // 1. Localizados Automaticamente / Corrigidos
    const matchedBody = $('#ofxMatchedBody');
    matchedBody.empty();
    if (matched.length === 0) {
        matchedBody.html('<tr><td colspan="8" class="text-center text-muted py-4">Nenhum lançamento localizado ou corrigido para os filtros selecionados.</td></tr>');
    } else {
        matched.forEach(item => {
            const isSelected = viewState.selectedIds.has(item.bankId.toString());
            const rowClass = isSelected ? 'table-primary' : '';
            const isMulti = item.multi === true && Array.isArray(item.titleList);
            const isExpanded = viewState.expandedMultiIds.has(item.bankId.toString());

            let tituloHtml = '';
            let valorTituloFormatado = '';

            if (isMulti) {
                const totalMulti = item.titleList.reduce((acc, t) => acc + parseFloat(t.amount || 0), 0);
                valorTituloFormatado = formatarMoeda(totalMulti);
                tituloHtml = `
                    <div>
                        <span class="font-weight-bold text-dark">${item.titleList.length} títulos associados</span>
                        <button type="button" class="btn btn-xs btn-outline-info ml-2 btn-toggle-multi-detail" data-id="${item.bankId}">
                            <i class="fas ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} mr-1"></i> ${isExpanded ? 'Ocultar' : 'Ver títulos'}
                        </button>
                    </div>
                `;
            } else {
                valorTituloFormatado = formatarMoeda(item.title ? (item.title.rawAmount || item.title.amount) : item.amount);
                const titleDesc = item.title ? (item.title.desc || 'Título') : 'Lançamento Reconciliado';
                const titlePerson = item.title ? (item.title.person || '') : '';
                const titleDoc = item.title && item.title.doc ? ` • Doc: ${item.title.doc}` : '';
                tituloHtml = `
                    <div class="font-weight-bold text-dark">${titleDesc}</div>
                    <small class="text-muted">${titlePerson}${titleDoc}</small>
                `;
            }

            const tr = `
                <tr class="${rowClass}">
                    <td class="text-center" style="width: 40px;">
                        <input type="checkbox" class="ofx-item-checkbox" data-id="${item.bankId}" ${isSelected ? 'checked' : ''}>
                    </td>
                    <td class="text-nowrap font-weight-bold">${formatarData(item.date)}</td>
                    <td>
                        <div class="font-weight-500">${item.desc}</div>
                        ${item.idRegistro ? `<small class="text-muted font-italic">FITID: ${item.idRegistro}</small>` : ''}
                    </td>
                    <td class="text-right font-mono ${item.amount >= 0 ? 'text-success' : 'text-danger'} font-weight-bold">
                        ${formatarMoeda(item.amount)}
                    </td>
                    <td>${tituloHtml}</td>
                    <td class="text-right font-mono font-weight-bold">${valorTituloFormatado}</td>
                    <td class="text-center">
                        <span class="badge badge-success px-2 py-1">
                            <i class="fas fa-search-dollar mr-1"></i> Localizado
                        </span>
                        ${item.adjusted ? '<span class="badge badge-warning px-2 py-1 ml-1" title="Ajustado com acréscimo/desconto"><i class="fas fa-sliders-h mr-1"></i> Corrigido</span>' : ''}
                    </td>
                    <td class="text-center" style="width: 80px;">
                        <button type="button" class="btn btn-xs btn-outline-danger btn-desvincular-ofx" data-id="${item.bankId}" title="Remover vínculo">
                            <i class="fas fa-unlink"></i>
                        </button>
                    </td>
                </tr>
            `;
            matchedBody.append(tr);

            // Se for múltiplo e estiver expandido, adiciona linha sanfona detalhada
            if (isMulti && isExpanded) {
                const subRows = item.titleList.map(t => `
                    <div class="d-flex justify-content-between align-items-center py-2 px-3 border-bottom small">
                        <div>
                            <span class="badge badge-light border mr-2">${formatarData(t.dueDate)}</span>
                            <strong class="text-dark">${t.desc}</strong>
                            <span class="text-muted ml-2">${t.person || ''} ${t.doc ? ` • ${t.doc}` : ''}</span>
                        </div>
                        <strong class="font-mono text-dark">${formatarMoeda(t.amount)}</strong>
                    </div>
                `).join('');

                matchedBody.append(`
                    <tr class="bg-light">
                        <td colspan="8" class="p-0">
                            <div class="border rounded my-2 mx-3 bg-white shadow-sm">
                                <div class="bg-light px-3 py-1 font-weight-bold small text-muted border-bottom">
                                    <i class="fas fa-layer-group mr-1 text-info"></i> Títulos associados a este lançamento:
                                </div>
                                ${subRows}
                            </div>
                        </td>
                    </tr>
                `);
            }
        });
    }

    // 2. Divergências de Valores
    const partialBody = $('#ofxPartialBody');
    partialBody.empty();
    if (partial.length === 0) {
        partialBody.html('<tr><td colspan="8" class="text-center text-muted py-4">Nenhuma divergência encontrada para os filtros selecionados.</td></tr>');
    } else {
        partial.forEach(item => {
            const isSelected = viewState.selectedIds.has(item.bankId.toString());
            const rowClass = isSelected ? 'table-primary' : '';
            const diff = item.diff || 0;
            const diffClass = diff >= 0 ? 'badge-success' : 'badge-danger';
            const diffSign = diff >= 0 ? '+' : '';

            const tr = `
                <tr class="${rowClass}">
                    <td class="text-center" style="width: 40px;">
                        <input type="checkbox" class="ofx-item-checkbox" data-id="${item.bankId}" ${isSelected ? 'checked' : ''}>
                    </td>
                    <td class="text-nowrap font-weight-bold">${formatarData(item.date)}</td>
                    <td>
                        <div class="font-weight-500">${item.desc}</div>
                        ${item.idRegistro ? `<small class="text-muted font-italic">FITID: ${item.idRegistro}</small>` : ''}
                    </td>
                    <td class="text-right font-mono ${item.amount >= 0 ? 'text-success' : 'text-danger'} font-weight-bold">
                        ${formatarMoeda(item.amount)}
                    </td>
                    <td>
                        <div class="font-weight-bold text-dark">${item.title ? (item.title.desc || 'Título') : 'Título'}</div>
                        <small class="text-muted">${item.title ? (item.title.person || '') : ''} ${item.title && item.title.doc ? ` • Doc: ${item.title.doc}` : ''}</small>
                    </td>
                    <td class="text-right font-mono font-weight-bold">
                        ${formatarMoeda(item.title ? (item.title.rawAmount || item.title.amount) : 0)}
                    </td>
                    <td class="text-right font-mono">
                        <span class="badge ${diffClass} px-2 py-1 font-weight-bold">
                            ${diffSign} ${formatarMoeda(diff)}
                        </span>
                    </td>
                    <td class="text-center" style="width: 140px;">
                        <button type="button" class="btn btn-xs btn-warning font-weight-bold btn-ajustar-ofx mr-1" data-id="${item.bankId}" title="Ajustar divergência de valor">
                            <i class="fas fa-sliders-h mr-1"></i> Ajustar
                        </button>
                        <button type="button" class="btn btn-xs btn-outline-danger btn-desvincular-ofx" data-id="${item.bankId}" title="Remover vínculo">
                            <i class="fas fa-unlink"></i>
                        </button>
                    </td>
                </tr>
            `;
            partialBody.append(tr);
        });
    }

    // 3. Não Identificados
    const unmatchedBody = $('#ofxUnmatchedBody');
    unmatchedBody.empty();
    if (unmatched.length === 0) {
        unmatchedBody.html('<tr><td colspan="6" class="text-center text-muted py-4">Nenhum lançamento não identificado para os filtros selecionados.</td></tr>');
    } else {
        unmatched.forEach(item => {
            const isSelected = viewState.selectedIds.has(item.bankId.toString());
            const rowClass = isSelected ? 'table-primary' : '';
            const isCredito = item.type === 'C' || item.amount >= 0;

            const tr = `
                <tr class="${rowClass}">
                    <td class="text-center" style="width: 40px;">
                        <input type="checkbox" class="ofx-item-checkbox" data-id="${item.bankId}" ${isSelected ? 'checked' : ''}>
                    </td>
                    <td class="text-nowrap font-weight-bold">${formatarData(item.date)}</td>
                    <td>
                        <div class="font-weight-500">${item.desc}</div>
                        ${item.geraContasPagar === 'S' ? '<span class="badge badge-info mr-1"><i class="fas fa-bolt"></i> Sugestão: Contas a Pagar</span>' : ''}
                        ${item.idRegistro ? `<small class="text-muted font-italic">FITID: ${item.idRegistro}</small>` : ''}
                    </td>
                    <td class="text-right font-mono ${isCredito ? 'text-success' : 'text-danger'} font-weight-bold">
                        ${formatarMoeda(item.amount)}
                    </td>
                    <td class="text-center">
                        <span class="badge ${isCredito ? 'badge-success' : 'badge-secondary'} px-2 py-1 font-weight-bold">
                            ${isCredito ? 'Recebimento (C)' : 'Pagamento (D)'}
                        </span>
                    </td>
                    <td class="text-center" style="width: 170px;">
                        <button type="button" class="btn btn-xs btn-primary font-weight-bold mr-1 btn-vincular-ofx" data-id="${item.bankId}" title="Vincular a título existente ou novo">
                            <i class="fas fa-link mr-1"></i> Vincular
                        </button>
                        <button type="button" class="btn btn-xs btn-outline-info font-weight-bold btn-multiplo-ofx" data-id="${item.bankId}" title="Associar a múltiplos títulos">
                            <i class="fas fa-layer-group mr-1"></i> Múltiplos
                        </button>
                    </td>
                </tr>
            `;
            unmatchedBody.append(tr);
        });
    }

    aplicarVisibilidadeSecoes();
}

function filtrarItens(lista) {
    return lista.filter(item => {
        if (viewState.currentTypeFilter === 'credit') {
            if (item.type !== 'C' && item.amount < 0) return false;
        } else if (viewState.currentTypeFilter === 'debit') {
            if (item.type !== 'D' && item.amount >= 0) return false;
        }

        if (viewState.searchTerm) {
            const term = viewState.searchTerm.toLowerCase();
            const desc = (item.desc || '').toLowerCase();
            const fitid = (item.idRegistro || '').toLowerCase();
            const person = (item.title && item.title.person ? item.title.person : '').toLowerCase();
            const doc = (item.title && item.title.doc ? item.title.doc : '').toLowerCase();

            if (!desc.includes(term) && !fitid.includes(term) && !person.includes(term) && !doc.includes(term)) {
                return false;
            }
        }

        return true;
    });
}

function aplicarVisibilidadeSecoes() {
    const secMatched = $('#section-ofx-matched');
    const secPartial = $('#section-ofx-partial');
    const secUnmatched = $('#section-ofx-unmatched');

    $('.ofx-card-filter').removeClass('active-filter');

    if (viewState.currentFilterStatus === 'matched') {
        secMatched.slideDown(150);
        secPartial.slideUp(150);
        secUnmatched.slideUp(150);
        $('#card-ofx-matched').addClass('active-filter');
    } else if (viewState.currentFilterStatus === 'partial') {
        secMatched.slideUp(150);
        secPartial.slideDown(150);
        secUnmatched.slideUp(150);
        $('#card-ofx-partial').addClass('active-filter');
    } else if (viewState.currentFilterStatus === 'unmatched') {
        secMatched.slideUp(150);
        secPartial.slideUp(150);
        secUnmatched.slideDown(150);
        $('#card-ofx-unmatched').addClass('active-filter');
    } else {
        secMatched.slideDown(150);
        secPartial.slideDown(150);
        secUnmatched.slideDown(150);
        $('#card-ofx-total').addClass('active-filter');
    }
}

/**
 * Atualiza o painel inferior flutuante de ações em lote
 */
function atualizarPainelSelecao() {
    const panel = $('#multiSelectPanel');
    const count = viewState.selectedIds.size;

    if (count > 0) {
        panel.fadeIn(200);
        $('#selectedCount').text(count);

        let total = 0;
        const allItems = [
            ...(viewState.data.matched || []),
            ...(viewState.data.partial || []),
            ...(viewState.data.unmatched || [])
        ];

        allItems.forEach(item => {
            if (viewState.selectedIds.has(item.bankId.toString())) {
                total += Math.abs(parseFloat(item.rawAmount || item.amount || 0));
            }
        });

        $('#selectedTotal').text(formatarMoeda(total));
    } else {
        panel.fadeOut(200);
    }
}

// =========================================================================
// FUNÇÃO: DESVINCULAR LANÇAMENTO (REMOÇÃO DE VÍNCULO)
// =========================================================================
function desvincular(bankId) {
    if (!viewState.data) return;

    const idStr = bankId.toString();
    let itemEncontrado = null;

    // Procura em matched
    const idxMatched = (viewState.data.matched || []).findIndex(m => m.bankId.toString() === idStr);
    if (idxMatched !== -1) {
        itemEncontrado = viewState.data.matched.splice(idxMatched, 1)[0];
    } else {
        // Procura em partial
        const idxPartial = (viewState.data.partial || []).findIndex(m => m.bankId.toString() === idStr);
        if (idxPartial !== -1) {
            itemEncontrado = viewState.data.partial.splice(idxPartial, 1)[0];
        }
    }

    if (itemEncontrado) {
        // Cria item não identificado restaurando os dados da transação bancária
        const unmatchedItem = {
            bankId: itemEncontrado.bankId,
            idRegistro: itemEncontrado.idRegistro,
            date: itemEncontrado.date,
            desc: itemEncontrado.desc,
            amount: itemEncontrado.amount,
            rawAmount: itemEncontrado.rawAmount,
            type: itemEncontrado.type,
            tipoTextoId: itemEncontrado.tipoTextoId || null,
            geraContasPagar: itemEncontrado.geraContasPagar || null,
            status: 'unmatched'
        };

        viewState.data.unmatched = viewState.data.unmatched || [];
        viewState.data.unmatched.push(unmatchedItem);
        viewState.selectedIds.delete(idStr);

        atualizarResumos();
        renderizarTabelas();
        atualizarPainelSelecao();
        Swal.fire('Vínculo Removido', 'O vínculo foi removido com sucesso. O lançamento retornou para Não Identificados.', 'success');
    }
}

// =========================================================================
// MODAL: AJUSTE DE VALORES (DESCONTO, JUROS, MULTA, OBSERVAÇÃO)
// =========================================================================
function openAjuste(bankId) {
    if (!viewState.data) return;

    const idStr = bankId.toString();
    const item = (viewState.data.partial || []).find(m => m.bankId.toString() === idStr) ||
                 (viewState.data.matched || []).find(m => m.bankId.toString() === idStr);

    if (!item || !item.title) {
        Swal.fire('Aviso', 'Título vinculado não encontrado para ajuste.', 'warning');
        return;
    }

    const bankAmount = Math.abs(parseFloat(item.rawAmount || item.amount || 0));
    const titleAmount = Math.abs(parseFloat(item.title.rawAmount || item.title.amount || 0));

    currentAjuste = {
        bankId: item.bankId,
        item: item,
        bankAmount: bankAmount,
        titleAmount: titleAmount,
        isCredito: item.type === 'C' || item.amount >= 0
    };

    $('#ajusteDescBanco').text(item.desc);
    $('#ajusteValorBanco').text(formatarMoeda(bankAmount));
    $('#ajusteTitulo').text(`${item.title.desc} (${item.title.person || ''})`);
    $('#ajusteValorTitulo').text(formatarMoeda(titleAmount));

    $('#ajusteDesconto').val('0.00');
    $('#ajusteJuros').val('0.00');
    $('#ajusteMulta').val('0.00');
    $('#ajusteObs').val(item.title.ajuste ? (item.title.ajuste.obs || '') : '');

    // Sugestão automática inteligente baseada na diferença
    const diff = bankAmount - titleAmount;
    if (diff < 0) {
        $('#ajusteDesconto').val(Math.abs(diff).toFixed(2));
    } else if (diff > 0) {
        $('#ajusteJuros').val(diff.toFixed(2));
    }

    calcularAjuste();
    $('#modalAjuste').modal('show');
}

function calcularAjuste() {
    if (!currentAjuste) return;

    const desconto = parseFloat($('#ajusteDesconto').val()) || 0;
    const juros = parseFloat($('#ajusteJuros').val()) || 0;
    const multa = parseFloat($('#ajusteMulta').val()) || 0;

    const ajustado = currentAjuste.titleAmount - desconto + juros + multa;
    const diff = Math.abs(ajustado - currentAjuste.bankAmount);

    $('#sumOriginal').text(formatarMoeda(currentAjuste.titleAmount));
    $('#sumDesconto').text(formatarMoeda(desconto));
    $('#sumJuros').text(formatarMoeda(juros));
    $('#sumMulta').text(formatarMoeda(multa));
    $('#sumAjustado').text(formatarMoeda(ajustado));
    $('#sumBanco').text(formatarMoeda(currentAjuste.bankAmount));
    $('#sumDiff').text(formatarMoeda(diff));

    const alertBox = $('#sumDiffAlert');
    if (diff < 0.01) {
        alertBox.removeClass('alert-warning alert-danger').addClass('alert-success');
        $('#sumDiffText').html('<i class="fas fa-check-circle mr-1"></i> Valores Reconciliados (100%)');
        $('#sumDiff').text('R$ 0,00');
    } else {
        alertBox.removeClass('alert-success').addClass('alert-warning');
        $('#sumDiffText').html('<i class="fas fa-exclamation-triangle mr-1"></i> Diferença Restante');
    }
}

function salvarAjuste() {
    if (!currentAjuste || !viewState.data) return;

    const desconto = parseFloat($('#ajusteDesconto').val()) || 0;
    const juros = parseFloat($('#ajusteJuros').val()) || 0;
    const multa = parseFloat($('#ajusteMulta').val()) || 0;
    const obs = $('#ajusteObs').val() || '';
    const valorAjustado = currentAjuste.titleAmount - desconto + juros + multa;

    const idStr = currentAjuste.bankId.toString();

    const idxPartial = (viewState.data.partial || []).findIndex(m => m.bankId.toString() === idStr);
    let item;
    if (idxPartial !== -1) {
        item = viewState.data.partial.splice(idxPartial, 1)[0];
        viewState.data.matched = viewState.data.matched || [];
        viewState.data.matched.push(item);
    } else {
        item = (viewState.data.matched || []).find(m => m.bankId.toString() === idStr);
    }

    if (item) {
        item.status = 'matched';
        item.adjusted = true;
        item.diff = 0;
        item.title.ajuste = {
            desconto,
            juros,
            multa,
            obs,
            valorAjustado
        };
        item.title.rawAmount = valorAjustado;
        item.title.amount = currentAjuste.isCredito ? valorAjustado : -valorAjustado;
    }

    $('#modalAjuste').modal('hide');
    atualizarResumos();
    renderizarTabelas();
    Swal.fire('Ajuste Concluído', 'Ajuste salvo com sucesso! O lançamento foi atualizado no bloco de Localizados/Corrigidos.', 'success');
}

// =========================================================================
// RENDERIZADOR AUXILIAR DE BARRA DE PAGINAÇÃO
// =========================================================================
function renderPaginationNav(containerId, currentPage, totalPages, clickClass) {
    const nav = $(containerId);
    nav.empty();
    if (totalPages <= 1) return;

    // Botão Anterior
    const prevDisabled = currentPage === 1 ? 'disabled' : '';
    nav.append(`
        <li class="page-item ${prevDisabled}">
            <a class="page-link ${clickClass}" href="javascript:void(0)" data-page="${currentPage - 1}" aria-label="Anterior">
                &laquo;
            </a>
        </li>
    `);

    // Janela de páginas
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + 4);
    if (endPage - startPage < 4) {
        startPage = Math.max(1, endPage - 4);
    }

    if (startPage > 1) {
        nav.append(`<li class="page-item"><a class="page-link ${clickClass}" href="javascript:void(0)" data-page="1">1</a></li>`);
        if (startPage > 2) {
            nav.append(`<li class="page-item disabled"><span class="page-link">...</span></li>`);
        }
    }

    for (let p = startPage; p <= endPage; p++) {
        const activeClass = p === currentPage ? 'active' : '';
        nav.append(`
            <li class="page-item ${activeClass}">
                <a class="page-link ${clickClass}" href="javascript:void(0)" data-page="${p}">${p}</a>
            </li>
        `);
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            nav.append(`<li class="page-item disabled"><span class="page-link">...</span></li>`);
        }
        nav.append(`<li class="page-item"><a class="page-link ${clickClass}" href="javascript:void(0)" data-page="${totalPages}">${totalPages}</a></li>`);
    }

    // Botão Próximo
    const nextDisabled = currentPage === totalPages ? 'disabled' : '';
    nav.append(`
        <li class="page-item ${nextDisabled}">
            <a class="page-link ${clickClass}" href="javascript:void(0)" data-page="${currentPage + 1}" aria-label="Próximo">
                &raquo;
            </a>
        </li>
    `);
}

// =========================================================================
// MODAL: VINCULAR LANÇAMENTO INDIVIDUAL (COM PAGINAÇÃO 10 REGISTROS)
// =========================================================================
async function openVincular(bankId) {
    if (!viewState.data) return;

    const idStr = bankId.toString();
    const item = (viewState.data.unmatched || []).find(m => m.bankId.toString() === idStr);
    if (!item) return;

    currentVincItem = item;
    currentVincSelectedTitle = null;

    const isCredito = item.type === 'C' || item.amount >= 0;
    const bankAmount = Math.abs(parseFloat(item.rawAmount || item.amount || 0));

    $('#vincDescBanco').text(item.desc);
    $('#vincData').text(formatarData(item.date));
    $('#vincValor').text(formatarMoeda(item.amount));

    // Pré-preenchimento da aba "Criar Novo Título Rápido"
    $('#novoTipo').val(isCredito ? 'receber' : 'pagar');
    $('#novoVencimento').val(item.date || new Date().toISOString().substring(0, 10));
    $('#novoValor').val(bankAmount.toFixed(2));
    $('#novoHistorico').val(item.desc);
    $('#novoDocumento').val(item.idRegistro || '');
    $('#novoPessoa').val('');
    $('#novoObs').val('');

    // Reseta filtros e resultados da busca
    $('#vincBuscaInput').val('');
    $('#vincPreviewBox').hide();
    $('#tab-vinc-existente').tab('show');

    vincPaginationState.page = 1;
    vincPaginationState.allTitles = [];
    vincPaginationState.filteredTitles = [];

    $('#modalVincular').modal('show');
    await buscarTitulosVinc();
}

async function buscarTitulosVinc() {
    if (!currentVincItem) return;

    const tbody = $('#vincResultadosBody');
    tbody.html('<tr><td colspan="6" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Buscando títulos disponíveis na base...</td></tr>');
    $('#vincPaginationContainer').attr('style', 'display: none !important;');

    const isCredito = currentVincItem.type === 'C' || currentVincItem.amount >= 0;
    const tipo = isCredito ? 'receber' : 'pagar';
    const termo = $('#vincBuscaInput').val() || '';

    try {
        const response = await api_get('/conciliacoes/ofx/titulos_abertos', {
            tipo: tipo,
            busca: termo,
            limit: 500
        });

        const titulos = response.titulos || [];
        vincPaginationState.allTitles = titulos;
        vincPaginationState.filteredTitles = titulos;
        vincPaginationState.page = 1;

        openTitlesCache[tipo] = titulos;
        renderVincPage();
    } catch (e) {
        tbody.html('<tr><td colspan="6" class="text-center text-danger py-4">Erro ao buscar títulos no banco de dados.</td></tr>');
    }
}

function renderVincPage() {
    const tbody = $('#vincResultadosBody');
    const totalRecords = vincPaginationState.filteredTitles.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / vincPaginationState.pageSize));

    if (vincPaginationState.page > totalPages) vincPaginationState.page = totalPages;
    if (vincPaginationState.page < 1) vincPaginationState.page = 1;

    const page = vincPaginationState.page;
    const pageSize = vincPaginationState.pageSize;
    const startIndex = (page - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalRecords);
    const pageItems = vincPaginationState.filteredTitles.slice(startIndex, endIndex);

    tbody.empty();

    if (totalRecords === 0) {
        tbody.html('<tr><td colspan="6" class="text-center text-muted py-4">Nenhum título localizado com os filtros informados.</td></tr>');
        $('#vincPaginationContainer').attr('style', 'display: none !important;');
        return;
    }

    pageItems.forEach(t => {
        const isSelected = currentVincSelectedTitle && currentVincSelectedTitle.CODIGO.toString() === t.CODIGO.toString();
        const tr = `
            <tr class="vinc-title-row ${isSelected ? 'table-primary font-weight-bold' : ''}" style="cursor: pointer;" data-id="${t.CODIGO}">
                <td class="text-center" style="width: 35px;">
                    <input type="radio" name="vincTitleRadio" value="${t.CODIGO}" class="vinc-radio" ${isSelected ? 'checked' : ''}>
                </td>
                <td class="text-nowrap" style="width: 95px;">${t.VENCIMENTO_FMT || formatarData(t.VENCIMENTO)}</td>
                <td class="font-weight-500">${t.HISTORICO || t.DOCUMENTO || `Título #${t.CODIGO}`}</td>
                <td class="text-truncate" style="max-width: 180px;" title="${t.PESSOA || '-'}">${t.PESSOA || '-'}</td>
                <td style="width: 110px;">${t.DOCUMENTO || '-'}</td>
                <td class="text-right font-mono font-weight-bold text-nowrap" style="width: 100px;">${formatarMoeda(t.VALOR)}</td>
            </tr>
        `;
        tbody.append(tr);
    });

    $('#vincPaginationContainer').attr('style', 'display: flex !important;');
    $('#vincPaginationInfo').text(`Exibindo ${startIndex + 1} a ${endIndex} de ${totalRecords} títulos (Página ${page} de ${totalPages})`);
    renderPaginationNav('#vincPaginationNav', page, totalPages, 'vinc-page-btn');
}

function selecionarTituloVinc(tituloId) {
    const isCredito = currentVincItem.type === 'C' || currentVincItem.amount >= 0;
    const tipo = isCredito ? 'receber' : 'pagar';
    const lista = vincPaginationState.allTitles || openTitlesCache[tipo] || [];
    const titulo = lista.find(t => t.CODIGO.toString() === tituloId.toString());

    if (!titulo) return;
    currentVincSelectedTitle = titulo;

    const bankAmount = Math.abs(parseFloat(currentVincItem.rawAmount || currentVincItem.amount || 0));
    const titleAmount = parseFloat(titulo.VALOR);
    const diff = Math.abs(bankAmount - titleAmount);

    const previewBox = $('#vincPreviewBox');
    previewBox.show();

    if (diff < 0.01) {
        previewBox.removeClass('alert-warning alert-danger').addClass('alert-success');
        $('#vincPreviewMsg').html('<i class="fas fa-check-circle mr-1"></i> Correspondência Exata de Valor!');
        $('#vincPreviewSub').text(`${titulo.HISTORICO || titulo.DOCUMENTO} (${formatarMoeda(titleAmount)}) coincide perfeitamente.`);
        $('#vincPreviewDiff').removeClass('badge-warning').addClass('badge-success').text('R$ 0,00');
    } else {
        previewBox.removeClass('alert-success').addClass('alert-warning');
        $('#vincPreviewMsg').html('<i class="fas fa-exclamation-triangle mr-1"></i> Divergência de Valor Detectada');
        $('#vincPreviewSub').text(`Valor do extrato (${formatarMoeda(bankAmount)}) difere do título (${formatarMoeda(titleAmount)}). O lançamento será criado com opção de ajuste.`);
        $('#vincPreviewDiff').removeClass('badge-success').addClass('badge-warning').text(`Diferença: ${formatarMoeda(diff)}`);
    }

    renderVincPage();
}

function confirmarVinculo() {
    if (!currentVincItem || !viewState.data) return;

    const activeTab = $('#vincTabs .nav-link.active').attr('id');
    const isCredito = currentVincItem.type === 'C' || currentVincItem.amount >= 0;
    const bankAmount = Math.abs(parseFloat(currentVincItem.rawAmount || currentVincItem.amount || 0));

    // Remove do unmatched
    const idxUnmatched = (viewState.data.unmatched || []).findIndex(m => m.bankId.toString() === currentVincItem.bankId.toString());
    if (idxUnmatched !== -1) {
        viewState.data.unmatched.splice(idxUnmatched, 1);
    }

    if (activeTab === 'tab-vinc-existente') {
        if (!currentVincSelectedTitle) {
            Swal.fire('Atenção', 'Por favor, selecione um título na lista para vincular.', 'warning');
            return;
        }

        const titleAmount = parseFloat(currentVincSelectedTitle.VALOR);
        const diff = isCredito ? (bankAmount - titleAmount) : (titleAmount - bankAmount);
        const diffAbs = Math.abs(diff);

        const novoVinculo = {
            bankId: currentVincItem.bankId,
            idRegistro: currentVincItem.idRegistro,
            date: currentVincItem.date,
            desc: currentVincItem.desc,
            amount: currentVincItem.amount,
            rawAmount: currentVincItem.rawAmount,
            type: currentVincItem.type,
            title: {
                id: currentVincSelectedTitle.CODIGO,
                desc: currentVincSelectedTitle.HISTORICO || currentVincSelectedTitle.DOCUMENTO || `Título #${currentVincSelectedTitle.CODIGO}`,
                person: currentVincSelectedTitle.PESSOA || '',
                doc: currentVincSelectedTitle.DOCUMENTO || `ID-${currentVincSelectedTitle.CODIGO}`,
                amount: isCredito ? titleAmount : -titleAmount,
                rawAmount: titleAmount,
                dueDate: currentVincSelectedTitle.VENCIMENTO,
                type: currentVincSelectedTitle.TIPO_TITULO
            },
            diff: diff,
            status: diffAbs < 0.01 ? 'matched' : 'partial'
        };

        if (diffAbs < 0.01) {
            viewState.data.matched = viewState.data.matched || [];
            viewState.data.matched.push(novoVinculo);
            Swal.fire('Sucesso', 'Lançamento vinculado e localizado com sucesso!', 'success');
        } else {
            viewState.data.partial = viewState.data.partial || [];
            viewState.data.partial.push(novoVinculo);
            Swal.fire('Atenção aos Valores', 'Lançamento vinculado com divergência. Utilize o botão "Ajustar" para aplicar desconto, juros ou multa.', 'info');
        }
    } else {
        // Criar Novo Título Rápido
        const pessoa = $('#novoPessoa').val().trim() || 'Avulso';
        const historico = $('#novoHistorico').val().trim() || currentVincItem.desc;
        const vencimento = $('#novoVencimento').val() || currentVincItem.date;
        const valor = parseFloat($('#novoValor').val()) || bankAmount;
        const documento = $('#novoDocumento').val().trim() || `OFX-${currentVincItem.bankId}`;
        const tipoTitulo = $('#novoTipo').val();

        const novoVinculo = {
            bankId: currentVincItem.bankId,
            idRegistro: currentVincItem.idRegistro,
            date: currentVincItem.date,
            desc: currentVincItem.desc,
            amount: currentVincItem.amount,
            rawAmount: currentVincItem.rawAmount,
            type: currentVincItem.type,
            title: {
                id: `NEW_${Date.now()}`,
                desc: historico,
                person: pessoa,
                doc: documento,
                amount: isCredito ? valor : -valor,
                rawAmount: valor,
                dueDate: vencimento,
                type: tipoTitulo
            },
            status: 'matched'
        };

        viewState.data.matched = viewState.data.matched || [];
        viewState.data.matched.push(novoVinculo);
        Swal.fire('Sucesso', 'Novo título cadastrado e vinculado com sucesso!', 'success');
    }

    $('#modalVincular').modal('hide');
    atualizarResumos();
    renderizarTabelas();
}

// =========================================================================
// MODAL: ASSOCIAR MÚLTIPLOS TÍTULOS (COM PAGINAÇÃO 10 REGISTROS)
// =========================================================================
async function openMultiplo(bankId) {
    if (!viewState.data) return;

    const idStr = bankId.toString();
    const item = (viewState.data.unmatched || []).find(m => m.bankId.toString() === idStr);
    if (!item) return;

    currentMultiItem = item;
    multiSelectedMap.clear();

    const bankAmount = Math.abs(parseFloat(item.rawAmount || item.amount || 0));

    $('#multiDescBanco').text(`${item.desc} (${formatarData(item.date)})`);
    $('#multiValorBanco').text(formatarMoeda(bankAmount));
    $('#multiSumBanco').text(formatarMoeda(bankAmount));
    $('#multiBuscaInput').val('');

    multiPaginationState.page = 1;
    multiPaginationState.allTitles = [];
    multiPaginationState.filteredTitles = [];

    updateMultiSummary();
    $('#modalMultiplo').modal('show');
    await buscarTitulosMulti();
}

async function buscarTitulosMulti() {
    if (!currentMultiItem) return;

    const tbody = $('#multiResultsBody');
    tbody.html('<tr><td colspan="6" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando títulos em aberto...</td></tr>');
    $('#multiPaginationContainer').attr('style', 'display: none !important;');

    const isCredito = currentMultiItem.type === 'C' || currentMultiItem.amount >= 0;
    const tipo = isCredito ? 'receber' : 'pagar';
    const termo = $('#multiBuscaInput').val() || '';

    try {
        const response = await api_get('/conciliacoes/ofx/titulos_abertos', {
            tipo: tipo,
            busca: termo,
            limit: 500
        });

        const titulos = response.titulos || [];
        multiPaginationState.allTitles = titulos;
        multiPaginationState.filteredTitles = titulos;
        multiPaginationState.page = 1;

        openTitlesCache[tipo] = titulos;
        renderMultiPage();
    } catch (e) {
        tbody.html('<tr><td colspan="6" class="text-center text-danger py-4">Erro ao carregar títulos.</td></tr>');
    }
}

function renderMultiPage() {
    const tbody = $('#multiResultsBody');
    const totalRecords = multiPaginationState.filteredTitles.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / multiPaginationState.pageSize));

    if (multiPaginationState.page > totalPages) multiPaginationState.page = totalPages;
    if (multiPaginationState.page < 1) multiPaginationState.page = 1;

    const page = multiPaginationState.page;
    const pageSize = multiPaginationState.pageSize;
    const startIndex = (page - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalRecords);
    const pageItems = multiPaginationState.filteredTitles.slice(startIndex, endIndex);

    tbody.empty();

    if (totalRecords === 0) {
        tbody.html('<tr><td colspan="6" class="text-center text-muted py-4">Nenhum título disponível localizado com os termos informados.</td></tr>');
        $('#multiPaginationContainer').attr('style', 'display: none !important;');
        return;
    }

    pageItems.forEach(t => {
        const isChecked = multiSelectedMap.has(t.CODIGO.toString());
        const tr = `
            <tr class="multi-row ${isChecked ? 'table-primary font-weight-bold' : ''}" style="cursor: pointer;" data-id="${t.CODIGO}">
                <td class="text-center" style="width: 35px;">
                    <input type="checkbox" class="multi-check" data-id="${t.CODIGO}" ${isChecked ? 'checked' : ''}>
                </td>
                <td class="text-nowrap" style="width: 95px;">${t.VENCIMENTO_FMT || formatarData(t.VENCIMENTO)}</td>
                <td class="font-weight-500">${t.HISTORICO || t.DOCUMENTO || `Título #${t.CODIGO}`}</td>
                <td class="text-truncate" style="max-width: 180px;" title="${t.PESSOA || '-'}">${t.PESSOA || '-'}</td>
                <td style="width: 110px;">${t.DOCUMENTO || '-'}</td>
                <td class="text-right font-mono font-weight-bold text-nowrap" style="width: 100px;">${formatarMoeda(t.VALOR)}</td>
            </tr>
        `;
        tbody.append(tr);
    });

    $('#multiPaginationContainer').attr('style', 'display: flex !important;');
    $('#multiPaginationInfo').text(`Exibindo ${startIndex + 1} a ${endIndex} de ${totalRecords} títulos (Página ${page} de ${totalPages})`);
    renderPaginationNav('#multiPaginationNav', page, totalPages, 'multi-page-btn');
}

function updateMultiSummary() {
    if (!currentMultiItem) return;

    const bankAmount = Math.abs(parseFloat(currentMultiItem.rawAmount || currentMultiItem.amount || 0));
    const qtd = multiSelectedMap.size;
    const sumTitulos = Array.from(multiSelectedMap.values()).reduce((acc, t) => acc + parseFloat(t.VALOR || 0), 0);
    const diff = Math.abs(bankAmount - sumTitulos);

    $('#multiSumTitulos').text(formatarMoeda(sumTitulos));
    $('#multiQtd').text(qtd);

    const diffBox = $('#multiDiffBox');
    if (diff < 0.01 && qtd > 0) {
        diffBox.removeClass('alert-secondary alert-warning alert-danger').addClass('alert-success');
        $('#multiDiffMsg').html('<i class="fas fa-check-circle mr-1"></i> Soma Perfeita!');
        $('#multiDiff').text('R$ 0,00');
    } else {
        diffBox.removeClass('alert-success').addClass('alert-warning');
        $('#multiDiffMsg').html('<i class="fas fa-exclamation-triangle mr-1"></i> Diferença:');
        $('#multiDiff').text(formatarMoeda(diff));
    }
}

function confirmarMultiplo() {
    if (!currentMultiItem || !viewState.data) return;

    if (multiSelectedMap.size === 0) {
        Swal.fire('Atenção', 'Selecione pelo menos um título para associar ao lançamento.', 'warning');
        return;
    }

    const selectedList = Array.from(multiSelectedMap.values());
    const isCredito = currentMultiItem.type === 'C' || currentMultiItem.amount >= 0;
    const bankAmount = Math.abs(parseFloat(currentMultiItem.rawAmount || currentMultiItem.amount || 0));
    const sumTitulos = selectedList.reduce((acc, t) => acc + parseFloat(t.VALOR || 0), 0);
    const diff = Math.abs(bankAmount - sumTitulos);

    // Remove do unmatched
    const idxUnmatched = (viewState.data.unmatched || []).findIndex(m => m.bankId.toString() === currentMultiItem.bankId.toString());
    if (idxUnmatched !== -1) {
        viewState.data.unmatched.splice(idxUnmatched, 1);
    }

    const itemMultiplo = {
        bankId: currentMultiItem.bankId,
        idRegistro: currentMultiItem.idRegistro,
        date: currentMultiItem.date,
        desc: currentMultiItem.desc,
        amount: currentMultiItem.amount,
        rawAmount: currentMultiItem.rawAmount,
        type: currentMultiItem.type,
        multi: true,
        titleList: selectedList.map(t => ({
            id: t.CODIGO,
            desc: t.HISTORICO || t.DOCUMENTO || `Título #${t.CODIGO}`,
            person: t.PESSOA || '',
            doc: t.DOCUMENTO || `ID-${t.CODIGO}`,
            amount: parseFloat(t.VALOR),
            dueDate: t.VENCIMENTO,
            type: t.TIPO_TITULO
        })),
        title: {
            desc: `${selectedList.length} títulos associados`,
            person: selectedList.map(t => t.PESSOA).filter(Boolean).slice(0, 2).join(', ') + (selectedList.length > 2 ? '...' : ''),
            doc: `Múltiplos (${selectedList.length})`,
            amount: isCredito ? sumTitulos : -sumTitulos,
            rawAmount: sumTitulos
        },
        diff: isCredito ? (bankAmount - sumTitulos) : (sumTitulos - bankAmount),
        status: diff < 0.01 ? 'matched' : 'partial'
    };

    if (diff < 0.01) {
        viewState.data.matched = viewState.data.matched || [];
        viewState.data.matched.push(itemMultiplo);
        Swal.fire('Sucesso', `${selectedList.length} títulos associados com sucesso!`, 'success');
    } else {
        viewState.data.partial = viewState.data.partial || [];
        viewState.data.partial.push(itemMultiplo);
        Swal.fire('Atenção aos Valores', `${selectedList.length} títulos associados com divergência de ${formatarMoeda(diff)}.`, 'info');
    }

    $('#modalMultiplo').modal('hide');
    atualizarResumos();
    renderizarTabelas();
}

// =========================================================================
// INICIALIZAÇÃO DA PÁGINA E OUVINTES DE EVENTOS
// =========================================================================
$(document).ready(async function () {
    // 1. Carregar contas bancárias da empresa para o modal
    carregarContasBancariasEmpresa();

    // 2. Verificar se foi passado extrato_id pela URL ou sessionStorage
    const paramId = $('#extratoIdParam').val();
    let carregou = false;

    if (paramId) {
        try {
            const response = await api_get(`/conciliacoes/ofx/${paramId}`);
            if (response && response.success) {
                renderizarConciliacao(response);
                carregou = true;
            }
        } catch (e) {
            console.warn('Erro ao carregar extrato por ID:', e);
        }
    }

    if (!carregou) {
        const stored = sessionStorage.getItem('current_ofx_data');
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                sessionStorage.removeItem('current_ofx_data');
                renderizarConciliacao(parsed);
                carregou = true;
            } catch (e) {}
        }
    }

    // Se ainda não carregou, buscar o extrato mais recente na API
    if (!carregou) {
        try {
            const responseLista = await api_get('/conciliacoes/ofx/lista');
            if (responseLista && responseLista.extratos && responseLista.extratos.length > 0) {
                const ultimoId = responseLista.extratos[0].CODIGO;
                const ultResponse = await api_get(`/conciliacoes/ofx/${ultimoId}`);
                if (ultResponse && ultResponse.success) {
                    renderizarConciliacao(ultResponse);
                    carregou = true;
                }
            }
        } catch (e) {}
    }

    // Se não houver nenhum extrato, abrir modal para importar
    if (!carregou) {
        $('#modalImportarOfx').modal('show');
    }

    // 3. Ouvintes de eventos nos Cards de Resumo (Filtros por status)
    $(document).on('click', '.ofx-card-filter', function () {
        const status = $(this).data('status');
        viewState.currentFilterStatus = status;
        aplicarVisibilidadeSecoes();
    });

    // 4. Filtro por tipo (Crédito / Débito / Todos)
    $('#ofxFilterType').on('change', function () {
        viewState.currentTypeFilter = $(this).val();
        renderizarTabelas();
    });

    // 5. Busca rápida por texto nas tabelas principais
    $('#ofxSearchInput').on('input', function () {
        viewState.searchTerm = $(this).val();
        renderizarTabelas();
    });

    // 6. Checkbox handlers para ações em lote
    $(document).on('change', '.ofx-item-checkbox', function () {
        const id = $(this).data('id').toString();
        if (this.checked) {
            viewState.selectedIds.add(id);
            $(this).closest('tr').addClass('table-primary');
        } else {
            viewState.selectedIds.delete(id);
            $(this).closest('tr').removeClass('table-primary');
        }
        atualizarPainelSelecao();
    });

    $('#checkAllMatched').on('change', function () {
        const checked = this.checked;
        $('#ofxMatchedBody .ofx-item-checkbox').each(function () {
            this.checked = checked;
            const id = $(this).data('id').toString();
            if (checked) viewState.selectedIds.add(id);
            else viewState.selectedIds.delete(id);
        });
        renderizarTabelas();
        atualizarPainelSelecao();
    });

    $('#checkAllPartial').on('change', function () {
        const checked = this.checked;
        $('#ofxPartialBody .ofx-item-checkbox').each(function () {
            this.checked = checked;
            const id = $(this).data('id').toString();
            if (checked) viewState.selectedIds.add(id);
            else viewState.selectedIds.delete(id);
        });
        renderizarTabelas();
        atualizarPainelSelecao();
    });

    $('#checkAllUnmatched').on('change', function () {
        const checked = this.checked;
        $('#ofxUnmatchedBody .ofx-item-checkbox').each(function () {
            this.checked = checked;
            const id = $(this).data('id').toString();
            if (checked) viewState.selectedIds.add(id);
            else viewState.selectedIds.delete(id);
        });
        renderizarTabelas();
        atualizarPainelSelecao();
    });

    // Painel de ações em lote
    $('#btnConfirmSelected').on('click', function () {
        const count = viewState.selectedIds.size;
        Swal.fire('Sucesso', `${count} lançamentos confirmados e reconciliados com sucesso!`, 'success');
        viewState.selectedIds.clear();
        atualizarPainelSelecao();
        renderizarTabelas();
    });

    $('#btnClearSelected').on('click', function () {
        viewState.selectedIds.clear();
        atualizarPainelSelecao();
        renderizarTabelas();
    });

    // Botão Conciliar do bloco Localizados Automaticamente / Corrigidos (reserva de funcionalidade futura)
    $('#btnConciliarBloco').on('click', function () {
        const count = (viewState.data && viewState.data.matched) ? viewState.data.matched.length : 0;
        if (count === 0) {
            Swal.fire('Aviso', 'Não há lançamentos no bloco de Localizados / Corrigidos para conciliar.', 'warning');
            return;
        }
        Swal.fire('Conciliação de Bloco', `Botão Conciliar acionado para ${count} lançamento(s) do bloco. A conciliação efetiva no banco de dados será implementada na próxima etapa.`, 'info');
    });

    // 7. Botão Sanfona para ver detalhes de múltiplos títulos
    $(document).on('click', '.btn-toggle-multi-detail', function (e) {
        e.stopPropagation();
        const id = $(this).data('id').toString();
        if (viewState.expandedMultiIds.has(id)) {
            viewState.expandedMultiIds.delete(id);
        } else {
            viewState.expandedMultiIds.add(id);
        }
        renderizarTabelas();
    });

    // 8. Botão Desvincular
    $(document).on('click', '.btn-desvincular-ofx', function () {
        const id = $(this).data('id');
        desvincular(id);
    });

    // 9. Modal Ajuste
    $(document).on('click', '.btn-ajustar-ofx', function () {
        const id = $(this).data('id');
        openAjuste(id);
    });

    $('#ajusteDesconto, #ajusteJuros, #ajusteMulta').on('input', function () {
        calcularAjuste();
    });

    $('#btnSalvarAjuste').on('click', function () {
        salvarAjuste();
    });

    // 10. Modal Vincular
    $(document).on('click', '.btn-vincular-ofx', function () {
        const id = $(this).data('id');
        openVincular(id);
    });

    $('#btnBuscarTitulosVinc').on('click', function () {
        buscarTitulosVinc();
    });

    $('#vincBuscaInput').on('input', function () {
        const q = $(this).val().toLowerCase().trim();
        if (!q) {
            vincPaginationState.filteredTitles = [...vincPaginationState.allTitles];
        } else {
            vincPaginationState.filteredTitles = vincPaginationState.allTitles.filter(t => {
                const doc = (t.DOCUMENTO || '').toLowerCase();
                const hist = (t.HISTORICO || '').toLowerCase();
                const pessoa = (t.PESSOA || '').toLowerCase();
                const val = (t.VALOR || '').toString();
                return doc.includes(q) || hist.includes(q) || pessoa.includes(q) || val.includes(q);
            });
        }
        vincPaginationState.page = 1;
        renderVincPage();
    });

    $('#vincBuscaInput').on('keyup', function (e) {
        if (e.key === 'Enter') buscarTitulosVinc();
    });

    $(document).on('click', '.vinc-page-btn', function (e) {
        e.preventDefault();
        const p = parseInt($(this).data('page'), 10);
        if (isNaN(p) || p < 1) return;
        vincPaginationState.page = p;
        renderVincPage();
    });

    $(document).on('click', '.vinc-title-row', function (e) {
        if ($(e.target).is('input[type="radio"]')) {
            selecionarTituloVinc($(this).data('id'));
            return;
        }
        const radio = $(this).find('.vinc-radio');
        radio.prop('checked', true);
        const id = $(this).data('id');
        selecionarTituloVinc(id);
    });

    $('#btnConfirmarVinculo').on('click', function () {
        confirmarVinculo();
    });

    // 11. Modal Múltiplos
    $(document).on('click', '.btn-multiplo-ofx', function () {
        const id = $(this).data('id');
        openMultiplo(id);
    });

    $('#btnBuscarTitulosMulti').on('click', function () {
        buscarTitulosMulti();
    });

    $('#multiBuscaInput').on('input', function () {
        const q = $(this).val().toLowerCase().trim();
        if (!q) {
            multiPaginationState.filteredTitles = [...multiPaginationState.allTitles];
        } else {
            multiPaginationState.filteredTitles = multiPaginationState.allTitles.filter(t => {
                const doc = (t.DOCUMENTO || '').toLowerCase();
                const hist = (t.HISTORICO || '').toLowerCase();
                const pessoa = (t.PESSOA || '').toLowerCase();
                const val = (t.VALOR || '').toString();
                return doc.includes(q) || hist.includes(q) || pessoa.includes(q) || val.includes(q);
            });
        }
        multiPaginationState.page = 1;
        renderMultiPage();
    });

    $('#multiBuscaInput').on('keyup', function (e) {
        if (e.key === 'Enter') buscarTitulosMulti();
    });

    $(document).on('click', '.multi-page-btn', function (e) {
        e.preventDefault();
        const p = parseInt($(this).data('page'), 10);
        if (isNaN(p) || p < 1) return;
        multiPaginationState.page = p;
        renderMultiPage();
    });

    $(document).on('change', '.multi-check', function (e) {
        e.stopPropagation();
        const id = $(this).data('id').toString();
        const isCredito = currentMultiItem.type === 'C' || currentMultiItem.amount >= 0;
        const tipo = isCredito ? 'receber' : 'pagar';
        const lista = multiPaginationState.allTitles || openTitlesCache[tipo] || [];
        const titulo = lista.find(t => t.CODIGO.toString() === id);

        if (this.checked && titulo) {
            multiSelectedMap.set(id, titulo);
            $(this).closest('tr').addClass('table-primary');
        } else {
            multiSelectedMap.delete(id);
            $(this).closest('tr').removeClass('table-primary');
        }
        updateMultiSummary();
    });

    $(document).on('click', '.multi-row', function (e) {
        if ($(e.target).is('input[type="checkbox"]')) return;
        const check = $(this).find('.multi-check');
        check.prop('checked', !check.prop('checked')).trigger('change');
    });

    $('#btnConfirmarMultiplo').on('click', function () {
        confirmarMultiplo();
    });

    // 12. Modal de upload no visualizador OFX
    $('#ofxFileInput').on('change', function () {
        const file = this.files[0];
        if (file) {
            $('#ofxFileLabel').text(file.name);
            $('#btnProcessarOfx').prop('disabled', false);
        } else {
            $('#ofxFileLabel').text('Selecione o arquivo .ofx...');
            $('#btnProcessarOfx').prop('disabled', true);
        }
    });

    $('#btnProcessarOfx').on('click', async function () {
        const fileInput = document.getElementById('ofxFileInput');
        if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
            Swal.fire('Atenção', 'Selecione um arquivo OFX válido.', 'warning');
            return;
        }

        const file = fileInput.files[0];
        const contaId = $('#ofxContaSelect').val();

        $('#ofxUploadProgress').show();
        $('#btnProcessarOfx').prop('disabled', true);

        const reader = new FileReader();
        reader.onload = async function (e) {
            try {
                const content = e.target.result;
                const payload = JSON.stringify({
                    filename: file.name,
                    content: content,
                    conta_id: contaId || null
                });

                const response = await api_post('/conciliacoes/importar_ofx', payload);
                if (response && response.success) {
                    $('#modalImportarOfx').modal('hide');
                    Swal.fire('Importação Concluída', `Extrato ${file.name} importado com sucesso!`, 'success');
                    renderizarConciliacao(response);
                    window.history.replaceState({}, '', `${base_url}/financial/conciliations/ofx/${response.extrato.id}`);
                } else {
                    Swal.fire('Erro na Importação', response.message || 'Erro ao importar arquivo OFX.', 'error');
                }
            } catch (err) {
                console.error('Erro ao importar OFX:', err);
                const isDuplicado = err.status === 409 || (err.response && err.response.duplicado);
                if (isDuplicado) {
                    // Reseta o input do arquivo para que o usuário escolha outro arquivo
                    $('#ofxFileInput').val('');
                    $('#ofxFileLabel').text('Selecione o arquivo .ofx...');
                    $('#btnProcessarOfx').prop('disabled', true);

                    Swal.fire({
                        icon: 'warning',
                        title: 'Arquivo OFX Já Importado!',
                        html: `
                            <p class="mb-2">${err.message || 'Este arquivo OFX já foi importado anteriormente no sistema.'}</p>
                            <p class="text-danger font-weight-bold mb-0">Por favor, utilize outro arquivo OFX para continuar.</p>
                        `,
                        confirmButtonText: 'Entendido'
                    });
                } else {
                    Swal.fire('Erro', err.message || 'Erro ao importar arquivo OFX.', 'error');
                }
            } finally {
                $('#ofxUploadProgress').hide();
                $('#btnProcessarOfx').prop('disabled', false);
            }
        };

        reader.readAsText(file, 'ISO-8859-1');
    });

    $('#modalImportarOfx').on('shown.bs.modal', function () {
        carregarContasBancariasEmpresa();
    });
});
