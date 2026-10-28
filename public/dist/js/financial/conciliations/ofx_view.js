import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { gravarApi, avisarErroGravacao } from "./ofx.js";

// Estado global da visualização da conciliação OFX
const viewState = {
    data: null,
    currentFilterStatus: 'all',
    currentTypeFilter: 'all',
    conciliadoFilter: 'all', // 'all', 'nao_conciliado', 'conciliado'
    mostrarBoletos: true,    // true = mostra todos (padrão); false = oculta recebimentos com número de boleto
    searchTerm: '',
    selectedIds: new Set(),
    selectedUnmatchedIds: new Set(),
    expandedMultiIds: new Set()
};

// Variáveis de controle de modais ativos
let currentAjuste = null;
let currentVincItem = null;
let currentVincMultiItems = null;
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

/**
 * Valida e identifica se a origem da conciliação bancária atual é Open Finance ou OFX
 */
function isOrigemOpenFinance() {
    // 1. Verifica parâmetro na URL (?origem=open_finance)
    const urlParams = new URLSearchParams(window.location.search);
    const paramUrl = (urlParams.get('origem') || '').toLowerCase();
    if (paramUrl === 'open_finance') return true;
    if (paramUrl === 'ofx') return false;

    // 2. Verifica input hidden renderizado pelo controller PHP
    const paramInput = ($('#origemParam').val() || '').toLowerCase();
    if (paramInput === 'open_finance') return true;
    if (paramInput === 'ofx') return false;

    // 3. Valida pelo nome do arquivo do extrato retornado pelo backend
    if (viewState && viewState.data && viewState.data.extrato && viewState.data.extrato.arquivo) {
        const arq = String(viewState.data.extrato.arquivo).toUpperCase();
        if (arq.includes('OPEN FINANCE') || arq.includes('OPENFINANCE')) {
            return true;
        }
    }

    return false;
}

/**
 * Retorna o prefixo adequado para identificadores de títulos criados automaticamente (OF ou OFX)
 */
function getPrefixoOrigem() {
    return isOrigemOpenFinance() ? 'OF' : 'OFX';
}

/**
 * Aplica dinamicamente as nomenclaturas, ícones e botões de ação na tela conforme a origem
 */
function aplicarNomenclaturaOrigem() {
    const isOpenFinance = isOrigemOpenFinance();
    const termo = isOpenFinance ? 'Open Finance' : 'OFX';

    // 1. Título do Header H1 e ícone
    $('#pageTitleIcon')
        .removeClass('fa-university fa-file-invoice-dollar text-info text-primary')
        .addClass(isOpenFinance ? 'fa-university text-info' : 'fa-file-invoice-dollar text-primary');
    $('#pageTitleTermo').text(termo);

    // 2. Breadcrumb
    $('#breadcrumbActiveText').text(`Extrato ${termo}`);

    // 3. Título da aba do navegador
    document.title = `Conciliação Bancária ${termo} - SaxWeb`;

    // 4. Cabeçalho das Tabelas de Lançamentos
    $('.label-origem-extrato').each(function () {
        if (isOpenFinance) {
            $(this).html('<i class="fas fa-university mr-1"></i> Extrato Bancário (Open Finance)');
        } else {
            $(this).html('<i class="fas fa-file-invoice mr-1"></i> Extrato Bancário (Arquivo OFX)');
        }
    });

    // 5. Modal de Detalhes do Lançamento Localizado
    $('#detModalExtratoLabel').html(`
        <i class="fas ${isOpenFinance ? 'fa-university' : 'fa-file-invoice'} mr-1"></i> Dados do Extrato (${termo})
    `);

    // 6. Label de Arquivo/Origem no topo
    $('#labelHeaderArquivo').text(isOpenFinance ? 'Origem' : 'Arquivo');
    $('#iconHeaderArquivo')
        .removeClass('fa-file-alt fa-university')
        .addClass(isOpenFinance ? 'fa-university' : 'fa-file-alt');

    // 7. Botão do Header Bar: Importar OFX vs Sincronizar Open Finance
    if (isOpenFinance) {
        $('#btnImportarOfxHeader').hide();
        $('#btnSincronizarOpenFinanceHeader').show();
    } else {
        $('#btnSincronizarOpenFinanceHeader').hide();
        $('#btnImportarOfxHeader').show();
    }
}

function formatarMoeda(val) {
    if (val === null || val === undefined || isNaN(val)) return 'R$\u00A00,00';
    const num = parseFloat(val);
    const abs = Math.abs(num);
    const formatted = abs.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (num < 0 ? '-\u00A0R$\u00A0' : 'R$\u00A0') + formatted;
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
 * Verifica se o campo NUM_BLOQUETO possui número de boleto válido.
 * Conforme especificado: null, vazio, '0' ou 'null' => não tem boleto.
 * Qualquer outro conteúdo preenchido => tem boleto.
 */
function temNumeroBoleto(val) {
    if (val === null || val === undefined) return false;
    const str = String(val).trim();
    if (str === '' || str === '0' || str.toLowerCase() === 'null') return false;
    return true;
}

/**
 * Verifica se um lançamento da conciliação está vinculado a título com boleto.
 * A regra de boleto aplica-se exclusivamente a Contas a Receber (Crédito).
 * Contas a Pagar nunca tem restrição de boleto.
 */
function itemTemBoleto(item) {
    if (!item) return false;

    // Apenas Contas a Receber (Crédito)
    const isCredito = item.type === 'C' || item.amount >= 0 || (item.title && (item.title.type === 'receber' || item.title.isReceber === true));
    if (!isCredito) return false;

    if (item.title) {
        const bloqueto = item.title.numBloqueto !== undefined ? item.title.numBloqueto : item.title.NUM_BLOQUETO;
        if (temNumeroBoleto(bloqueto)) return true;
    }
    if (item.multi === true && Array.isArray(item.titleList)) {
        return item.titleList.some(t => {
            const bloqueto = t.numBloqueto !== undefined ? t.numBloqueto : t.NUM_BLOQUETO;
            return temNumeroBoleto(bloqueto);
        });
    }
    return false;
}

/**
 * Verifica se o lançamento está com situação conciliada no sistema.
 */
function itemEstaConciliado(item) {
    if (!item) return false;
    const statusDoc = (item.statusDoc || (item.title && item.title.statusDoc) || '').toLowerCase();
    if (statusDoc === 'conciliado') return true;
    if (item.title && (item.title.isConciliado === true || (item.title.statusDoc || '').toLowerCase() === 'conciliado')) return true;
    if (item.multi === true && Array.isArray(item.titleList)) {
        return item.titleList.some(t => (t.statusDoc || '').toLowerCase() === 'conciliado' || t.isConciliado === true);
    }
    return false;
}

/**
 * Obtém o ID do extrato ativo no momento
 */
function obterExtratoIdAtual() {
    if (viewState.data && viewState.data.extrato && viewState.data.extrato.id) {
        return viewState.data.extrato.id.toString();
    }
    const param = $('#extratoIdParam').val();
    if (param) return param.toString();
    const match = window.location.pathname.match(/\/ofx\/(\d+)/);
    if (match) return match[1];
    return null;
}

/**
 * Salva apenas os filtros de interface selecionados, sem manter dados ou status de títulos em localStorage
 */
function salvarEstadoLocal() {
    const extratoId = obterExtratoIdAtual();
    if (!extratoId) return;

    try {
        // Remove chave legada que mantinha itens e status em cache local
        localStorage.removeItem(`ofx_state_extrato_${extratoId}`);

        const filterPayload = {
            extratoId: extratoId,
            currentFilterStatus: viewState.currentFilterStatus || 'all',
            currentTypeFilter: viewState.currentTypeFilter || 'all',
            conciliadoFilter: viewState.conciliadoFilter || 'all',
            mostrarBoletos: Boolean(viewState.mostrarBoletos),
            searchTerm: viewState.searchTerm || '',
            savedAt: Date.now()
        };
        localStorage.setItem(`ofx_filters_extrato_${extratoId}`, JSON.stringify(filterPayload));
    } catch (e) {
        console.warn('Erro ao salvar filtros no localStorage:', e);
    }
}

/**
 * Restaura preferências visuais e garante a remoção de qualquer cache de lançamentos do localStorage
 */
function restaurarEstadoLocal(extratoId, serverData) {
    if (!extratoId) return serverData;
    try {
        // Garante que nenhum dado defasado de lançamentos seja lido de localStorage
        localStorage.removeItem(`ofx_state_extrato_${extratoId}`);

        const raw = localStorage.getItem(`ofx_filters_extrato_${extratoId}`);
        if (!raw) return serverData;

        const saved = JSON.parse(raw);
        if (!saved || saved.extratoId.toString() !== extratoId.toString()) return serverData;

        // Restaura apenas os filtros de interface
        if (saved.currentFilterStatus) {
            viewState.currentFilterStatus = saved.currentFilterStatus;
        }
        if (saved.currentTypeFilter) {
            viewState.currentTypeFilter = saved.currentTypeFilter;
            $('#ofxFilterType').val(saved.currentTypeFilter);
        }
        if (saved.conciliadoFilter) {
            viewState.conciliadoFilter = saved.conciliadoFilter;
            $('#ofxFilterConciliado').val(saved.conciliadoFilter);
        }
        if (saved.mostrarBoletos !== undefined) {
            viewState.mostrarBoletos = Boolean(saved.mostrarBoletos);
            $('#ofxFilterBoleto').prop('checked', viewState.mostrarBoletos);
        } else {
            viewState.mostrarBoletos = true;
            $('#ofxFilterBoleto').prop('checked', true);
        }
        if (saved.searchTerm) {
            viewState.searchTerm = saved.searchTerm;
            $('#ofxSearchInput').val(saved.searchTerm);
        }

        return serverData;
    } catch (e) {
        console.warn('Erro ao restaurar filtros do localStorage:', e);
        return serverData;
    }
}

/**
 * Calcula o intervalo de datas (dtInicio e dtFim) com base na data de referência
 * e na tolerância/intervalo selecionado pelo usuário
 */
function calcularIntervaloDatas(dateStr, filtroDias) {
    if (!dateStr) {
        return { dtInicio: '', dtFim: '', texto: 'Todas as datas' };
    }

    const cleanDate = String(dateStr).trim().substring(0, 10);
    const parts = cleanDate.split('-');
    if (parts.length !== 3) {
        return { dtInicio: '', dtFim: '', texto: 'Todas as datas' };
    }

    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);

    const refDate = new Date(y, m, d);
    if (isNaN(refDate.getTime())) {
        return { dtInicio: '', dtFim: '', texto: 'Data inválida' };
    }

    const formatIso = (dateObj) => {
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const day = String(dateObj.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const formatBr = (dateObj) => {
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const day = String(dateObj.getDate()).padStart(2, '0');
        return `${day}/${month}/${year}`;
    };

    if (filtroDias === 'todos') {
        // Se uma data for informada no filtro de vencimento com 'Todas as datas', puxa até a data inserida
        return {
            dtInicio: '',
            dtFim: formatIso(refDate),
            texto: `Todas as datas até ${formatBr(refDate)}`
        };
    } else if (filtroDias === 'mais_menos_3') {
        const dtInicioObj = new Date(y, m, d - 3);
        const dtFimObj = new Date(y, m, d + 3);
        return {
            dtInicio: formatIso(dtInicioObj),
            dtFim: formatIso(dtFimObj),
            texto: `${formatBr(dtInicioObj)} até ${formatBr(dtFimObj)} (± 3 dias de ${formatBr(refDate)})`
        };
    } else if (filtroDias === 'menos_3') {
        const dtInicioObj = new Date(y, m, d - 3);
        return {
            dtInicio: formatIso(dtInicioObj),
            dtFim: formatIso(refDate),
            texto: `${formatBr(dtInicioObj)} até ${formatBr(refDate)} (-3 dias até ${formatBr(refDate)})`
        };
    } else if (filtroDias === 'mais_3') {
        const dtFimObj = new Date(y, m, d + 3);
        return {
            dtInicio: formatIso(refDate),
            dtFim: formatIso(dtFimObj),
            texto: `${formatBr(refDate)} até ${formatBr(dtFimObj)} (+3 dias a partir de ${formatBr(refDate)})`
        };
    } else if (filtroDias === 'exata') {
        return {
            dtInicio: formatIso(refDate),
            dtFim: formatIso(refDate),
            texto: `${formatBr(refDate)} (Apenas na data exata)`
        };
    }

    // Padrão: mais_menos_3
    const dtInicioObj = new Date(y, m, d - 3);
    const dtFimObj = new Date(y, m, d + 3);
    return {
        dtInicio: formatIso(dtInicioObj),
        dtFim: formatIso(dtFimObj),
        texto: `${formatBr(dtInicioObj)} até ${formatBr(dtFimObj)} (± 3 dias)`
    };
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

    limparEDeduplicarItens(viewState.data);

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

function limparEDeduplicarItens(data) {
    if (!data) return;

    const seenMatchedIds = new Set();
    const matchedLimpo = (data.matched || []).filter(item => {
        const id = item.bankId !== undefined && item.bankId !== null ? item.bankId.toString() : null;
        if (!id) return true;
        if (seenMatchedIds.has(id)) return false;
        seenMatchedIds.add(id);
        return true;
    });

    const seenPartialIds = new Set();
    const partialLimpo = (data.partial || []).filter(item => {
        const id = item.bankId !== undefined && item.bankId !== null ? item.bankId.toString() : null;
        if (!id) return true;
        if (seenPartialIds.has(id)) return false;
        seenPartialIds.add(id);
        return true;
    });

    data.matched = matchedLimpo;
    data.partial = partialLimpo;

    // Coleta todos os IDs e FITIDs vinculados
    const idsVinculados = new Set();
    const fitidsVinculados = new Set();

    data.matched.forEach(item => {
        if (item.bankId !== undefined && item.bankId !== null) idsVinculados.add(item.bankId.toString());
        if (item.idRegistro) fitidsVinculados.add(item.idRegistro.toString().trim());
        if (item.multiBank && Array.isArray(item.bankList)) {
            item.bankList.forEach(b => {
                if (b.bankId !== undefined && b.bankId !== null) idsVinculados.add(b.bankId.toString());
                if (b.idRegistro) fitidsVinculados.add(b.idRegistro.toString().trim());
            });
        }
    });

    data.partial.forEach(item => {
        if (item.bankId !== undefined && item.bankId !== null) idsVinculados.add(item.bankId.toString());
        if (item.idRegistro) fitidsVinculados.add(item.idRegistro.toString().trim());
    });

    const seenUnmatchedIds = new Set();
    const seenUnmatchedFitids = new Set();
    const seenUnmatchedSigs = new Set();
    const unmatchedLimpo = [];

    (data.unmatched || []).forEach(item => {
        const bankIdStr = item.bankId !== undefined && item.bankId !== null ? item.bankId.toString() : null;
        const fitidStr = item.idRegistro ? item.idRegistro.toString().trim() : null;
        const valorFmt = Math.abs(parseFloat(item.rawAmount || item.amount || 0)).toFixed(2);
        const descFmt = (item.desc || '').trim().replace(/\s+/g, ' ').toUpperCase();
        const sig = `${item.date}|${valorFmt}|${item.type}|${descFmt}`;

        // Não permite item em Não Identificados se ele já estiver em Localizados ou Divergentes
        if (bankIdStr && idsVinculados.has(bankIdStr)) return;
        if (fitidStr && fitidsVinculados.has(fitidStr)) return;

        // Não permite item repetido dentro de Não Identificados
        if (bankIdStr && seenUnmatchedIds.has(bankIdStr)) return;
        if (fitidStr && seenUnmatchedFitids.has(fitidStr)) return;
        if (seenUnmatchedSigs.has(sig)) return;

        if (bankIdStr) seenUnmatchedIds.add(bankIdStr);
        if (fitidStr) seenUnmatchedFitids.add(fitidStr);
        seenUnmatchedSigs.add(sig);

        unmatchedLimpo.push(item);
    });

    data.unmatched = unmatchedLimpo;
}

/**
 * Renderiza o painel completo da conciliação OFX
 */
function renderizarConciliacao(data) {
    if (!data) return;

    const extratoId = (data.extrato && data.extrato.id) ? data.extrato.id.toString() : ($('#extratoIdParam').val() || null);
    if (extratoId) {
        data = restaurarEstadoLocal(extratoId, data);
    }

    limparEDeduplicarItens(data);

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
    $('#ofxArquivoNome').text(extrato.arquivo || (isOrigemOpenFinance() ? 'Open Finance' : 'Arquivo OFX'));

    // Atualiza dinamicamente as nomenclaturas na interface
    aplicarNomenclaturaOrigem();

    // 2. Atualizar resumos e tabelas
    atualizarResumos();
    renderizarTabelas();
    salvarEstadoLocal();
}

/**
 * Renderiza as tabelas de cada status
 */
function renderizarTabelas() {
    if (!viewState.data) return;

    limparEDeduplicarItens(viewState.data);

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
            const isMulti = item.multi === true && Array.isArray(item.titleList);
            const isMultiBank = item.multiBank === true && Array.isArray(item.bankList);
            const isExpanded = viewState.expandedMultiIds.has(item.bankId.toString());

            let tituloHtml = '';
            let valorTituloFormatado = '';
            let bancoDescHtml = '';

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
                bancoDescHtml = `
                    <div class="font-weight-500">${item.desc}</div>
                    ${item.idRegistro ? `<small class="text-muted font-italic">FITID: ${item.idRegistro}</small>` : ''}
                `;
            } else if (isMultiBank) {
                valorTituloFormatado = formatarMoeda(item.title ? (item.title.rawAmount || item.title.amount) : item.amount);
                const titleDesc = item.title ? (item.title.desc || 'Título') : 'Lançamento Reconciliado';
                const titlePerson = item.title ? (item.title.person || '') : '';
                const titleDoc = item.title && item.title.doc ? item.title.doc : '';
                let docCliente = (titleDoc && titlePerson) ? `${titleDoc} / ${titlePerson}` : (titleDoc || titlePerson || 'Sem doc/cliente');

                tituloHtml = `
                    <div class="font-weight-bold text-dark">${docCliente}</div>
                    <small class="text-muted d-block">${titleDesc}</small>
                `;
                bancoDescHtml = `
                    <div class="font-weight-500 text-dark"><span class="badge badge-info mr-1"><i class="fas fa-layer-group"></i> ${item.bankList.length} itens</span> ${item.desc}</div>
                    <button type="button" class="btn btn-xs btn-outline-primary mt-1 btn-toggle-multi-detail" data-id="${item.bankId}">
                        <i class="fas ${isExpanded ? 'fa-chevron-up' : 'fa-chevron-down'} mr-1"></i> ${isExpanded ? 'Ocultar lançamentos' : 'Ver ' + item.bankList.length + ' lançamentos'}
                    </button>
                `;
            } else {
                valorTituloFormatado = formatarMoeda(item.title ? (item.title.rawAmount || item.title.amount) : item.amount);
                const titleDesc = item.title ? (item.title.desc || 'Título') : 'Lançamento Reconciliado';
                const titlePerson = item.title ? (item.title.person || '') : '';
                const titleDoc = item.title && item.title.doc ? item.title.doc : '';
                
                let docCliente = '';
                if (titleDoc && titlePerson) {
                    docCliente = `${titleDoc} / ${titlePerson}`;
                } else if (titleDoc) {
                    docCliente = titleDoc;
                } else if (titlePerson) {
                    docCliente = titlePerson;
                } else {
                    docCliente = 'Sem doc/cliente';
                }

                tituloHtml = `
                    <div class="font-weight-bold text-dark">${docCliente}</div>
                    <small class="text-muted d-block">${titleDesc}</small>
                `;
                bancoDescHtml = `
                    <div class="font-weight-500">${item.desc}</div>
                    ${item.idRegistro ? `<small class="text-muted font-italic">FITID: ${item.idRegistro}</small>` : ''}
                `;
            }

            const statusDoc = (item.statusDoc || (item.title && item.title.statusDoc) || 'localizado').toLowerCase();
            let btnStatusHtml = '';

            if (statusDoc === 'conciliado') {
                btnStatusHtml = `
                    <button type="button" class="btn btn-xs btn-primary font-weight-bold btn-ver-detalhes-localizado shadow-sm" data-id="${item.bankId}" title="Documento já baixado e conciliado no sistema. Clique para ver detalhes.">
                        <i class="fas fa-check-double mr-1"></i> Conciliado
                    </button>
                `;
            } else if (statusDoc === 'baixado') {
                btnStatusHtml = `
                    <button type="button" class="btn btn-xs btn-info font-weight-bold btn-ver-detalhes-localizado shadow-sm text-white" data-id="${item.bankId}" title="Documento já baixado no sistema. Clique para ver detalhes.">
                        <i class="fas fa-check mr-1"></i> Baixado
                    </button>
                `;
            } else {
                btnStatusHtml = `
                    <button type="button" class="btn btn-xs btn-success font-weight-bold btn-ver-detalhes-localizado shadow-sm" data-id="${item.bankId}" title="Documento localizado em aberto no sistema. Clique para ver detalhes.">
                        <i class="fas fa-search-dollar mr-1"></i> Localizado
                    </button>
                `;
            }

            const dueDateStr = item.title && item.title.dueDate ? item.title.dueDate : '';
            let vencimentoHtml = '';

            if (isMulti) {
                vencimentoHtml = `<span class="badge badge-light border text-muted">${item.titleList.length} títulos</span>`;
            } else if (dueDateStr) {
                const diffDias = item.date ? Math.round(Math.abs(new Date(item.date) - new Date(dueDateStr)) / 86400000) : 0;
                let diffDiasBadge = '';
                if (diffDias === 0) {
                    diffDiasBadge = `<small class="text-success d-block font-weight-bold" style="font-size: 10.5px;"><i class="fas fa-check mr-1"></i>Mesma data</small>`;
                } else {
                    diffDiasBadge = `<small class="text-muted d-block" style="font-size: 10.5px;"><i class="fas fa-exchange-alt mr-1"></i>${diffDias}d dif.</small>`;
                }
                vencimentoHtml = `
                    <div class="text-nowrap font-weight-bold text-dark font-mono">${formatarData(dueDateStr)}</div>
                    ${diffDiasBadge}
                `;
            } else {
                vencimentoHtml = '<span class="text-muted">-</span>';
            }

            const tr = `
                <tr>
                    <td class="text-nowrap font-weight-bold">${formatarData(item.date)}</td>
                    <td>${bancoDescHtml}</td>
                    <td class="text-right text-nowrap font-mono ${item.amount >= 0 ? 'text-success' : 'text-danger'} font-weight-bold border-ofx-separator" style="white-space: nowrap !important;">
                        ${formatarMoeda(item.amount)}
                    </td>
                    <td class="text-nowrap">${vencimentoHtml}</td>
                    <td>${tituloHtml}</td>
                    <td class="text-right text-nowrap font-mono font-weight-bold" style="white-space: nowrap !important;">${valorTituloFormatado}</td>
                    <td class="text-center">
                        ${btnStatusHtml}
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
                const subRows = item.titleList.map(t => {
                    const doc = t.doc || '';
                    const person = t.person || '';
                    const docPerson = (doc && person) ? `${doc} / ${person}` : (doc || person || 'Título');
                    return `
                        <div class="d-flex justify-content-between align-items-center py-2 px-3 border-bottom small">
                            <div>
                                <span class="badge badge-light border mr-2">${formatarData(t.dueDate)}</span>
                                <strong class="text-dark">${docPerson}</strong>
                                <div class="text-muted ml-1">${t.desc || ''}</div>
                            </div>
                            <strong class="font-mono text-dark text-nowrap" style="white-space: nowrap !important;">${formatarMoeda(t.amount)}</strong>
                        </div>
                    `;
                }).join('');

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

            // Se for múltiplos lançamentos bancários vinculados e estiver expandido
            if (isMultiBank && isExpanded) {
                const subRows = item.bankList.map(b => {
                    const isCred = b.type === 'C' || b.amount >= 0;
                    return `
                        <div class="d-flex justify-content-between align-items-center py-2 px-3 border-bottom small">
                            <div>
                                <span class="badge badge-light border mr-2 font-mono">${formatarData(b.date)}</span>
                                <strong class="text-dark">${b.desc}</strong>
                                ${b.idRegistro ? `<span class="text-muted font-italic ml-2">(FITID: ${b.idRegistro})</span>` : ''}
                            </div>
                            <strong class="font-mono ${isCred ? 'text-success' : 'text-danger'} text-nowrap" style="white-space: nowrap !important;">${formatarMoeda(b.amount)}</strong>
                        </div>
                    `;
                }).join('');

                matchedBody.append(`
                    <tr class="bg-light">
                        <td colspan="8" class="p-0">
                            <div class="border rounded my-2 mx-3 bg-white shadow-sm">
                                <div class="bg-light px-3 py-1 font-weight-bold small text-muted border-bottom d-flex justify-content-between align-items-center">
                                    <span><i class="fas fa-layer-group mr-1 text-primary"></i> ${item.bankList.length} lançamentos bancários agrupados neste título:</span>
                                    <span class="font-mono text-dark font-weight-bold">Total Extrato: ${formatarMoeda(item.amount)}</span>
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
            const diff = item.diff || 0;
            const diffClass = diff >= 0 ? 'badge-success' : 'badge-danger';
            const diffSign = diff >= 0 ? '+' : '';

            const pPerson = item.title ? (item.title.person || '') : '';
            const pDoc = item.title && item.title.doc ? item.title.doc : '';
            let pDocCliente = '';
            if (pDoc && pPerson) {
                pDocCliente = `${pDoc} / ${pPerson}`;
            } else if (pDoc) {
                pDocCliente = pDoc;
            } else if (pPerson) {
                pDocCliente = pPerson;
            } else {
                pDocCliente = 'Sem doc/cliente';
            }
            const pDesc = item.title ? (item.title.desc || 'Título') : 'Título Sugerido';

            const pDueDateStr = item.title && item.title.dueDate ? item.title.dueDate : '';
            let pVencimentoHtml = '';

            if (pDueDateStr) {
                const diffDias = item.date ? Math.round(Math.abs(new Date(item.date) - new Date(pDueDateStr)) / 86400000) : 0;
                let diffDiasBadge = '';
                if (diffDias === 0) {
                    diffDiasBadge = `<small class="text-success d-block font-weight-bold" style="font-size: 10.5px;"><i class="fas fa-check mr-1"></i>Mesma data</small>`;
                } else {
                    diffDiasBadge = `<small class="text-muted d-block" style="font-size: 10.5px;"><i class="fas fa-exchange-alt mr-1"></i>${diffDias}d dif.</small>`;
                }
                pVencimentoHtml = `
                    <div class="text-nowrap font-weight-bold text-dark font-mono">${formatarData(pDueDateStr)}</div>
                    ${diffDiasBadge}
                `;
            } else {
                pVencimentoHtml = '<span class="text-muted">-</span>';
            }

            const tr = `
                <tr>
                    <td class="text-nowrap font-weight-bold">${formatarData(item.date)}</td>
                    <td>
                        <div class="font-weight-500">${item.desc}</div>
                        ${item.idRegistro ? `<small class="text-muted font-italic">FITID: ${item.idRegistro}</small>` : ''}
                    </td>
                    <td class="text-right text-nowrap font-mono ${item.amount >= 0 ? 'text-success' : 'text-danger'} font-weight-bold border-ofx-separator" style="white-space: nowrap !important;">
                        ${formatarMoeda(item.amount)}
                    </td>
                    <td class="text-nowrap">${pVencimentoHtml}</td>
                    <td>
                        <div class="font-weight-bold text-dark">${pDocCliente}</div>
                        <small class="text-muted d-block">${pDesc}</small>
                    </td>
                    <td class="text-right text-nowrap font-mono font-weight-bold" style="white-space: nowrap !important;">
                        ${formatarMoeda(item.title ? (item.title.rawAmount || item.title.amount) : 0)}
                    </td>
                    <td class="text-right text-nowrap font-mono" style="white-space: nowrap !important;">
                        <span class="badge ${diffClass} px-2 py-1 font-weight-bold" style="white-space: nowrap !important;">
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
            const isCredito = item.type === 'C' || item.amount >= 0;
            const isChecked = viewState.selectedUnmatchedIds.has(item.bankId.toString());

            const tr = `
                <tr class="${isChecked ? 'table-primary' : ''}">
                    <td class="text-center align-middle" style="width: 35px;">
                        <input type="checkbox" class="unmatched-item-check" data-id="${item.bankId}" data-type="${isCredito ? 'C' : 'D'}" ${isChecked ? 'checked' : ''} style="cursor: pointer; width: 16px; height: 16px; vertical-align: middle;">
                    </td>
                    <td class="text-nowrap font-weight-bold">${formatarData(item.date)}</td>
                    <td>
                        <div class="font-weight-500">${item.desc}</div>
                        ${item.geraContasPagar === 'S' ? '<span class="badge badge-info mr-1"><i class="fas fa-bolt"></i> Sugestão: Contas a Pagar</span>' : ''}
                        ${item.idRegistro ? `<small class="text-muted font-italic">FITID: ${item.idRegistro}</small>` : ''}
                    </td>
                    <td class="text-right text-nowrap font-mono ${isCredito ? 'text-success' : 'text-danger'} font-weight-bold" style="white-space: nowrap !important;">
                        ${formatarMoeda(item.amount)}
                    </td>
                    <td class="text-center">
                        <span class="badge ${isCredito ? 'badge-success' : 'badge-pagamento-ofx'} px-2 py-1 font-weight-bold" ${!isCredito ? 'style="background-color: #eb6b6b; color: #fff;"' : ''}>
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

    atualizarBotaoMultiplosUnmatched();
    aplicarVisibilidadeSecoes();
}

function filtrarItens(lista) {
    return lista.filter(item => {
        // 1. Filtro Tipo (Crédito / Débito)
        if (viewState.currentTypeFilter === 'credit') {
            if (item.type !== 'C' && item.amount < 0) return false;
        } else if (viewState.currentTypeFilter === 'debit') {
            if (item.type !== 'D' && item.amount >= 0) return false;
        }

        // 2. Filtro Conciliado ou Não
        if (viewState.conciliadoFilter === 'conciliado') {
            if (!itemEstaConciliado(item)) return false;
        } else if (viewState.conciliadoFilter === 'nao_conciliado') {
            if (itemEstaConciliado(item)) return false;
        }

        // 3. Filtro Recebimentos / Pagamentos vinculados a Boleto
        // Se desmarcado (mostrarBoletos === false): não mostra se tiver número de boleto preenchido
        // Se marcado (mostrarBoletos === true): mostra todos os títulos
        if (!viewState.mostrarBoletos) {
            if (itemTemBoleto(item)) {
                return false;
            }
        }

        // 4. Busca por texto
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
 * Atualiza o painel inferior flutuante de ações em lote (desativado conforme solicitado)
 */
function atualizarPainelSelecao() {
    $('#multiSelectPanel').hide();
}

// =========================================================================
// FUNÇÃO: DESVINCULAR LANÇAMENTO (REMOÇÃO DE VÍNCULO)
// =========================================================================
async function desvincular(bankId) {
    if (!viewState.data) return;

    const idStr = bankId.toString();
    let itemEncontrado = null;

    // Procura em matched e depois em partial (só retira da lista depois que a API gravar)
    let listaOrigem = viewState.data.matched || [];
    let idxItem = listaOrigem.findIndex(m => m.bankId.toString() === idStr);
    if (idxItem === -1) {
        listaOrigem = viewState.data.partial || [];
        idxItem = listaOrigem.findIndex(m => m.bankId.toString() === idStr);
    }
    if (idxItem !== -1) {
        itemEncontrado = listaOrigem[idxItem];
    }

    if (itemEncontrado) {
        const extratoId = obterExtratoIdAtual();

        // Grava a desvinculação permanente no banco; sem permissão (403) ou com erro, nada muda na tela
        const resultado = await api_requisicao('POST', '/conciliacoes/ofx/desvincular', {
            extrato_id: extratoId,
            bankId: itemEncontrado.bankId,
            idRegistro: itemEncontrado.idRegistro,
            titleId: itemEncontrado.title ? itemEncontrado.title.id : null,
            tipoTitulo: itemEncontrado.title ? itemEncontrado.title.type : null,
            titleList: itemEncontrado.titleList || [],
            bankList: itemEncontrado.bankList || []
        });
        if (!resultado.ok) {
            avisarErroApi(resultado, 'Não foi possível desvincular o lançamento');
            return;
        }
        listaOrigem.splice(idxItem, 1);

        viewState.data.unmatched = viewState.data.unmatched || [];

        if (itemEncontrado.multiBank && Array.isArray(itemEncontrado.bankList)) {
            // Restaura todos os lançamentos bancários agrupados para a lista de Não Identificados
            itemEncontrado.bankList.forEach(b => {
                viewState.data.unmatched.push({
                    bankId: b.bankId,
                    idRegistro: b.idRegistro,
                    date: b.date,
                    desc: b.desc,
                    amount: b.amount,
                    rawAmount: b.rawAmount,
                    type: b.type,
                    status: 'unmatched'
                });
            });
        } else {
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

            viewState.data.unmatched.push(unmatchedItem);
        }

        viewState.selectedIds.delete(idStr);

        limparEDeduplicarItens(viewState.data);

        atualizarResumos();
        renderizarTabelas();
        salvarEstadoLocal();
        atualizarPainelSelecao();
        // Baixa feita pela conciliação é desfeita junto: avisa o que voltou a ficar em aberto
        const baixasDesfeitas = (resultado.dados && resultado.dados.baixasDesfeitas) || [];
        if (baixasDesfeitas.length) {
            const escapar = (t) => $('<div>').text(t).html();
            Swal.fire({
                icon: 'info',
                title: 'Vínculo removido e baixa desfeita',
                html: `<p class="text-left mb-1">O vínculo foi desfeito e não será mais sugerido automaticamente. A baixa feita pela conciliação também foi desfeita:</p>`
                    + `<ul class="text-left small mb-0">${baixasDesfeitas.map((t) => `<li>${escapar(t)}</li>`).join('')}</ul>`,
                confirmButtonColor: '#758da6',
                confirmButtonText: 'Entendi'
            });
        } else {
            Swal.fire({
                icon: 'success',
                title: 'Vínculo Removido',
                text: 'O vínculo foi desfeito com sucesso e não será mais sugerido automaticamente.',
                timer: 2000,
                showConfirmButton: false
            });
        }
    }
}

// =========================================================================
// MODAL: DETALHES DO LANÇAMENTO LOCALIZADO (OFX X TÍTULO DO SISTEMA)
// =========================================================================
function openDetalhesLocalizado(bankId) {
    if (!viewState.data) return;

    const idStr = bankId.toString();
    const item = (viewState.data.matched || []).find(m => m.bankId.toString() === idStr);
    if (!item) return;

    const extrato = viewState.data.extrato || {};
    const isCredito = item.type === 'C' || item.amount >= 0;
    const isMulti = item.multi === true && Array.isArray(item.titleList);
    const isMultiBank = item.multiBank === true && Array.isArray(item.bankList);

    // 1. Dados do Extrato OFX (Lado Esquerdo)
    if (isMultiBank) {
        const subListHtml = item.bankList.map(b => {
            const isC = b.type === 'C' || b.amount >= 0;
            return `
                <tr>
                    <td class="font-mono text-nowrap">${formatarData(b.date)}</td>
                    <td>
                        <div class="font-weight-500">${b.desc}</div>
                        ${b.idRegistro ? `<small class="text-muted font-italic">FITID: ${b.idRegistro}</small>` : ''}
                    </td>
                    <td class="text-right font-mono font-weight-bold text-nowrap ${isC ? 'text-success' : 'text-danger'}">${formatarMoeda(b.amount)}</td>
                </tr>
            `;
        }).join('');

        $('#detOfxDesc').html(`
            <div class="mb-1"><strong>${item.bankList.length} lançamentos do extrato bancário agrupados:</strong></div>
            <div class="table-responsive border rounded mt-1" style="max-height: 140px;">
                <table class="table table-sm table-hover mb-0" style="font-size: 11px;">
                    <thead class="thead-light"><tr><th style="width: 80px;">Data</th><th>Descrição</th><th class="text-right" style="width: 100px;">Valor</th></tr></thead>
                    <tbody>${subListHtml}</tbody>
                </table>
            </div>
        `);
    } else {
        $('#detOfxDesc').text(item.desc || '-');
    }
    $('#detOfxData').text(formatarData(item.date));
    $('#detOfxTipo').html(`
        <span class="badge ${isCredito ? 'badge-success' : 'badge-pagamento-ofx'} px-2 py-1 font-weight-bold" ${!isCredito ? 'style="background-color: #eb6b6b; color: #fff;"' : ''}>
            ${isCredito ? 'Recebimento (C)' : 'Pagamento (D)'}
        </span>
    `);
    $('#detOfxValor').text(formatarMoeda(item.amount))
        .removeClass('text-success text-danger')
        .addClass(isCredito ? 'text-success' : 'text-danger');
    $('#detOfxFitid').text(item.idRegistro || 'Não informado');

    let infoConta = [];
    if (extrato.conta_nome) infoConta.push(extrato.conta_nome);
    if (extrato.banco) infoConta.push(`Banco: ${extrato.banco}`);
    if (extrato.agencia) infoConta.push(`Ag: ${extrato.agencia}`);
    if (extrato.conta) infoConta.push(`CC: ${extrato.conta}`);
    $('#detOfxConta').text(infoConta.join(' | ') || 'Conta vinculada ao extrato');

    // 2. Informações do Título no Sistema (Lado Direito)
    if (isMulti) {
        $('#detSingleContainer').hide();
        $('#detMultiContainer').show();

        const totalMulti = item.titleList.reduce((acc, t) => acc + parseFloat(t.amount || 0), 0);
        $('#detMultiQtd').text(`${item.titleList.length} títulos associados`);
        $('#detMultiTotal').text(formatarMoeda(totalMulti));

        const tbody = $('#detMultiBody');
        tbody.empty();
        item.titleList.forEach(t => {
            const doc = t.doc || '';
            const person = t.person || '';
            const docPerson = (doc && person) ? `${doc} / ${person}` : (doc || person || '-');
            tbody.append(`
                <tr>
                    <td class="font-weight-bold">${formatarData(t.dueDate)}</td>
                    <td>
                        <div class="font-weight-bold">${docPerson}</div>
                        <div class="text-muted">${t.desc || ''}</div>
                    </td>
                    <td class="text-right font-mono font-weight-bold">${formatarMoeda(t.amount)}</td>
                </tr>
            `);
        });

        $('#detBannerValor').text(formatarMoeda(totalMulti));
    } else {
        $('#detMultiContainer').hide();
        $('#detSingleContainer').show();

        const title = item.title || {};
        const doc = (title.doc || '').trim();
        const person = (title.person || '').trim();
        let docCliente = '';
        if (doc && person) {
            docCliente = `${doc} / ${person}`;
        } else if (doc) {
            docCliente = doc;
        } else if (person) {
            docCliente = person;
        } else {
            docCliente = 'Sem doc/cliente';
        }

        $('#detSisDocCliente').text(docCliente);
        $('#detSisDesc').text(title.desc || 'Lançamento Reconciliado');
        $('#detSisVencimento').text(formatarData(title.dueDate || item.date));

        const valorTitulo = title.rawAmount || title.amount || item.amount;
        $('#detSisValor').text(formatarMoeda(valorTitulo));

        const isBaixado = Boolean(title.isBaixado);
        const isConciliado = Boolean(title.isConciliado);
        const statusDoc = (item.statusDoc || title.statusDoc || (isConciliado ? 'conciliado' : (isBaixado ? 'baixado' : 'localizado'))).toLowerCase();

        // Renderizar badge de situação no sistema
        let situacaoHtml = '';
        if (statusDoc === 'conciliado') {
            situacaoHtml = '<span class="badge badge-primary px-2 py-1"><i class="fas fa-check-double mr-1"></i> Baixado e Conciliado</span>';
        } else if (statusDoc === 'baixado') {
            situacaoHtml = '<span class="badge badge-info px-2 py-1 text-white"><i class="fas fa-check mr-1"></i> Baixado</span>';
        } else {
            situacaoHtml = '<span class="badge badge-warning px-2 py-1"><i class="fas fa-clock mr-1"></i> Em Aberto</span>';
        }
        $('#detSisSituacao').html(situacaoHtml);

        const valorPago = title.valorPago ? parseFloat(title.valorPago) : 0;
        const dataPgto = title.dataPgto;
        if (valorPago > 0 || dataPgto) {
            let infoPgto = formatarMoeda(valorPago);
            if (dataPgto) infoPgto += ` em ${formatarData(dataPgto)}`;
            $('#detSisValorPago').text(infoPgto);
            $('#detSisValorPagoBox').show();
        } else {
            $('#detSisValorPagoBox').hide();
        }

        // Detalhes do ajuste se houver
        if (item.adjusted && title.ajuste) {
            const aj = title.ajuste;
            let ajText = [];
            if (aj.desconto > 0) ajText.push(`(-) Desconto: ${formatarMoeda(aj.desconto)}`);
            if (aj.juros > 0) ajText.push(`(+) Juros: ${formatarMoeda(aj.juros)}`);
            if (aj.multa > 0) ajText.push(`(+) Multa: ${formatarMoeda(aj.multa)}`);
            if (aj.obs) ajText.push(`Obs: ${aj.obs}`);
            $('#detSisAjusteInfo').html(ajText.join('<br>') || 'Ajuste de conciliação realizado.');
            $('#detSisAjusteBox').show();
        } else {
            $('#detSisAjusteBox').hide();
        }

        $('#detBannerValor').text(formatarMoeda(item.amount));
    }

    const bannerBox = $('#detBannerBox');
    bannerBox.removeClass('alert-success alert-primary alert-info alert-warning');

    const statusFinal = (item.statusDoc || (item.title && item.title.statusDoc) || 'localizado').toLowerCase();

    if (item.adjusted) {
        bannerBox.addClass('alert-warning');
        $('#detBannerIcon').attr('class', 'fas fa-sliders-h mr-1');
        $('#detBannerStatus').text('Lançamento com Ajuste de Valores');
        $('#detBannerSub').text('Divergências de juros/desconto foram corrigidas e registradas.');
    } else if (statusFinal === 'conciliado') {
        bannerBox.addClass('alert-primary');
        $('#detBannerIcon').attr('class', 'fas fa-check-double mr-1');
        $('#detBannerStatus').text('Documento Baixado e Conciliado');
        $('#detBannerSub').text('O documento já se encontra baixado e conciliado no sistema.');
    } else if (statusFinal === 'baixado') {
        bannerBox.addClass('alert-info');
        $('#detBannerIcon').attr('class', 'fas fa-check mr-1');
        $('#detBannerStatus').text('Documento Baixado no Sistema');
        $('#detBannerSub').text('O documento já possui baixa/pagamento efetuado no sistema e confere com o extrato.');
    } else {
        bannerBox.addClass('alert-success');
        $('#detBannerIcon').attr('class', 'fas fa-check-circle mr-1');
        $('#detBannerStatus').text('Lançamento Localizado com Sucesso');
        $('#detBannerSub').text('Valores do extrato bancário e do vencimento do título coincidem perfeitamente.');
    }

    $('#modalDetalhesLocalizado').modal('show');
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
    $('#ajusteVencimento').text(item.title.dueDate ? formatarData(item.title.dueDate) : '-');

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
    const diffCentavos = Math.abs(Math.round(ajustado * 100) - Math.round(currentAjuste.bankAmount * 100));

    $('#sumOriginal').text(formatarMoeda(currentAjuste.titleAmount));
    $('#sumDesconto').text(formatarMoeda(desconto));
    $('#sumJuros').text(formatarMoeda(juros));
    $('#sumMulta').text(formatarMoeda(multa));
    $('#sumAjustado').text(formatarMoeda(ajustado));
    $('#sumBanco').text(formatarMoeda(currentAjuste.bankAmount));
    $('#sumDiff').text(formatarMoeda(diff));

    const alertBox = $('#sumDiffAlert');
    if (diffCentavos === 0) {
        alertBox.removeClass('alert-warning alert-danger').addClass('alert-success');
        $('#sumDiffText').html('<i class="fas fa-check-circle mr-1"></i> Valores Reconciliados (100%)');
        $('#sumDiff').text('R$ 0,00');
    } else {
        alertBox.removeClass('alert-success').addClass('alert-warning');
        $('#sumDiffText').html('<i class="fas fa-exclamation-triangle mr-1"></i> Diferença Restante');
    }
}

// Ajuste feito em "Ajustar" (desconto, juros e multa) no formato que a API grava no título
function ajusteDoTitulo(titulo) {
    const aj = titulo && titulo.ajuste;
    if (!aj) return null;
    return { desconto: parseFloat(aj.desconto) || 0, juros: parseFloat(aj.juros) || 0, multa: parseFloat(aj.multa) || 0, obs: aj.obs || '' };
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
        item.manuallyCorrected = true;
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
    salvarEstadoLocal();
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
    currentVincMultiItems = null;
    currentVincSelectedTitle = null;

    // Restaura padrão individual
    $('#modalVincularLabel').html('<i class="fas fa-link mr-2 text-primary"></i>Vincular Lançamento a Título');
    $('#nav-item-vinc-existente').show();
    $('#vincMultiAviso').hide();

    const isCredito = item.type === 'C' || item.amount >= 0;
    const bankAmount = Math.abs(parseFloat(item.rawAmount || item.amount || 0));
    const hoje = new Date();
    const dataHojeIso = hoje.toISOString().substring(0, 10);
    const mesAtual = String(hoje.getMonth() + 1).padStart(2, '0');
    const anoAtual = hoje.getFullYear();
    const tipoPadrao = isCredito ? 'receber' : 'pagar';

    // Rótulo dinâmico da coluna de pessoa na tabela de títulos (Cliente para receber, Fornecedor para pagar)
    $('#thVincPessoa').text(isCredito ? 'Cliente' : 'Fornecedor');

    $('#vincDescBanco').text(item.desc);
    $('#vincData').text(formatarData(item.date));
    $('#vincValor').text(formatarMoeda(item.amount));

    // Pré-preenchimento da aba "Criar Novo Título Rápido" travado no tipo da transação OFX
    $('#novoTipo').val(tipoPadrao).prop('disabled', true);
    if (isCredito) {
        $('#novoTipoAjuda').text('Lançamento bancário de recebimento (Crédito): restrito obrigatoriamente a Contas a Receber');
    } else {
        $('#novoTipoAjuda').text('Lançamento bancário de pagamento (Débito): restrito obrigatoriamente a Contas a Pagar');
    }
    $('#novoDataLancamento').val(dataHojeIso);
    $('#novoCompetencia').val(`${mesAtual}/${anoAtual}`);
    $('#novoVencimento').val(item.date || dataHojeIso);
    $('#novoValor').val(bankAmount.toFixed(2));
    $('#novoHistorico').val(item.desc);
    const prefixo = getPrefixoOrigem();
    const docSugerido = item.checknum || item.refnum || (item.idRegistro ? `${prefixo}-${item.idRegistro}` : `${prefixo}-${item.bankId}`);
    $('#novoDocumento').val(docSugerido);

    // Resetar campos de seleção do ERP
    $('#novoPessoaId').val('');
    $('#novoPessoaNome').val('');
    $('#novoVendedorId').val('');
    $('#novoVendedorNome').val('');
    $('#novoPlanoContaId').val('');
    $('#novoPlanoContaNome').val('');
    $('#novoCentroCustoId').val('');
    $('#novoCentroCustoNome').val('');
    $('#novoProjetoId').val('');
    $('#novoProjetoNome').val('');
    $('#novoAtividadeId').val('');
    $('#novoAtividadeNome').val('');
    $('#novoTipoPagtoId').val('');
    $('#novoTipoPagtoNome').val('');

    atualizarCamposPorTipoNovo(tipoPadrao);
    await carregarFiliaisNovo();

    // Reseta filtros e resultados da busca de títulos existentes
    $('#vincBuscaInput').val('');
    $('#vincPreviewBox').hide();
    $('#tab-vinc-existente').tab('show');
    $('#btnConfirmarVinculo').html('<i class="fas fa-link mr-1"></i> Confirmar Vinculação');

    // Inicia campo de vencimento vazio conforme solicitado pelo usuário
    $('#vincDataVencimento').val('');
    $('#vincFiltroDias').val('mais_menos_3');
    $('#vincFilterBoleto').prop('checked', true);

    // O filtro de boletos aplica-se estritamente a Contas a Receber
    if (isCredito) {
        $('#vincFilterBoletoContainer').show();
    } else {
        $('#vincFilterBoletoContainer').hide();
    }

    vincPaginationState.page = 1;
    vincPaginationState.allTitles = [];
    vincPaginationState.filteredTitles = [];

    $('#modalVincular').modal('show');
    await buscarTitulosVinc();
}

/**
 * Carrega a lista de filiais ativas da empresa
 */
async function carregarFiliaisNovo() {
    const selectFilial = $('#novoFilial');
    try {
        if (!cacheFiliais || cacheFiliais.length === 0) {
            let respFiliais = await api_get('/empresa/', { situacao: 'A', limit: 100 });
            let lista = [];
            if (respFiliais && Array.isArray(respFiliais.data)) {
                lista = respFiliais.data;
            } else if (Array.isArray(respFiliais)) {
                lista = respFiliais;
            }

            // Fallback caso a busca com filtro situacao='A' retorne vazia
            if (lista.length === 0) {
                const respFallback = await api_get('/empresa/', { limit: 100 });
                if (respFallback && Array.isArray(respFallback.data)) {
                    lista = respFallback.data;
                } else if (Array.isArray(respFallback)) {
                    lista = respFallback;
                }
            }

            cacheFiliais = lista;
        }

        const valorAtual = selectFilial.val();
        selectFilial.empty();
        selectFilial.append('<option value="">Selecione a filial...</option>');

        if (cacheFiliais && cacheFiliais.length > 0) {
            cacheFiliais.forEach(f => {
                const cod = f.codigo;
                const nome = f.nome_reduz || f.razao_social || f.nome_fantasia || f.fantasia || `Filial #${cod}`;
                selectFilial.append(`<option value="${cod}">${cod} - ${nome}</option>`);
            });

            if (valorAtual && cacheFiliais.some(f => String(f.codigo) === String(valorAtual))) {
                selectFilial.val(valorAtual);
            } else if (cacheFiliais.length === 1) {
                selectFilial.val(cacheFiliais[0].codigo);
            }
        } else {
            selectFilial.append('<option value="" disabled>Nenhuma empresa encontrada</option>');
        }
    } catch (e) {
        console.warn('Erro ao carregar filiais:', e);
        selectFilial.empty();
        selectFilial.append('<option value="">Erro ao carregar empresas</option>');
    }
}

/**
 * Atualiza rótulos e placeholders de acordo com o tipo do título (pagar ou receber)
 */
function atualizarCamposPorTipoNovo(tipo) {
    $('#lblNovoVendedor').text('Vendedor');
    $('#novoVendedorNome').attr('placeholder', 'Selecione o vendedor...');

    if (tipo === 'pagar') {
        $('#lblNovoPessoa').html('Fornecedor <span class="text-danger">*</span>');
        $('#lblNovoTipoPagto').html('Tipo de Pagamento <span class="text-danger">*</span>');
        $('#novoPessoaNome').attr('placeholder', 'Clique na lupa para buscar fornecedor...');
        $('#novoTipoPagtoNome').attr('placeholder', 'Clique na lupa para selecionar o tipo de pagamento...');
        $('#modalTipoPagtoTitulo').html('<i class="fas fa-money-check-alt mr-1 text-primary"></i> Selecionar Tipo de Pagamento');
    } else {
        $('#lblNovoPessoa').html('Cliente <span class="text-danger">*</span>');
        $('#lblNovoTipoPagto').html('Tipo de Recebimento <span class="text-danger">*</span>');
        $('#novoPessoaNome').attr('placeholder', 'Clique na lupa para buscar cliente...');
        $('#novoTipoPagtoNome').attr('placeholder', 'Clique na lupa para selecionar o tipo de recebimento...');
        $('#modalTipoPagtoTitulo').html('<i class="fas fa-money-check-alt mr-1 text-primary"></i> Selecionar Tipo de Recebimento');
    }
}

// =========================================================================
// SISTEMA DE TRANSIÇÃO LIMPA DE MODAIS (SEM SOBREPOSIÇÃO)
// =========================================================================
function abrirModalAuxiliar(seletorModal, onAbertoCallback) {
    $('#modalVincular').modal('hide');
    setTimeout(() => {
        $(seletorModal).modal('show');
        if (typeof onAbertoCallback === 'function') {
            onAbertoCallback();
        }
    }, 350);
}

function fecharModalAuxiliarEReabrirVinc(seletorModal) {
    if (seletorModal) {
        $(seletorModal).modal('hide');
    }
    setTimeout(() => {
        $('#modalVincular').modal('show');
    }, 350);
}

// Caches de dados auxiliares
let cacheFiliais = null;
let cacheFornecedores = [];
let cacheClientes = [];
let cacheVendedores = [];
let cacheCentrosCusto = [];
let cachePlanosFin = [];
let cacheProjetos = [];
let cacheAtividades = [];
let cacheTiposPagto = [];

/**
 * Busca de fornecedores (Padrão entry_notes / payments)
 * Colunas: Cód, Razão Social, Fantasia, Pessoa, Consumo, Contribuinte, Ativo, Ações (com edição)
 */
async function carregarBuscaFornecedor(termo = '') {
    const tbody = $('#corpoBuscaFornecedor');
    tbody.html('<tr><td colspan="8" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando fornecedores...</td></tr>');

    try {
        const resp = await api_get('/fornecedor/', {
            texto: termo,
            limit: 100,
            ativo: 'S'
        });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cacheFornecedores = lista;
        renderizarTabelaFornecedores(lista);
    } catch (e) {
        console.error('Erro ao buscar fornecedores:', e);
        tbody.html('<tr><td colspan="8" class="text-center text-danger py-3">Erro ao buscar fornecedores.</td></tr>');
    }
}

function renderizarTabelaFornecedores(lista) {
    const tbody = $('#corpoBuscaFornecedor');
    tbody.empty();

    if (!lista || lista.length === 0) {
        tbody.html('<tr><td colspan="8" class="text-center text-muted py-3">Nenhum fornecedor localizado com o filtro informado.</td></tr>');
        return;
    }

    lista.forEach(f => {
        const cod = f.codigo;
        const razao = f.razao_social || '-';
        const fantasia = f.nome_fantasia || '-';
        const pessoa = (f.fis_jur === 'F' || f.tipo === 'F') ? 'Física' : 'Jurídica';
        const consumo = (f.para_consumo === 'S') ? 'Sim' : 'Não';
        const contrib = (f.contrib === 'S') ? 'Sim' : 'Não';
        const ativo = (f.ativo === 'S') ? 'Sim' : 'Não';

        const tr = `
            <tr class="fornecedor-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${razao}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td><strong>${razao}</strong></td>
                <td class="text-muted small">${fantasia}</td>
                <td><span class="badge badge-light border">${pessoa}</span></td>
                <td class="text-center">${consumo}</td>
                <td class="text-center">${contrib}</td>
                <td class="text-center"><span class="badge badge-${ativo === 'Sim' ? 'success' : 'secondary'}">${ativo}</span></td>
                <td class="text-center" style="width: 70px;">
                    <button type="button" class="btn btn-xs btn-warning btn-edit-fornecedor" data-id="${cod}" title="Alterar Fornecedor">
                        <i class="fas fa-edit"></i>
                    </button>
                </td>
            </tr>
        `;
        tbody.append(tr);
    });
}

/**
 * Carrega dados do fornecedor e abre o modal de edição direta (padrão entry_notes / payments)
 */
async function abrirEdicaoFornecedor(fornecedorId) {
    if (!fornecedorId) return;

    $('#modal-busca-fornecedor-ofx').modal('hide');
    setTimeout(async () => {
        $('#modal-edit_fornecedor').modal('show');
        try {
            const resp = await api_get(`/fornecedor/${fornecedorId}`);
            if (resp && (resp.codigo || resp.data)) {
                const f = resp.data || resp;
                $('#editFornCodigo').val(f.codigo);
                const tipoFisJur = f.tipo || f.fis_jur || 'J';
                $(`input[name="editFornTipo"][value="${tipoFisJur}"]`).prop('checked', true);
                $(`input[name="editFornAtivo"][value="${f.ativo || 'S'}"]`).prop('checked', true);
                $(`input[name="editFornContrib"][value="${f.contrib || 'S'}"]`).prop('checked', true);
                $('#editFornDoc').val(f.cnpj || f.cgc_cpf || f.doc || '');
                $('#editFornRazao').val(f.razao_social || '');
                $('#editFornFantasia').val(f.nome_fantasia || '');
                $('#editFornTelefone').val(f.telefone || '');
                $('#editFornEmail').val(f.email || '');
                $('#editFornPix').val(f.chave_pix || '');
                $('#editFornCep').val(f.cep || '');
                $('#editFornLogradouro').val(f.endereco || f.logradouro || '');
                $('#editFornNumero').val(f.numero || '');
                $('#editFornBairro').val(f.bairro || '');
                $('#editFornCidade').val(f.cidade || '');
                $('#editFornEstado').val(f.estado || '');
            } else {
                Swal.fire('Aviso', 'Erro ao carregar dados do fornecedor.', 'warning');
            }
        } catch (err) {
            console.error('Erro ao buscar dados do fornecedor:', err);
            Swal.fire('Erro', 'Não foi possível carregar dados do fornecedor.', 'error');
        }
    }, 350);
}

/**
 * Salva as alterações do fornecedor via PUT e atualiza a seleção no formulário
 */
async function salvarEdicaoFornecedor() {
    const codigo = $('#editFornCodigo').val();
    if (!codigo) {
        Swal.fire('Atenção', 'Código do fornecedor não encontrado.', 'warning');
        return;
    }

    const doc = $('#editFornDoc').val().trim();
    const razao = $('#editFornRazao').val().trim();

    if (!doc || !razao) {
        Swal.fire('Atenção', 'Preencha o documento e a razão social do fornecedor.', 'warning');
        return;
    }

    const body = {
        codigo: codigo,
        tipo: $('input[name="editFornTipo"]:checked').val() || 'J',
        ativo: $('input[name="editFornAtivo"]:checked').val() || 'S',
        contrib: $('input[name="editFornContrib"]:checked').val() || 'S',
        cnpj: doc,
        razao_social: razao,
        nome_fantasia: $('#editFornFantasia').val().trim() || razao,
        telefone: $('#editFornTelefone').val().trim(),
        email: $('#editFornEmail').val().trim(),
        chave_pix: $('#editFornPix').val().trim(),
        cep: $('#editFornCep').val().trim(),
        endereco: $('#editFornLogradouro').val().trim(),
        numero: $('#editFornNumero').val().trim(),
        bairro: $('#editFornBairro').val().trim(),
        cidade: $('#editFornCidade').val().trim(),
        estado: $('#editFornEstado').val().trim().toUpperCase()
    };

    try {
        await gravarApi('PUT', '/fornecedor/' + codigo, body);

        // Define a seleção no formulário de novo lançamento
        $('#novoPessoaId').val(codigo);
        $('#novoPessoaNome').val(`${codigo} - ${razao}`);

        fecharModalAuxiliarEReabrirVinc('#modal-edit_fornecedor');
        Swal.fire({
            icon: 'success',
            title: 'Fornecedor Atualizado',
            text: `Fornecedor #${codigo} atualizado e selecionado com sucesso!`,
            timer: 2000,
            showConfirmButton: false
        });
    } catch (err) {
        console.error('Erro ao salvar fornecedor:', err);
        avisarErroGravacao(err, 'Erro', 'Erro ao salvar alterações do fornecedor.');
    }
}

/**
 * Busca de clientes (Padrão work_order / receipts)
 * Colunas: Cód, Nome/Razão, Apelido, CPF/CNPJ, Cidade/UF, Status, Ações (com edição)
 */
async function carregarBuscaCliente(termo = '') {
    const tbody = $('#corpoBuscaCliente');
    tbody.html('<tr><td colspan="7" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando clientes...</td></tr>');

    try {
        const resp = await api_get('/cliente/', {
            texto: termo,
            limit: 100,
            ativo: 'S'
        });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cacheClientes = lista;
        renderizarTabelaClientes(lista);
    } catch (e) {
        console.error('Erro ao buscar clientes:', e);
        tbody.html('<tr><td colspan="7" class="text-center text-danger py-3">Erro ao buscar clientes.</td></tr>');
    }
}

function renderizarTabelaClientes(lista) {
    const tbody = $('#corpoBuscaCliente');
    tbody.empty();

    if (!lista || lista.length === 0) {
        tbody.html('<tr><td colspan="7" class="text-center text-muted py-3">Nenhum cliente localizado com o filtro informado.</td></tr>');
        return;
    }

    lista.forEach(c => {
        const cod = c.codigo;
        const nome = c.nome || c.razao_social || '-';
        const apelido = c.apelido || c.nome_fantasia || '-';
        const doc = c.doc || c.cpf || c.cnpj || '-';
        const cidadeUf = (c.cidade && c.estado) ? `${c.cidade}/${c.estado}` : (c.cidade || c.estado || '-');
        const ativo = (c.ativo === 'S') ? 'Ativo' : 'Inativo';

        const tr = `
            <tr class="cliente-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${nome}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td><strong>${nome}</strong></td>
                <td class="text-muted small">${apelido}</td>
                <td class="font-mono">${doc}</td>
                <td class="small text-muted">${cidadeUf}</td>
                <td class="text-center"><span class="badge badge-${c.ativo === 'S' ? 'success' : 'secondary'}">${ativo}</span></td>
                <td class="text-center" style="width: 70px;">
                    <button type="button" class="btn btn-xs btn-warning btn-edit-cliente" data-id="${cod}" title="Alterar Cliente">
                        <i class="fas fa-edit"></i>
                    </button>
                </td>
            </tr>
        `;
        tbody.append(tr);
    });
}

/**
 * Carrega dados do cliente e abre o modal de edição direta (padrão work_order)
 */
async function abrirEdicaoCliente(clienteId) {
    if (!clienteId) return;

    $('#modal-busca-cliente-ofx').modal('hide');
    setTimeout(async () => {
        $('#modal-edit_cliente').modal('show');
        try {
            const resp = await api_get(`/cliente/${clienteId}`);
            if (resp && (resp.codigo || resp.data)) {
                const c = resp.data || resp;
                $('#editClieCodigo').val(c.codigo);
                const tipoFisJur = c.tipo || c.fis_jur || 'J';
                $(`input[name="editClieTipo"][value="${tipoFisJur}"]`).prop('checked', true);
                $(`input[name="editClieAtivo"][value="${c.ativo || 'S'}"]`).prop('checked', true);
                $('#editClieDoc').val(c.doc || c.cpf || c.cnpj || '');
                $('#editClieNome').val(c.nome || c.razao_social || '');
                $('#editClieApelido').val(c.apelido || c.nome_fantasia || '');
                $('#editClieTelefone').val(c.telefone || '');
                $('#editClieEmail').val(c.email || '');
                $('#editClieCep').val(c.cep || '');
                $('#editClieLogradouro').val(c.logradouro || c.endereco || '');
                $('#editClieNumero').val(c.numero || '');
                $('#editClieBairro').val(c.bairro || '');
                $('#editClieCidade').val(c.cidade || '');
                $('#editClieEstado').val(c.estado || '');
            } else {
                Swal.fire('Aviso', 'Erro ao carregar dados do cliente.', 'warning');
            }
        } catch (err) {
            console.error('Erro ao buscar dados do cliente:', err);
            Swal.fire('Erro', 'Não foi possível carregar dados do cliente.', 'error');
        }
    }, 350);
}

/**
 * Salva as alterações do cliente via PUT e atualiza a seleção no formulário
 */
async function salvarEdicaoCliente() {
    const codigo = $('#editClieCodigo').val();
    if (!codigo) {
        Swal.fire('Atenção', 'Código do cliente não encontrado.', 'warning');
        return;
    }

    const doc = $('#editClieDoc').val().trim();
    const nome = $('#editClieNome').val().trim();

    if (!doc || !nome) {
        Swal.fire('Atenção', 'Preencha o documento e o nome do cliente.', 'warning');
        return;
    }

    const body = {
        codigo: codigo,
        tipo: $('input[name="editClieTipo"]:checked').val() || 'J',
        ativo: $('input[name="editClieAtivo"]:checked').val() || 'S',
        doc: doc,
        nome: nome,
        apelido: $('#editClieApelido').val().trim() || nome,
        telefone: $('#editClieTelefone').val().trim(),
        email: $('#editClieEmail').val().trim(),
        cep: $('#editClieCep').val().trim(),
        endereco: $('#editClieLogradouro').val().trim(),
        numero: $('#editClieNumero').val().trim(),
        bairro: $('#editClieBairro').val().trim(),
        cidade: $('#editClieCidade').val().trim(),
        estado: $('#editClieEstado').val().trim().toUpperCase()
    };

    try {
        await gravarApi('PUT', '/cliente/' + codigo, body);

        // Define a seleção no formulário de novo lançamento
        $('#novoPessoaId').val(codigo);
        $('#novoPessoaNome').val(`${codigo} - ${nome}`);

        fecharModalAuxiliarEReabrirVinc('#modal-edit_cliente');
        Swal.fire({
            icon: 'success',
            title: 'Cliente Atualizado',
            text: `Cliente #${codigo} atualizado e selecionado com sucesso!`,
            timer: 2000,
            showConfirmButton: false
        });
    } catch (err) {
        console.error('Erro ao salvar cliente:', err);
        avisarErroGravacao(err, 'Erro', 'Erro ao salvar alterações do cliente.');
    }
}

/**
 * Salva novo fornecedor diretamente pelo modal rápido
 */
async function salvarNovoFornecedorRapido() {
    const razao = $('#fornRazao').val().trim();
    const doc = $('#fornDoc').val().trim();

    if (!razao) {
        Swal.fire('Atenção', 'Informe a Razão Social ou Nome do fornecedor.', 'warning');
        return;
    }
    if (!doc) {
        Swal.fire('Atenção', 'Informe o CNPJ ou CPF do fornecedor.', 'warning');
        return;
    }

    const payload = {
        fis_jur: $('input[name="fornTipo"]:checked').val() || 'J',
        cnpj: doc,
        razao_social: razao,
        nome_fantasia: $('#fornFantasia').val().trim() || razao,
        telefone: $('#fornTelefone').val().trim(),
        email: $('#fornEmail').val().trim(),
        chave_pix: $('#fornPix').val().trim(),
        cep: $('#fornCep').val().trim(),
        endereco: $('#fornLogradouro').val().trim(),
        numero: $('#fornNumero').val().trim(),
        bairro: $('#fornBairro').val().trim(),
        cidade: $('#fornCidade').val().trim(),
        estado: $('#fornEstado').val().trim().toUpperCase(),
        ativo: 'S'
    };

    try {
        const resp = await gravarApi('POST', '/fornecedor/', payload);
        const novoId = resp.codigo || (resp.data && resp.data.codigo) || resp.id;
        const novoNome = resp.razao_social || resp.nome_fantasia || razao;

        $('#novoPessoaId').val(novoId);
        $('#novoPessoaNome').val(`${novoId} - ${novoNome}`);

        fecharModalAuxiliarEReabrirVinc('#modal-novo_fornecedor');
        Swal.fire('Fornecedor Cadastrado', `Fornecedor ${novoNome} cadastrado e selecionado com sucesso!`, 'success');
    } catch (e) {
        avisarErroGravacao(e, 'Erro ao Cadastrar', 'Não foi possível cadastrar o fornecedor.');
    }
}

/**
 * Salva novo cliente diretamente pelo modal rápido
 */
async function salvarNovoClienteRapido() {
    const nome = $('#clieNome').val().trim();
    const doc = $('#clieDoc').val().trim();

    if (!nome) {
        Swal.fire('Atenção', 'Informe o Nome ou Razão Social do cliente.', 'warning');
        return;
    }
    if (!doc) {
        Swal.fire('Atenção', 'Informe o CPF ou CNPJ do cliente.', 'warning');
        return;
    }

    const payload = {
        tipo: $('input[name="clieTipo"]:checked').val() || 'J',
        doc: doc,
        nome: nome,
        apelido: $('#clieApelido').val().trim() || nome,
        telefone: $('#clieTelefone').val().trim(),
        email: $('#clieEmail').val().trim(),
        cep: $('#clieCep').val().trim(),
        endereco: $('#clieLogradouro').val().trim(),
        numero: $('#clieNumero').val().trim(),
        bairro: $('#clieBairro').val().trim(),
        cidade: $('#clieCidade').val().trim(),
        estado: $('#clieEstado').val().trim().toUpperCase(),
        ativo: 'S'
    };

    try {
        const resp = await gravarApi('POST', '/cliente/', payload);
        const novoId = resp.codigo || (resp.data && resp.data.codigo) || resp.id;
        const novoNome = resp.nome || resp.apelido || nome;

        $('#novoPessoaId').val(novoId);
        $('#novoPessoaNome').val(`${novoId} - ${novoNome}`);

        fecharModalAuxiliarEReabrirVinc('#modal-novo_cliente');
        Swal.fire('Cliente Cadastrado', `Cliente ${novoNome} cadastrado e selecionado com sucesso!`, 'success');
    } catch (e) {
        avisarErroGravacao(e, 'Erro ao Cadastrar', 'Não foi possível cadastrar o cliente.');
    }
}

/**
 * Modal Vendedor / Comprador (Padrão payments/form)
 */
async function carregarBuscaVendedor(termo = '') {
    const tbody = $('#corpoBuscaVendedor');
    tbody.html('<tr><td colspan="6" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando colaboradores...</td></tr>');

    try {
        const resp = await api_get('/colaborador/', { ativo: 'S', limit: 100 });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cacheVendedores = lista;
        renderizarTabelaVendedor(lista, termo);
    } catch (e) {
        console.error('Erro ao carregar colaboradores:', e);
        tbody.html('<tr><td colspan="6" class="text-center text-danger py-3">Erro ao carregar colaboradores.</td></tr>');
    }
}

function renderizarTabelaVendedor(lista, filtro = '') {
    const tbody = $('#corpoBuscaVendedor');
    tbody.empty();

    const filtrados = lista.filter(v => {
        if (!filtro) return true;
        const t = filtro.toLowerCase();
        const cod = (v.codigo || '').toString().toLowerCase();
        const nome = (v.nome || '').toLowerCase();
        const apelido = (v.apelido || '').toLowerCase();
        const cidade = (v.cidade || '').toLowerCase();
        const estado = (v.estado || '').toLowerCase();
        return cod.includes(t) || nome.includes(t) || apelido.includes(t) || cidade.includes(t) || estado.includes(t);
    });

    if (filtrados.length === 0) {
        tbody.html('<tr><td colspan="6" class="text-center text-muted py-3">Nenhum vendedor encontrado.</td></tr>');
        return;
    }

    filtrados.forEach(v => {
        const cod = v.codigo;
        const nome = v.nome || '-';
        const apelido = v.apelido || '-';
        const cidade = v.cidade || '-';
        const estado = v.estado || '-';

        let tipo = '';
        if (v.tipo === 'V') tipo = 'Vendedor';
        else if (v.tipo === 'F') tipo = 'Funcionário';
        else if (v.tipo === 'I') tipo = 'Indicação';
        else if (v.tipo === 'P') tipo = 'Professor';
        else if (v.tipo === 'T') tipo = 'Técnico';
        else tipo = v.tipo_colaborador || v.tipo || 'Vendedor';

        const tr = `
            <tr class="vendedor-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${nome}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td><strong>${nome}</strong></td>
                <td class="text-muted">${apelido}</td>
                <td>${cidade}</td>
                <td class="text-center">${estado}</td>
                <td><span class="badge badge-light border">${tipo}</span></td>
            </tr>
        `;
        tbody.append(tr);
    });
}

/**
 * Modal Centro de Custo (Padrão payments/form)
 */
async function carregarBuscaCentroCusto(termo = '') {
    const tbody = $('#corpoBuscaCentroCusto');
    tbody.html('<tr><td colspan="3" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando centros de custo...</td></tr>');

    try {
        const resp = await api_get('/centro_custo/', { ativo: 'S', limit: 100 });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cacheCentrosCusto = lista;
        renderizarTabelaCentroCusto(lista, termo);
    } catch (e) {
        console.error('Erro ao carregar centros de custo:', e);
        tbody.html('<tr><td colspan="3" class="text-center text-danger py-3">Erro ao carregar centros de custo.</td></tr>');
    }
}

function renderizarTabelaCentroCusto(lista, filtro = '') {
    const tbody = $('#corpoBuscaCentroCusto');
    tbody.empty();

    const filtrados = lista.filter(c => {
        if (!filtro) return true;
        const t = filtro.toLowerCase();
        const cod = (c.codigo || c.id || '').toString().toLowerCase();
        const desc = (c.descricao || c.nome || '').toLowerCase();
        return cod.includes(t) || desc.includes(t);
    });

    if (filtrados.length === 0) {
        tbody.html('<tr><td colspan="3" class="text-center text-muted py-3">Nenhum centro de custo encontrado.</td></tr>');
        return;
    }

    filtrados.forEach(c => {
        const cod = c.codigo || c.id;
        const desc = c.descricao || c.nome || '-';
        const ativo = c.ativo === 'S' ? 'SIM' : 'NÃO';

        const tr = `
            <tr class="centro-custo-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${desc}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td><strong>${desc}</strong></td>
                <td class="text-center"><span class="badge badge-${c.ativo === 'S' ? 'success' : 'secondary'}">${ativo}</span></td>
            </tr>
        `;
        tbody.append(tr);
    });
}

/**
 * Modal Plano Financeiro (Padrão entry_note)
 */
async function carregarBuscaPlanoFin(termo = '') {
    const tbody = $('#corpoBuscaPlanoFin');
    tbody.html('<tr><td colspan="6" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando plano financeiro...</td></tr>');

    try {
        const resp = await api_get('/plano_financeiro/', { ativo: 'S', limit: 100 });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cachePlanosFin = lista;
        renderizarTabelaPlanoFin(lista, termo);
    } catch (e) {
        console.error('Erro ao carregar plano financeiro:', e);
        tbody.html('<tr><td colspan="6" class="text-center text-danger py-3">Erro ao carregar plano financeiro.</td></tr>');
    }
}

function renderizarTabelaPlanoFin(lista, filtro = '') {
    const tbody = $('#corpoBuscaPlanoFin');
    tbody.empty();

    const filtrados = lista.filter(p => {
        if (!filtro) return true;
        const t = filtro.toLowerCase();
        const cod = (p.codigo || p.id || '').toString().toLowerCase();
        const codContabil = (p.cod_contabil || '').toString().toLowerCase();
        const desc = (p.nome || p.descricao || '').toLowerCase();
        return cod.includes(t) || codContabil.includes(t) || desc.includes(t);
    });

    if (filtrados.length === 0) {
        tbody.html('<tr><td colspan="6" class="text-center text-muted py-3">Nenhum plano financeiro encontrado.</td></tr>');
        return;
    }

    filtrados.forEach(p => {
        const cod = p.codigo || p.id;
        const codContabil = p.cod_contabil || '-';
        const desc = p.nome || p.descricao || '-';
        const tipoConta = (p.tipo_conta === 'R' || p.tipo === 'R') ? 'Receita' : ((p.tipo_conta === 'D' || p.tipo === 'D') ? 'Despesa' : (p.tipo_conta || p.tipo || '-'));
        const ativo = (p.ativo === 'S') ? 'Sim' : 'Não';
        
        let dataCad = '-';
        if (p.data_cadastro) {
            dataCad = formatarData(p.data_cadastro);
        }

        const tr = `
            <tr class="plano-fin-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${desc}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td class="font-mono text-muted">${codContabil}</td>
                <td><strong>${desc}</strong></td>
                <td><span class="badge badge-light border">${tipoConta}</span></td>
                <td class="text-center"><span class="badge badge-${p.ativo === 'S' ? 'success' : 'secondary'}">${ativo}</span></td>
                <td class="text-center text-muted small">${dataCad}</td>
            </tr>
        `;
        tbody.append(tr);
    });
}

/**
 * Modal Projetos (Padrão payments/form)
 */
async function carregarBuscaProjeto(termo = '') {
    const tbody = $('#corpoBuscaProjeto');
    tbody.html('<tr><td colspan="3" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando projetos...</td></tr>');

    try {
        const resp = await api_get('/projeto/', { ativo: 'S', limit: 100 });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cacheProjetos = lista;
        renderizarTabelaProjeto(lista, termo);
    } catch (e) {
        console.error('Erro ao carregar projetos:', e);
        tbody.html('<tr><td colspan="3" class="text-center text-danger py-3">Erro ao carregar projetos.</td></tr>');
    }
}

function renderizarTabelaProjeto(lista, filtro = '') {
    const tbody = $('#corpoBuscaProjeto');
    tbody.empty();

    const filtrados = lista.filter(p => {
        if (!filtro) return true;
        const t = filtro.toLowerCase();
        const cod = (p.id_projeto || p.codigo || p.id || '').toString().toLowerCase();
        const desc = (p.descricao || p.nome || '').toLowerCase();
        return cod.includes(t) || desc.includes(t);
    });

    if (filtrados.length === 0) {
        tbody.html('<tr><td colspan="3" class="text-center text-muted py-3">Nenhum projeto encontrado.</td></tr>');
        return;
    }

    filtrados.forEach(p => {
        const cod = p.id_projeto || p.codigo || p.id;
        const desc = p.descricao || p.nome || '-';
        const ativo = p.ativo === 'S' ? 'SIM' : 'NÃO';

        const tr = `
            <tr class="projeto-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${desc}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td><strong>${desc}</strong></td>
                <td class="text-center"><span class="badge badge-${p.ativo === 'S' ? 'success' : 'secondary'}">${ativo}</span></td>
            </tr>
        `;
        tbody.append(tr);
    });
}

/**
 * Modal Atividades do Projeto (Padrão payments/form)
 */
async function carregarBuscaAtividade(projetoId, termo = '') {
    const tbody = $('#corpoBuscaAtividade');
    tbody.html('<tr><td colspan="3" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando atividades...</td></tr>');

    try {
        const resp = await api_get('/projeto_atividade/', {
            ativo: 'S',
            lig_id_projeto: projetoId,
            projeto: projetoId,
            limit: 100
        });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cacheAtividades = lista;
        renderizarTabelaAtividade(lista, termo);
    } catch (e) {
        console.error('Erro ao carregar atividades do projeto:', e);
        tbody.html('<tr><td colspan="3" class="text-center text-danger py-3">Erro ao carregar atividades.</td></tr>');
    }
}

function renderizarTabelaAtividade(lista, filtro = '') {
    const tbody = $('#corpoBuscaAtividade');
    tbody.empty();

    const filtrados = lista.filter(a => {
        if (!filtro) return true;
        const t = filtro.toLowerCase();
        const cod = (a.id_atividade || a.codigo || a.id || '').toString().toLowerCase();
        const desc = (a.descricao || a.nome || '').toLowerCase();
        return cod.includes(t) || desc.includes(t);
    });

    if (filtrados.length === 0) {
        tbody.html('<tr><td colspan="3" class="text-center text-muted py-3">Nenhuma atividade vinculada a este projeto.</td></tr>');
        return;
    }

    filtrados.forEach(a => {
        const cod = a.id_atividade || a.codigo || a.id;
        const desc = a.descricao || a.nome || '-';
        const ativo = a.ativo === 'S' ? 'SIM' : 'NÃO';

        const tr = `
            <tr class="atividade-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${desc}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td><strong>${desc}</strong></td>
                <td class="text-center"><span class="badge badge-${a.ativo === 'S' ? 'success' : 'secondary'}">${ativo}</span></td>
            </tr>
        `;
        tbody.append(tr);
    });
}

/**
 * Modal Tipo de Recebimento / Pagamento (Padrão entry_notes / receipts)
 */
async function carregarBuscaTipoPagto(termo = '') {
    const tbody = $('#corpoBuscaTipoPagto');
    tbody.html('<tr><td colspan="5" class="text-center text-muted py-3"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando tipos...</td></tr>');

    try {
        const resp = await api_get('/tipo_recebimento/', { ativo: 'S', limit: 100 });
        const lista = resp.data || (Array.isArray(resp) ? resp : []);
        cacheTiposPagto = lista;
        renderizarTabelaTipoPagto(lista, termo);
    } catch (e) {
        console.error('Erro ao carregar tipos de recebimento/pagamento:', e);
        tbody.html('<tr><td colspan="5" class="text-center text-danger py-3">Erro ao carregar tipos.</td></tr>');
    }
}

function renderizarTabelaTipoPagto(lista, filtro = '') {
    const tbody = $('#corpoBuscaTipoPagto');
    tbody.empty();

    const filtrados = lista.filter(item => {
        if (!filtro) return true;
        const t = filtro.toLowerCase();
        const cod = (item.codigo || item.id || '').toString().toLowerCase();
        const desc = (item.nome || item.descricao || '').toLowerCase();
        return cod.includes(t) || desc.includes(t);
    });

    if (filtrados.length === 0) {
        tbody.html('<tr><td colspan="5" class="text-center text-muted py-3">Nenhum tipo encontrado.</td></tr>');
        return;
    }

    filtrados.forEach(item => {
        const cod = item.codigo || item.id;
        const desc = item.nome || item.descricao || '-';
        const tipoJuros = item.tipo_juros === 'C' ? 'Composto' : (item.tipo_juros === 'S' ? 'Simples' : (item.tipo_juros || '-'));
        const cobranca = (item.cobranca === 'S') ? 'Sim' : 'Não';
        const ativo = (item.ativo === 'S') ? 'Sim' : 'Não';

        const tr = `
            <tr class="tipo-pagto-item-row" style="cursor: pointer;" data-id="${cod}" data-nome="${desc}">
                <td class="font-weight-bold text-primary">${cod}</td>
                <td><strong>${desc}</strong></td>
                <td><span class="badge badge-light border">${tipoJuros}</span></td>
                <td class="text-center">${cobranca}</td>
                <td class="text-center"><span class="badge badge-${ativo === 'Sim' ? 'success' : 'secondary'}">${ativo}</span></td>
            </tr>
        `;
        tbody.append(tr);
    });
}

async function buscarTitulosVinc() {
    if (!currentVincItem) return;

    const tbody = $('#vincResultadosBody');
    tbody.html('<tr><td colspan="6" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Buscando títulos disponíveis na base...</td></tr>');
    $('#vincPaginationContainer').attr('style', 'display: none !important;');

    const isCredito = currentVincItem.type === 'C' || currentVincItem.amount >= 0;
    const tipo = isCredito ? 'receber' : 'pagar';
    const termo = $('#vincBuscaInput').val() || '';
    const inputVenc = ($('#vincDataVencimento').val() || '').trim();
    const filtroDias = $('#vincFiltroDias').val() || 'mais_menos_3';
    // Se o filtro for 'todos', só considera a data se ela tiver sido explicitamente inserida no inputVenc.
    // Para os demais filtros de dias, se inputVenc estiver vazio, utiliza a data do título que vem do OFX como base padrão.
    const dataVenc = (filtroDias === 'todos') ? inputVenc : (inputVenc || (currentVincItem ? currentVincItem.date : ''));

    const intervalo = calcularIntervaloDatas(dataVenc, filtroDias);

    if (intervalo.texto && intervalo.texto !== 'Todas as datas') {
        $('#vincFiltroInfo').show();
        const nomeOrigemData = isOrigemOpenFinance() ? 'Open Finance' : 'OFX';
        const origemData = inputVenc ? 'vencimento informado' : `data do ${nomeOrigemData}`;
        $('#vincDataRefTexto').html(`Filtrando por <strong>${origemData}</strong>: <strong>${intervalo.texto}</strong>`);
    } else {
        $('#vincFiltroInfo').show();
        $('#vincDataRefTexto').html('Buscando em <strong>todas as datas</strong> (sem restrição de período).');
    }

    const params = {
        tipo: tipo,
        busca: termo,
        limit: 500
    };

    if (intervalo.dtInicio) {
        params.dt_inicio = intervalo.dtInicio;
    }
    if (intervalo.dtFim) {
        params.dt_fim = intervalo.dtFim;
    }

    try {
        const response = await api_get('/conciliacoes/ofx/titulos_abertos', params);

        const titulos = response.titulos || [];
        vincPaginationState.allTitles = titulos;
        openTitlesCache[tipo] = titulos;
        aplicarFiltrosVinc();
    } catch (e) {
        tbody.html('<tr><td colspan="6" class="text-center text-danger py-4">Erro ao buscar títulos no banco de dados.</td></tr>');
    }
}

function aplicarFiltrosVinc() {
    const q = ($('#vincBuscaInput').val() || '').toLowerCase().trim();
    const mostrarBoleto = $('#vincFilterBoleto').is(':checked');
    const isCredito = currentVincItem ? (currentVincItem.type === 'C' || currentVincItem.amount >= 0) : true;

    vincPaginationState.filteredTitles = (vincPaginationState.allTitles || []).filter(t => {
        // Se desmarcado: oculta títulos que possuam número de boleto preenchido (apenas para contas a receber)
        if (isCredito && !mostrarBoleto) {
            const bloqueto = t.NUM_BLOQUETO !== undefined ? t.NUM_BLOQUETO : t.numBloqueto;
            if (temNumeroBoleto(bloqueto)) return false;
        }

        if (q) {
            const doc = (t.DOCUMENTO || '').toLowerCase();
            const hist = (t.HISTORICO || '').toLowerCase();
            const pessoa = (t.PESSOA || '').toLowerCase();
            const val = (t.VALOR || '').toString();
            if (!doc.includes(q) && !hist.includes(q) && !pessoa.includes(q) && !val.includes(q)) {
                return false;
            }
        }

        return true;
    });

    vincPaginationState.page = 1;
    renderVincPage();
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
                <td class="font-mono font-weight-bold" style="width: 110px;">${t.DOCUMENTO || '-'}</td>
                <td class="text-truncate" style="max-width: 200px;" title="${t.PESSOA || '-'}">${t.PESSOA || '-'}</td>
                <td class="text-right font-mono font-weight-bold text-nowrap" style="width: 100px;">${formatarMoeda(t.VALOR)}</td>
                <td class="font-weight-500">${t.HISTORICO || t.DOCUMENTO || `Título #${t.CODIGO}`}</td>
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
    const diffCentavos = Math.abs(Math.round(bankAmount * 100) - Math.round(titleAmount * 100));

    const previewBox = $('#vincPreviewBox');
    previewBox.show();

    if (diffCentavos === 0) {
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

async function confirmarVinculo() {
    if ((!currentVincItem && !currentVincMultiItems) || !viewState.data) return;

    // Se estiver em modo de múltiplos não identificados para novo título
    if (currentVincMultiItems && currentVincMultiItems.length > 1) {
        await confirmarVinculoMultiploNovo();
        return;
    }

    const activeTab = $('#vincTabs .nav-link.active').attr('id');
    const isCredito = currentVincItem.type === 'C' || currentVincItem.amount >= 0;
    const bankAmount = Math.abs(parseFloat(currentVincItem.rawAmount || currentVincItem.amount || 0));

    if (activeTab === 'tab-vinc-existente') {
        if (!currentVincSelectedTitle) {
            Swal.fire('Atenção', 'Por favor, selecione um título na lista para vincular.', 'warning');
            return;
        }

        // Validação estrita: recebimento só vincula a receber, pagamento só a pagar
        const tipoTituloSel = (currentVincSelectedTitle.TIPO_TITULO || (currentVincSelectedTitle.FORNECEDOR !== undefined ? 'pagar' : 'receber')).toLowerCase();
        if (isCredito && tipoTituloSel !== 'receber') {
            Swal.fire('Incompatibilidade de Tipo', 'Lançamento bancário do tipo Recebimento (Crédito) só pode ser vinculado a títulos de Contas a Receber.', 'error');
            return;
        }
        if (!isCredito && tipoTituloSel !== 'pagar') {
            Swal.fire('Incompatibilidade de Tipo', 'Lançamento bancário do tipo Pagamento (Débito) só pode ser vinculado a títulos de Contas a Pagar.', 'error');
            return;
        }

        // Remove do unmatched
        const idxUnmatched = (viewState.data.unmatched || []).findIndex(m => m.bankId.toString() === currentVincItem.bankId.toString());
        if (idxUnmatched !== -1) {
            viewState.data.unmatched.splice(idxUnmatched, 1);
        }

        const titleAmount = parseFloat(currentVincSelectedTitle.VALOR);
        const diff = isCredito ? (bankAmount - titleAmount) : (titleAmount - bankAmount);
        const diffCentavos = Math.abs(Math.round(bankAmount * 100) - Math.round(titleAmount * 100));
        const isExato = diffCentavos === 0;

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
            status: isExato ? 'matched' : 'partial',
            manuallyCorrected: true
        };

        if (isExato) {
            viewState.data.matched = viewState.data.matched || [];
            viewState.data.matched.push(novoVinculo);
            Swal.fire('Sucesso', 'Lançamento vinculado e localizado com sucesso!', 'success');
        } else {
            viewState.data.partial = viewState.data.partial || [];
            viewState.data.partial.push(novoVinculo);
            Swal.fire('Atenção aos Valores', 'Lançamento vinculado com divergência. Utilize o botão "Ajustar" para aplicar desconto, juros ou multa.', 'info');
        }
    } else {
        // Aba "Criar Novo Título Rápido" - tipo estritamente definido pelo extrato OFX
        const tipoTitulo = isCredito ? 'receber' : 'pagar';
        const filial = $('#novoFilial').val();
        const pessoaId = $('#novoPessoaId').val();
        const planoContaId = $('#novoPlanoContaId').val();
        const centroCustoId = $('#novoCentroCustoId').val();
        const tipoPagtoId = $('#novoTipoPagtoId').val();
        const vencimento = $('#novoVencimento').val();
        const valor = parseFloat($('#novoValor').val());
        const historico = $('#novoHistorico').val().trim();
        const docDigitado = $('#novoDocumento').val().trim();
        const prefixo = getPrefixoOrigem();
        const docSugerido = currentVincItem.checknum || currentVincItem.refnum || (currentVincItem.idRegistro ? `${prefixo}-${currentVincItem.idRegistro}` : `${prefixo}-${currentVincItem.bankId}`);
        const documento = docDigitado || docSugerido;
        const dataLancamento = $('#novoDataLancamento').val() || new Date().toISOString().substring(0, 10);
        const competencia = $('#novoCompetencia').val().trim() || `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`;
        const vendedorId = $('#novoVendedorId').val() || null;
        const projetoId = $('#novoProjetoId').val() || null;
        const atividadeId = $('#novoAtividadeId').val() || null;

        // Validações dos campos obrigatórios
        if (!filial) {
            Swal.fire('Atenção', 'Por favor, selecione a Filial / Empresa.', 'warning');
            return;
        }
        if (!pessoaId) {
            const rotuloPessoa = tipoTitulo === 'pagar' ? 'o Fornecedor' : 'o Cliente';
            Swal.fire('Atenção', `Por favor, selecione ou cadastre ${rotuloPessoa}.`, 'warning');
            return;
        }
        if (!planoContaId) {
            Swal.fire('Atenção', 'Por favor, selecione o Plano Financeiro.', 'warning');
            return;
        }
        if (!centroCustoId) {
            Swal.fire('Atenção', 'Por favor, selecione o Centro de Custo.', 'warning');
            return;
        }
        if (!tipoPagtoId) {
            const rotuloTipo = tipoTitulo === 'pagar' ? 'o Tipo de Pagamento' : 'o Tipo de Recebimento';
            Swal.fire('Atenção', `Por favor, selecione ${rotuloTipo}.`, 'warning');
            return;
        }
        if (!vencimento) {
            Swal.fire('Atenção', 'Por favor, informe a Data de Vencimento.', 'warning');
            return;
        }
        if (isNaN(valor) || valor <= 0) {
            Swal.fire('Atenção', 'Por favor, informe um Valor válido maior que zero.', 'warning');
            return;
        }
        if (!historico) {
            Swal.fire('Atenção', 'Por favor, informe o Histórico do lançamento.', 'warning');
            return;
        }

        const btnConfirmar = $('#btnConfirmarVinculo');
        const txtOriginal = btnConfirmar.html();
        btnConfirmar.html('<i class="fas fa-spinner fa-spin mr-1"></i> Criando título e vinculando...').prop('disabled', true);

        let tituloCriadoId = null;
        let pessoaNome = $('#novoPessoaNome').val().trim();

        // Envia requisição para a API criar o título diretamente em ct_pagar ou ct_receb
        try {
            if (tipoTitulo === 'pagar') {
                const payloadPagar = {
                    filial: parseInt(filial) || 0,
                    documento: documento,
                    fornecedor: parseInt(pessoaId) || 0,
                    centro_custo: parseInt(planoContaId) || 0, // No ct_pagar, CENTRO_CUSTO é o plano financeiro
                    depart: parseInt(centroCustoId) || 0,      // e DEPART é o centro de custo
                    comprador: vendedorId ? parseInt(vendedorId) : 0,
                    tipo_pagamento: parseInt(tipoPagtoId) || 0,
                    id_projeto: projetoId ? parseInt(projetoId) : null,
                    id_atividade: atividadeId ? parseInt(atividadeId) : null,
                    vencimento: vencimento,
                    data_lancamento: dataLancamento,
                    competencia: competencia,
                    valor: valor,
                    historico: historico,
                    chave_mvto: 0,
                    serie: 0,
                    parcela: 1,
                    parcial: "N",
                    valor_pago: 0,
                    data_pagamento: null,
                    desconto: 0,
                    juros: 0,
                    agrup_destino: 0
                };
                const res = await gravarApi('POST', '/contas_pagar', payloadPagar);
                tituloCriadoId = res && (res.codigo || (res.data && res.data.codigo) || res.id || (res.data && res.data.id));
                if (!tituloCriadoId) {
                    throw new Error(res && res.message ? res.message : 'A API não retornou o código do título de contas a pagar criado.');
                }
            } else {
                const payloadReceber = {
                    filial: parseInt(filial) || 0,
                    documento: documento,
                    cliente: parseInt(pessoaId) || 0,
                    plano_financeiro: parseInt(planoContaId) || 0, // No ct_receb, CENTRO_CUSTO é o plano financeiro
                    centro_custo: parseInt(centroCustoId) || 0,    // e DEPART é o centro de custo
                    vendedor: vendedorId ? parseInt(vendedorId) : 0,
                    tipo_recebimento: parseInt(tipoPagtoId) || 0,
                    id_projeto: projetoId ? parseInt(projetoId) : null,
                    id_atividade: atividadeId ? parseInt(atividadeId) : null,
                    vencimento: vencimento,
                    data_lancamento: dataLancamento,
                    competencia: competencia,
                    valor: valor,
                    historico: historico,
                    serie: 0,
                    parcela: 1,
                    parcial: "N",
                    valor_pago: 0,
                    data_pagamento: null,
                    desconto: 0,
                    juros: 0,
                    multa: 0,
                    agrup_destino: 0,
                    impres_duplic: "N",
                    impresso: "N",
                    em_remessa: "N"
                };
                const res = await gravarApi('POST', '/contas_receber', payloadReceber);
                tituloCriadoId = res && (res.codigo || (res.data && res.data.codigo) || res.id || (res.data && res.data.id));
                if (!tituloCriadoId) {
                    throw new Error(res && res.message ? res.message : 'A API não retornou o código do título de contas a receber criado.');
                }
            }
        } catch (e) {
            console.error('Erro ao gravar título na API:', e);
            btnConfirmar.html(txtOriginal).prop('disabled', false);
            avisarErroGravacao(e, 'Erro ao Gravar Título', 'Ocorreu um erro ao cadastrar o título financeiro no sistema.');
            return;
        } finally {
            btnConfirmar.html(txtOriginal).prop('disabled', false);
        }

        // Remove do unmatched
        const idxUnmatched = (viewState.data.unmatched || []).findIndex(m => m.bankId.toString() === currentVincItem.bankId.toString());
        if (idxUnmatched !== -1) {
            viewState.data.unmatched.splice(idxUnmatched, 1);
        }

        const diff = Math.abs(bankAmount - valor);
        const diffCentavos = Math.abs(Math.round(bankAmount * 100) - Math.round(valor * 100));
        const isExato = diffCentavos === 0;

        const novoVinculo = {
            bankId: currentVincItem.bankId,
            idRegistro: currentVincItem.idRegistro,
            date: currentVincItem.date,
            desc: currentVincItem.desc,
            amount: currentVincItem.amount,
            rawAmount: currentVincItem.rawAmount,
            type: currentVincItem.type,
            title: {
                id: tituloCriadoId,
                desc: historico,
                person: pessoaNome,
                doc: documento,
                amount: isCredito ? valor : -valor,
                rawAmount: valor,
                dueDate: vencimento,
                type: tipoTitulo
            },
            diff: diff,
            status: isExato ? 'matched' : 'partial',
            manuallyCorrected: true
        };

        if (isExato) {
            viewState.data.matched = viewState.data.matched || [];
            viewState.data.matched.push(novoVinculo);
            Swal.fire('Título Criado com Sucesso', `Título #${tituloCriadoId} (Doc: ${documento}) gravado no ${tipoTitulo === 'pagar' ? 'ct_pagar' : 'ct_receb'} e vinculado!`, 'success');
        } else {
            viewState.data.partial = viewState.data.partial || [];
            viewState.data.partial.push(novoVinculo);
            Swal.fire('Título Criado com Divergência', `Título #${tituloCriadoId} (Doc: ${documento}) gravado no ${tipoTitulo === 'pagar' ? 'ct_pagar' : 'ct_receb'} com divergência de valor com o extrato.`, 'info');
        }
    }

    $('#modalVincular').modal('hide');
    atualizarResumos();
    renderizarTabelas();
    salvarEstadoLocal();
}

/**
 * Confirmação da criação de novo título vinculando múltiplos lançamentos não identificados
 */
async function confirmarVinculoMultiploNovo() {
    if (!currentVincMultiItems || currentVincMultiItems.length <= 1 || !viewState.data) return;

    const items = currentVincMultiItems;
    const isCredito = items[0].type === 'C' || items[0].amount >= 0;
    const tipoTitulo = isCredito ? 'receber' : 'pagar';
    const totalBankAmount = items.reduce((acc, i) => acc + Math.abs(parseFloat(i.rawAmount || i.amount || 0)), 0);

    const filial = $('#novoFilial').val();
    const pessoaId = $('#novoPessoaId').val();
    const planoContaId = $('#novoPlanoContaId').val();
    const centroCustoId = $('#novoCentroCustoId').val();
    const tipoPagtoId = $('#novoTipoPagtoId').val();
    const vencimento = $('#novoVencimento').val();
    const valor = parseFloat($('#novoValor').val());
    const historico = $('#novoHistorico').val().trim();
    const docDigitado = $('#novoDocumento').val().trim();
    const docSugerido = `${getPrefixoOrigem()}-MULT-${items.length}`;
    const documento = docDigitado || docSugerido;
    const dataLancamento = $('#novoDataLancamento').val() || new Date().toISOString().substring(0, 10);
    const competencia = $('#novoCompetencia').val().trim() || `${String(new Date().getMonth() + 1).padStart(2, '0')}/${new Date().getFullYear()}`;
    const vendedorId = $('#novoVendedorId').val() || null;
    const projetoId = $('#novoProjetoId').val() || null;
    const atividadeId = $('#novoAtividadeId').val() || null;

    // Validações dos campos obrigatórios
    if (!filial) {
        Swal.fire('Atenção', 'Por favor, selecione a Filial / Empresa.', 'warning');
        return;
    }
    if (!pessoaId) {
        const rotuloPessoa = tipoTitulo === 'pagar' ? 'o Fornecedor' : 'o Cliente';
        Swal.fire('Atenção', `Por favor, selecione ou cadastre ${rotuloPessoa}.`, 'warning');
        return;
    }
    if (!planoContaId) {
        Swal.fire('Atenção', 'Por favor, selecione o Plano Financeiro.', 'warning');
        return;
    }
    if (!centroCustoId) {
        Swal.fire('Atenção', 'Por favor, selecione o Centro de Custo.', 'warning');
        return;
    }
    if (!tipoPagtoId) {
        const rotuloTipo = tipoTitulo === 'pagar' ? 'o Tipo de Pagamento' : 'o Tipo de Recebimento';
        Swal.fire('Atenção', `Por favor, selecione ${rotuloTipo}.`, 'warning');
        return;
    }
    if (!vencimento) {
        Swal.fire('Atenção', 'Por favor, informe a Data de Vencimento.', 'warning');
        return;
    }
    if (isNaN(valor) || valor <= 0) {
        Swal.fire('Atenção', 'Por favor, informe um Valor válido maior que zero.', 'warning');
        return;
    }
    if (!historico) {
        Swal.fire('Atenção', 'Por favor, informe o Histórico do lançamento.', 'warning');
        return;
    }

    const btnConfirmar = $('#btnConfirmarVinculo');
    const txtOriginal = btnConfirmar.html();
    btnConfirmar.html('<i class="fas fa-spinner fa-spin mr-1"></i> Criando título e vinculando...').prop('disabled', true);

    let tituloCriadoId = null;
    let pessoaNome = $('#novoPessoaNome').val().trim();

    try {
        if (tipoTitulo === 'pagar') {
            const payloadPagar = {
                filial: parseInt(filial) || 0,
                documento: documento,
                fornecedor: parseInt(pessoaId) || 0,
                centro_custo: parseInt(planoContaId) || 0,
                depart: parseInt(centroCustoId) || 0,
                comprador: vendedorId ? parseInt(vendedorId) : 0,
                tipo_pagamento: parseInt(tipoPagtoId) || 0,
                id_projeto: projetoId ? parseInt(projetoId) : null,
                id_atividade: atividadeId ? parseInt(atividadeId) : null,
                vencimento: vencimento,
                data_lancamento: dataLancamento,
                competencia: competencia,
                valor: valor,
                historico: historico,
                chave_mvto: 0,
                serie: 0,
                parcela: 1,
                parcial: "N",
                valor_pago: 0,
                data_pagamento: null,
                desconto: 0,
                juros: 0,
                agrup_destino: 0
            };
            const res = await gravarApi('POST', '/contas_pagar', payloadPagar);
            tituloCriadoId = res && (res.codigo || (res.data && res.data.codigo) || res.id || (res.data && res.data.id));
            if (!tituloCriadoId) {
                throw new Error(res && res.message ? res.message : 'A API não retornou o código do título de contas a pagar criado.');
            }
        } else {
            const payloadReceber = {
                filial: parseInt(filial) || 0,
                documento: documento,
                cliente: parseInt(pessoaId) || 0,
                plano_financeiro: parseInt(planoContaId) || 0,
                centro_custo: parseInt(centroCustoId) || 0,
                vendedor: vendedorId ? parseInt(vendedorId) : 0,
                tipo_recebimento: parseInt(tipoPagtoId) || 0,
                id_projeto: projetoId ? parseInt(projetoId) : null,
                id_atividade: atividadeId ? parseInt(atividadeId) : null,
                vencimento: vencimento,
                data_lancamento: dataLancamento,
                competencia: competencia,
                valor: valor,
                historico: historico,
                serie: 0,
                parcela: 1,
                parcial: "N",
                valor_pago: 0,
                data_pagamento: null,
                desconto: 0,
                juros: 0,
                multa: 0,
                agrup_destino: 0,
                impres_duplic: "N",
                impresso: "N",
                em_remessa: "N"
            };
            const res = await gravarApi('POST', '/contas_receber', payloadReceber);
            tituloCriadoId = res && (res.codigo || (res.data && res.data.codigo) || res.id || (res.data && res.data.id));
            if (!tituloCriadoId) {
                throw new Error(res && res.message ? res.message : 'A API não retornou o código do título de contas a receber criado.');
            }
        }
    } catch (e) {
        console.error('Erro ao gravar título na API:', e);
        btnConfirmar.html(txtOriginal).prop('disabled', false);
        avisarErroGravacao(e, 'Erro ao Gravar Título', 'Ocorreu um erro ao cadastrar o título financeiro no sistema.');
        return;
    } finally {
        btnConfirmar.html(txtOriginal).prop('disabled', false);
    }

    // Remove todos os itens selecionados de Não Identificados
    const itemsIdSet = new Set(items.map(i => i.bankId.toString()));
    viewState.data.unmatched = (viewState.data.unmatched || []).filter(m => !itemsIdSet.has(m.bankId.toString()));

    // Limpa a seleção múltipla
    viewState.selectedUnmatchedIds.clear();
    $('#checkAllUnmatched').prop('checked', false);

    const diff = Math.abs(totalBankAmount - valor);
    const diffCentavos = Math.abs(Math.round(totalBankAmount * 100) - Math.round(valor * 100));
    const isExato = diffCentavos === 0;

    const itemMultiBank = {
        bankId: items[0].bankId,
        idRegistro: items.map(i => i.idRegistro).filter(Boolean).join(', ') || null,
        date: vencimento,
        desc: `${items.length} lançamentos vinculados (${items.map(i => i.desc).slice(0, 2).join(', ')}${items.length > 2 ? '...' : ''})`,
        amount: isCredito ? totalBankAmount : -totalBankAmount,
        rawAmount: totalBankAmount,
        type: items[0].type,
        multiBank: true,
        bankList: items.map(i => ({
            bankId: i.bankId,
            idRegistro: i.idRegistro,
            date: i.date,
            desc: i.desc,
            amount: i.amount,
            rawAmount: i.rawAmount,
            type: i.type
        })),
        title: {
            id: tituloCriadoId,
            desc: historico,
            person: pessoaNome,
            doc: documento,
            amount: isCredito ? valor : -valor,
            rawAmount: valor,
            dueDate: vencimento,
            type: tipoTitulo
        },
        diff: diff,
        status: isExato ? 'matched' : 'partial',
        manuallyCorrected: true
    };

    if (isExato) {
        viewState.data.matched = viewState.data.matched || [];
        viewState.data.matched.push(itemMultiBank);
        Swal.fire('Título Criado com Sucesso', `Título #${tituloCriadoId} (Doc: ${documento}) gravado no ${tipoTitulo === 'pagar' ? 'ct_pagar' : 'ct_receb'} e vinculado aos ${items.length} lançamentos bancários!`, 'success');
    } else {
        viewState.data.partial = viewState.data.partial || [];
        viewState.data.partial.push(itemMultiBank);
        Swal.fire('Título Criado com Divergência', `Título #${tituloCriadoId} gravado com divergência de valor com a soma dos lançamentos do extrato.`, 'info');
    }

    currentVincMultiItems = null;
    $('#modalVincular').modal('hide');
    atualizarResumos();
    renderizarTabelas();
    salvarEstadoLocal();
    atualizarBotaoMultiplosUnmatched();
}

/**
 * Abre o modal de vinculação configurado exclusivamente para múltiplos lançamentos não identificados
 */
async function openVincularMultiplos(selectedItems) {
    if (!viewState.data || !Array.isArray(selectedItems) || selectedItems.length <= 1) return;

    currentVincMultiItems = selectedItems;
    currentVincItem = null;
    currentVincSelectedTitle = null;

    const isCredito = selectedItems[0].type === 'C' || selectedItems[0].amount >= 0;
    const totalBankAmount = selectedItems.reduce((acc, i) => acc + Math.abs(parseFloat(i.rawAmount || i.amount || 0)), 0);
    const hoje = new Date();
    const dataHojeIso = hoje.toISOString().substring(0, 10);
    const mesAtual = String(hoje.getMonth() + 1).padStart(2, '0');
    const anoAtual = hoje.getFullYear();
    const tipoPadrao = isCredito ? 'receber' : 'pagar';

    $('#modalVincularLabel').html(`<i class="fas fa-plus-circle mr-2 text-primary"></i>Criar Novo Título para Múltiplos Lançamentos (${selectedItems.length})`);
    $('#thVincPessoa').text(isCredito ? 'Cliente' : 'Fornecedor');

    const listaDescs = selectedItems.map(i => i.desc).filter(Boolean);
    const descConsolidada = `${selectedItems.length} lançamentos selecionados (${listaDescs.slice(0, 2).join(', ')}${listaDescs.length > 2 ? '...' : ''})`;
    $('#vincDescBanco').text(descConsolidada);

    const datasOrdenadas = [...selectedItems].map(i => i.date).filter(Boolean).sort();
    const dataExibicao = datasOrdenadas.length > 1 && datasOrdenadas[0] !== datasOrdenadas[datasOrdenadas.length - 1]
        ? `${formatarData(datasOrdenadas[0])} a ${formatarData(datasOrdenadas[datasOrdenadas.length - 1])}`
        : formatarData(datasOrdenadas[0] || dataHojeIso);
    $('#vincData').text(dataExibicao);
    $('#vincValor').text(formatarMoeda(isCredito ? totalBankAmount : -totalBankAmount));

    // Quando mais de um não identificado está selecionado, só pode ser criado novo título:
    // Oculta a aba de busca e ativa a aba de criação de novo título
    $('#nav-item-vinc-existente').hide();
    $('#tab-vinc-novo').tab('show');
    $('#vincMultiQtd').text(selectedItems.length);
    $('#vincMultiAviso').show();

    $('#novoTipo').val(tipoPadrao).prop('disabled', true);
    if (isCredito) {
        $('#novoTipoAjuda').text('Lançamentos bancários de recebimento (Crédito): restrito obrigatoriamente a Contas a Receber');
    } else {
        $('#novoTipoAjuda').text('Lançamentos bancários de pagamento (Débito): restrito obrigatoriamente a Contas a Pagar');
    }

    $('#novoDataLancamento').val(dataHojeIso);
    $('#novoCompetencia').val(`${mesAtual}/${anoAtual}`);
    $('#novoVencimento').val(datasOrdenadas[datasOrdenadas.length - 1] || dataHojeIso);
    $('#novoValor').val(totalBankAmount.toFixed(2));

    const historicoSugerido = listaDescs.join(' / ').substring(0, 250);
    $('#novoHistorico').val(historicoSugerido);

    const docSugerido = `${getPrefixoOrigem()}-MULT-${selectedItems.length}`;
    $('#novoDocumento').val(docSugerido);

    $('#novoPessoaId').val('');
    $('#novoPessoaNome').val('');
    $('#novoVendedorId').val('');
    $('#novoVendedorNome').val('');
    $('#novoPlanoContaId').val('');
    $('#novoPlanoContaNome').val('');
    $('#novoCentroCustoId').val('');
    $('#novoCentroCustoNome').val('');
    $('#novoProjetoId').val('');
    $('#novoProjetoNome').val('');
    $('#novoAtividadeId').val('');
    $('#novoAtividadeNome').val('');
    $('#novoTipoPagtoId').val('');
    $('#novoTipoPagtoNome').val('');

    atualizarCamposPorTipoNovo(tipoPadrao);
    await carregarFiliaisNovo();

    $('#btnConfirmarVinculo').html(`<i class="fas fa-plus-circle mr-1"></i> Criar Título e Vincular (${selectedItems.length}) Lançamentos`);

    $('#modalVincular').modal('show');
}

/**
 * Atualiza a visibilidade e o contador do botão de vincular múltiplos não identificados no header
 */
function atualizarBotaoMultiplosUnmatched() {
    const btn = $('#btnVincularMultiplosNovo');
    const count = viewState.selectedUnmatchedIds.size;
    $('#unmatchedSelectedCount').text(count);

    if (count > 1) {
        btn.show();
    } else {
        btn.hide();
    }

    const visibleUnmatched = filtrarItens(viewState.data ? (viewState.data.unmatched || []) : []);
    if (visibleUnmatched.length > 0 && visibleUnmatched.every(item => viewState.selectedUnmatchedIds.has(item.bankId.toString()))) {
        $('#checkAllUnmatched').prop('checked', true).prop('indeterminate', false);
    } else if (count > 0) {
        $('#checkAllUnmatched').prop('checked', false).prop('indeterminate', true);
    } else {
        $('#checkAllUnmatched').prop('checked', false).prop('indeterminate', false);
    }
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

    const isCredito = item.type === 'C' || item.amount >= 0;
    const bankAmount = Math.abs(parseFloat(item.rawAmount || item.amount || 0));

    // Rótulo dinâmico da coluna de pessoa no modal múltiplos (Cliente para receber, Fornecedor para pagar)
    $('#thMultiPessoa').text(isCredito ? 'Cliente' : 'Fornecedor');

    $('#multiDescBanco').text(`${item.desc} (${formatarData(item.date)})`);
    $('#multiValorBanco').text(formatarMoeda(bankAmount));
    $('#multiSumBanco').text(formatarMoeda(bankAmount));
    $('#multiBuscaInput').val('');

    // Inicia campo de vencimento vazio conforme solicitado pelo usuário
    $('#multiDataVencimento').val('');
    $('#multiFiltroDias').val('mais_menos_3');
    $('#multiFilterBoleto').prop('checked', true);

    // O filtro de boletos aplica-se estritamente a Contas a Receber
    if (isCredito) {
        $('#multiFilterBoletoContainer').show();
    } else {
        $('#multiFilterBoletoContainer').hide();
    }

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
    const inputVenc = ($('#multiDataVencimento').val() || '').trim();
    const filtroDias = $('#multiFiltroDias').val() || 'mais_menos_3';
    // Se o filtro for 'todos', só considera a data se ela tiver sido explicitamente inserida no inputVenc.
    // Para os demais filtros de dias, se inputVenc estiver vazio, utiliza a data do lançamento do OFX como base padrão.
    const dataVenc = (filtroDias === 'todos') ? inputVenc : (inputVenc || (currentMultiItem ? currentMultiItem.date : ''));

    const intervalo = calcularIntervaloDatas(dataVenc, filtroDias);

    if (intervalo.texto && intervalo.texto !== 'Todas as datas') {
        $('#multiFiltroInfo').show();
        const nomeOrigemData = isOrigemOpenFinance() ? 'Open Finance' : 'OFX';
        const origemData = inputVenc ? 'vencimento informado' : `data do ${nomeOrigemData}`;
        $('#multiDataRefTexto').html(`Filtrando por <strong>${origemData}</strong>: <strong>${intervalo.texto}</strong>`);
    } else {
        $('#multiFiltroInfo').show();
        $('#multiDataRefTexto').html('Buscando em <strong>todas as datas</strong> (sem restrição de período).');
    }

    const params = {
        tipo: tipo,
        busca: termo,
        limit: 500
    };

    if (intervalo.dtInicio) {
        params.dt_inicio = intervalo.dtInicio;
    }
    if (intervalo.dtFim) {
        params.dt_fim = intervalo.dtFim;
    }

    try {
        const response = await api_get('/conciliacoes/ofx/titulos_abertos', params);

        const titulos = response.titulos || [];
        multiPaginationState.allTitles = titulos;
        openTitlesCache[tipo] = titulos;
        aplicarFiltrosMulti();
    } catch (e) {
        tbody.html('<tr><td colspan="6" class="text-center text-danger py-4">Erro ao carregar títulos.</td></tr>');
    }
}

function aplicarFiltrosMulti() {
    const q = ($('#multiBuscaInput').val() || '').toLowerCase().trim();
    const mostrarBoleto = $('#multiFilterBoleto').is(':checked');
    const isCredito = currentMultiItem ? (currentMultiItem.type === 'C' || currentMultiItem.amount >= 0) : true;

    multiPaginationState.filteredTitles = (multiPaginationState.allTitles || []).filter(t => {
        // Se desmarcado: oculta títulos que possuam número de boleto preenchido (apenas para contas a receber)
        if (isCredito && !mostrarBoleto) {
            const bloqueto = t.NUM_BLOQUETO !== undefined ? t.NUM_BLOQUETO : t.numBloqueto;
            if (temNumeroBoleto(bloqueto)) return false;
        }

        if (q) {
            const doc = (t.DOCUMENTO || '').toLowerCase();
            const hist = (t.HISTORICO || '').toLowerCase();
            const pessoa = (t.PESSOA || '').toLowerCase();
            const val = (t.VALOR || '').toString();
            if (!doc.includes(q) && !hist.includes(q) && !pessoa.includes(q) && !val.includes(q)) {
                return false;
            }
        }

        return true;
    });

    multiPaginationState.page = 1;
    renderMultiPage();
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
                <td class="font-mono font-weight-bold" style="width: 110px;">${t.DOCUMENTO || '-'}</td>
                <td class="text-truncate" style="max-width: 200px;" title="${t.PESSOA || '-'}">${t.PESSOA || '-'}</td>
                <td class="text-right font-mono font-weight-bold text-nowrap" style="width: 100px;">${formatarMoeda(t.VALOR)}</td>
                <td class="font-weight-500">${t.HISTORICO || t.DOCUMENTO || `Título #${t.CODIGO}`}</td>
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

    const diffCentavos = Math.abs(Math.round(bankAmount * 100) - Math.round(sumTitulos * 100));

    $('#multiSumTitulos').text(formatarMoeda(sumTitulos));
    $('#multiQtd').text(qtd);

    const diffBox = $('#multiDiffBox');
    if (diffCentavos === 0 && qtd > 0) {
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
    const tipoEsperado = isCredito ? 'receber' : 'pagar';

    // Validação estrita: todos os títulos precisam coincidir com o tipo do lançamento OFX
    for (const t of selectedList) {
        const tipoTituloSel = (t.TIPO_TITULO || (t.FORNECEDOR !== undefined ? 'pagar' : 'receber')).toLowerCase();
        if (tipoTituloSel !== tipoEsperado) {
            Swal.fire('Incompatibilidade de Tipo', `Lançamento bancário de ${isCredito ? 'Recebimento (Crédito)' : 'Pagamento (Débito)'} só pode ser associado a títulos de Contas a ${isCredito ? 'Receber' : 'Pagar'}.`, 'error');
            return;
        }
    }

    const bankAmount = Math.abs(parseFloat(currentMultiItem.rawAmount || currentMultiItem.amount || 0));
    const sumTitulos = selectedList.reduce((acc, t) => acc + parseFloat(t.VALOR || 0), 0);
    const diff = Math.abs(bankAmount - sumTitulos);

    // Remove do unmatched
    const idxUnmatched = (viewState.data.unmatched || []).findIndex(m => m.bankId.toString() === currentMultiItem.bankId.toString());
    if (idxUnmatched !== -1) {
        viewState.data.unmatched.splice(idxUnmatched, 1);
    }

    const diffCentavos = Math.abs(Math.round(bankAmount * 100) - Math.round(sumTitulos * 100));
    const isExato = diffCentavos === 0;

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
        status: isExato ? 'matched' : 'partial',
        manuallyCorrected: true
    };

    if (isExato) {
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
    salvarEstadoLocal();
}

// =========================================================================
// INICIALIZAÇÃO DA PÁGINA E OUVINTES DE EVENTOS
// =========================================================================
$(document).ready(async function () {
    // 0. Inicializar nomenclatura de acordo com a origem (OFX ou Open Finance)
    aplicarNomenclaturaOrigem();

    // 1. Carregar contas bancárias da empresa e filiais
    carregarContasBancariasEmpresa();
    carregarFiliaisNovo();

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
                // Se estiver no modo Open Finance, procura o último extrato de Open Finance
                let targetExtrato = null;
                if (isOrigemOpenFinance()) {
                    targetExtrato = responseLista.extratos.find(e => (e.ARQUIVO || '').toLowerCase().includes('open finance'));
                }
                if (!targetExtrato) {
                    targetExtrato = responseLista.extratos[0];
                }

                if (targetExtrato) {
                    const ultResponse = await api_get(`/conciliacoes/ofx/${targetExtrato.CODIGO}`);
                    if (ultResponse && ultResponse.success) {
                        renderizarConciliacao(ultResponse);
                        carregou = true;
                    }
                }
            }
        } catch (e) {}
    }

    // Se não houver nenhum extrato carregado e for modo OFX, abrir modal para importar
    if (!carregou) {
        if (!isOrigemOpenFinance()) {
            $('#modalImportarOfx').modal('show');
        } else {
            Swal.fire({
                icon: 'info',
                title: 'Open Finance',
                text: 'Nenhum extrato sincronizado encontrado para esta conta. Clique no botão "Sincronizar Open Finance" para buscar os lançamentos bancários.',
                confirmButtonText: 'Entendido'
            });
        }
    }

    // 3. Ouvintes de eventos nos Cards de Resumo (Filtros por status)
    $(document).on('click', '.ofx-card-filter', function () {
        const status = $(this).data('status');
        viewState.currentFilterStatus = status;
        aplicarVisibilidadeSecoes();
        salvarEstadoLocal();
    });

    // 4. Filtro por tipo (Crédito / Débito / Todos)
    $('#ofxFilterType').on('change', function () {
        viewState.currentTypeFilter = $(this).val();
        renderizarTabelas();
        salvarEstadoLocal();
    });

    // 4.1 Filtro por situação de conciliação (Todos / Não Conciliados / Conciliados)
    $('#ofxFilterConciliado').on('change', function () {
        viewState.conciliadoFilter = $(this).val();
        renderizarTabelas();
        salvarEstadoLocal();
    });

    // 4.2 Filtro de boletos (Desmarcado = oculta títulos com boleto; Marcado = mostra todos)
    $('#ofxFilterBoleto').on('change', function () {
        viewState.mostrarBoletos = $(this).is(':checked');
        renderizarTabelas();
        salvarEstadoLocal();
    });

    // 5. Busca rápida por texto nas tabelas principais
    $('#ofxSearchInput').on('input', function () {
        viewState.searchTerm = $(this).val();
        renderizarTabelas();
        salvarEstadoLocal();
    });

    // 5.1 Conciliar em lote lançamentos do bloco "Localizados" (bloqueia e protege documentos já conciliados)
    $('#btnConciliarBloco').on('click', async function () {
        if (!viewState.data || !Array.isArray(viewState.data.matched) || viewState.data.matched.length === 0) {
            Swal.fire('Aviso', 'Não há lançamentos localizados na tabela para conciliar.', 'info');
            return;
        }

        const matched = viewState.data.matched;

        // Identifica e filtra documentos que já estão previamente conciliados no sistema
        const pendentes = matched.filter(item => {
            const isConciliado = (item.statusDoc || '').toLowerCase() === 'conciliado' 
                || Boolean(item.title && (item.title.isConciliado === true || (item.title.statusDoc || '').toLowerCase() === 'conciliado'));
            return !isConciliado;
        });

        const jaConciliadosCount = matched.length - pendentes.length;

        // Se todos já estiverem conciliados, bloqueia a operação imediatamente
        if (pendentes.length === 0) {
            Swal.fire({
                icon: 'info',
                title: 'Lançamentos Já Conciliados',
                html: `
                    <p class="mb-2">Todos os <b>${matched.length}</b> lançamentos deste bloco já estão com o status <b>Conciliado</b> no sistema.</p>
                    <small class="text-muted"><i class="fas fa-info-circle mr-1 text-primary"></i> Documentos já conciliados não podem ser reprocessados.</small>
                `,
                confirmButtonText: 'Entendido'
            });
            return;
        }

        // Se houver lançamentos pendentes, solicita confirmação destacando que os já conciliados serão preservados
        let confirmHtml = '';
        if (jaConciliadosCount > 0) {
            confirmHtml = `
                <p class="mb-2">Deseja conciliar os <b>${pendentes.length}</b> lançamento(s) pendente(s)?</p>
                <div class="alert alert-light border py-2 px-3 text-left small mb-0">
                    <i class="fas fa-shield-alt text-success mr-1"></i>
                    <b>${jaConciliadosCount}</b> documento(s) já conciliado(s) neste bloco serão <b>preservados intactos</b>.
                </div>
            `;
        } else {
            confirmHtml = `<p>Deseja conciliar todos os <b>${pendentes.length}</b> lançamento(s) localizado(s) deste bloco?</p>`;
        }

        const confirm = await Swal.fire({
            title: 'Conciliar em Lote',
            html: confirmHtml,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-check-double mr-1"></i> Sim, conciliar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#28a745'
        });

        if (!confirm.isConfirmed) return;

        Swal.fire({
            title: 'Conciliando...',
            text: 'Processando lançamentos no sistema financeiro...',
            allowOutsideClick: false,
            didOpen: () => {
                Swal.showLoading();
            }
        });

        try {
            const extratoId = viewState.data.extrato ? viewState.data.extrato.id : $('#extratoIdParam').val();
            const itensPayload = [];
            pendentes.forEach(item => {
                if (item.multiBank && Array.isArray(item.bankList)) {
                    item.bankList.forEach(b => {
                        itensPayload.push({
                            bankId: b.bankId,
                            titleId: item.title ? item.title.id : null,
                            tipoTitulo: item.title ? item.title.type : null,
                            amount: b.amount,
                            ajuste: ajusteDoTitulo(item.title),
                            multi: false
                        });
                    });
                } else {
                    itensPayload.push({
                        bankId: item.bankId,
                        titleId: item.title ? item.title.id : null,
                        tipoTitulo: item.title ? item.title.type : null,
                        amount: item.amount,
                        // Juros/desconto/multa do "Ajustar" vão para o título na baixa
                        ajuste: ajusteDoTitulo(item.title),
                        multi: item.multi === true,
                        titleList: (item.titleList || []).map(t => ({ ...t, ajuste: ajusteDoTitulo(t) }))
                    });
                }
            });

            // Data de hoje no fuso local (toISOString usa UTC e à noite gravaria o dia seguinte)
            const agora = new Date();
            const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
            const resultadoLote = await api_requisicao('POST', '/conciliacoes/ofx/conciliar_lote', {
                extrato_id: extratoId,
                data_conciliacao: hoje,
                itens: itensPayload
            });
            // 403 (permissão) e 409 (título já baixado: nada foi gravado) mostram a mensagem da API
            if (!resultadoLote.ok && [403, 409, 422].includes(resultadoLote.status)) {
                avisarErroApi(resultadoLote, 'Nada foi conciliado');
                return;
            }
            const response = resultadoLote.dados || { success: false };

            if (response && response.success) {
                // Recarrega os dados diretamente do banco de dados via API para garantir
                // que a interface só exiba como conciliado ou baixado o que de fato mudou no banco
                let extratoAtualizado = null;
                try {
                    extratoAtualizado = await api_get(`/conciliacoes/ofx/${extratoId}`);
                } catch (eReload) {
                    console.warn('Erro ao recarregar extrato atualizado do banco de dados:', eReload);
                }

                if (extratoAtualizado && (extratoAtualizado.success || extratoAtualizado.extrato)) {
                    renderizarConciliacao(extratoAtualizado);
                } else {
                    renderizarTabelas();
                }

                Swal.fire({
                    icon: 'success',
                    title: 'Conciliação Concluída!',
                    html: `
                        <p class="mb-1"><b>${response.conciliados || 0}</b> lançamento(s) conciliado(s) com sucesso no banco de dados!</p>
                        ${jaConciliadosCount > 0 ? `<small class="text-muted">${jaConciliadosCount} documento(s) já estavam conciliados e foram preservados.</small>` : ''}
                    `
                });
            } else {
                Swal.fire('Erro na Conciliação', response.message || 'Erro ao processar conciliação.', 'error');
            }
        } catch (err) {
            console.error('Erro ao conciliar bloco:', err);
            Swal.fire('Erro', err.message || 'Erro ao processar conciliação em lote.', 'error');
        }
    });

    // 6. Ouvintes dos campos da aba "Criar Novo Título Rápido"
    $('#novoTipo').on('change', function () {
        const tipo = $(this).val();
        atualizarCamposPorTipoNovo(tipo);
        $('#novoPessoaId').val('');
        $('#novoPessoaNome').val('');
        $('#novoVendedorId').val('');
        $('#novoVendedorNome').val('');
        $('#novoTipoPagtoId').val('');
        $('#novoTipoPagtoNome').val('');
    });

    $('#novoCompetencia').on('input', function () {
        let val = $(this).val().replace(/\D/g, '');
        if (val.length > 2) {
            val = val.substring(0, 2) + '/' + val.substring(2, 6);
        }
        $(this).val(val);
    });

    // Fechamento de qualquer modal auxiliar com reabertura automática do modal de vínculo
    $(document).on('click', '.btn-fechar-reabrir-vinc', function () {
        const modalPai = $(this).closest('.modal');
        modalPai.modal('hide');
        setTimeout(() => {
            $('#modalVincular').modal('show');
        }, 350);
    });

    // 6.1 Busca de Pessoa (Fornecedor ou Cliente)
    $('#btnBuscarPessoaNovo, #novoPessoaNome').on('click', function () {
        const tipo = $('#novoTipo').val();
        if (tipo === 'pagar') {
            $('#buscaFornecedorInput').val('');
            abrirModalAuxiliar('#modal-busca-fornecedor-ofx', () => carregarBuscaFornecedor());
        } else {
            $('#buscaClienteInput').val('');
            abrirModalAuxiliar('#modal-busca-cliente-ofx', () => carregarBuscaCliente());
        }
    });

    $('#btnFiltrarFornecedor').on('click', function () {
        carregarBuscaFornecedor($('#buscaFornecedorInput').val().trim());
    });
    $('#buscaFornecedorInput').on('input keyup', function (e) {
        if (e.type === 'input') {
            const termo = $(this).val().toLowerCase().trim();
            const filtrados = cacheFornecedores.filter(f => {
                const cod = (f.codigo || '').toString().toLowerCase();
                const r = (f.razao_social || '').toLowerCase();
                const fant = (f.nome_fantasia || '').toLowerCase();
                const cnpj = (f.cnpj || f.cgc_cpf || '').toLowerCase();
                return cod.includes(termo) || r.includes(termo) || fant.includes(termo) || cnpj.includes(termo);
            });
            renderizarTabelaFornecedores(filtrados);
        }
        if (e.key === 'Enter') carregarBuscaFornecedor($(this).val().trim());
    });

    $(document).on('click', '.fornecedor-item-row', function (e) {
        if ($(e.target).closest('.btn-edit-fornecedor').length) return;
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoPessoaId').val(id);
        $('#novoPessoaNome').val(`${id} - ${nome}`);
        fecharModalAuxiliarEReabrirVinc('#modal-busca-fornecedor-ofx');
    });

    $(document).on('click', '.btn-edit-fornecedor', function (e) {
        e.stopPropagation();
        const id = $(this).data('id');
        abrirEdicaoFornecedor(id);
    });

    $('#btnSalvarEditFornecedor').on('click', function () {
        salvarEdicaoFornecedor();
    });

    $('#btnAbrirNovoFornecedorModal').on('click', function () {
        $('#modal-busca-fornecedor-ofx').modal('hide');
        setTimeout(() => {
            $('#fornDoc, #fornRazao, #fornFantasia, #fornTelefone, #fornEmail, #fornPix, #fornCep, #fornLogradouro, #fornNumero, #fornBairro, #fornCidade, #fornEstado').val('');
            $('#modal-novo_fornecedor').modal('show');
        }, 350);
    });

    $('#btnFiltrarCliente').on('click', function () {
        carregarBuscaCliente($('#buscaClienteInput').val().trim());
    });
    $('#buscaClienteInput').on('input keyup', function (e) {
        if (e.type === 'input') {
            const termo = $(this).val().toLowerCase().trim();
            const filtrados = cacheClientes.filter(c => {
                const cod = (c.codigo || '').toString().toLowerCase();
                const n = (c.nome || c.razao_social || '').toLowerCase();
                const apel = (c.apelido || c.nome_fantasia || '').toLowerCase();
                const doc = (c.doc || c.cpf || c.cnpj || '').toLowerCase();
                return cod.includes(termo) || n.includes(termo) || apel.includes(termo) || doc.includes(termo);
            });
            renderizarTabelaClientes(filtrados);
        }
        if (e.key === 'Enter') carregarBuscaCliente($(this).val().trim());
    });

    $(document).on('click', '.cliente-item-row', function (e) {
        if ($(e.target).closest('.btn-edit-cliente').length) return;
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoPessoaId').val(id);
        $('#novoPessoaNome').val(`${id} - ${nome}`);
        fecharModalAuxiliarEReabrirVinc('#modal-busca-cliente-ofx');
    });

    $(document).on('click', '.btn-edit-cliente', function (e) {
        e.stopPropagation();
        const id = $(this).data('id');
        abrirEdicaoCliente(id);
    });

    $('#btnSalvarEditCliente').on('click', function () {
        salvarEdicaoCliente();
    });

    $('#btnAbrirNovoClienteModal').on('click', function () {
        $('#modal-busca-cliente-ofx').modal('hide');
        setTimeout(() => {
            $('#clieDoc, #clieNome, #clieApelido, #clieTelefone, #clieEmail, #clieCep, #clieLogradouro, #clieNumero, #clieBairro, #clieCidade, #clieEstado').val('');
            $('#modal-novo_cliente').modal('show');
        }, 350);
    });

    // 6.2 Cadastrar Novo Fornecedor ou Cliente a partir do formulário de novo título
    $('#btnNovoPessoaModal').on('click', function () {
        const tipo = $('#novoTipo').val();
        if (tipo === 'pagar') {
            $('#fornDoc, #fornRazao, #fornFantasia, #fornTelefone, #fornEmail, #fornPix, #fornCep, #fornLogradouro, #fornNumero, #fornBairro, #fornCidade, #fornEstado').val('');
            abrirModalAuxiliar('#modal-novo_fornecedor');
        } else {
            $('#clieDoc, #clieNome, #clieApelido, #clieTelefone, #clieEmail, #clieCep, #clieLogradouro, #clieNumero, #clieBairro, #clieCidade, #clieEstado').val('');
            abrirModalAuxiliar('#modal-novo_cliente');
        }
    });

    $('#btnSalvarNovoFornecedor').on('click', function () {
        salvarNovoFornecedorRapido();
    });

    $('#btnSalvarNovoCliente').on('click', function () {
        salvarNovoClienteRapido();
    });

    // 6.3 Vendedor / Comprador (#modal-vendedor)
    $('#btnBuscarVendedorNovo, #novoVendedorNome').on('click', function () {
        $('#buscaVendedorInput').val('');
        abrirModalAuxiliar('#modal-vendedor', () => carregarBuscaVendedor());
    });

    $('#buscaVendedorInput').on('input', function () {
        renderizarTabelaVendedor(cacheVendedores, $(this).val().trim());
    });

    $(document).on('click', '.vendedor-item-row', function () {
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoVendedorId').val(id);
        $('#novoVendedorNome').val(`${id} - ${nome}`);
        fecharModalAuxiliarEReabrirVinc('#modal-vendedor');
    });

    $('#btnLimparVendedorNovo').on('click', function () {
        $('#novoVendedorId').val('');
        $('#novoVendedorNome').val('');
    });

    // 6.4 Plano de Contas / Plano Financeiro (#modal-plano_financeiro)
    $('#btnBuscarPlanoContaNovo, #novoPlanoContaNome').on('click', function () {
        $('#buscaPlanoFinInput').val('');
        abrirModalAuxiliar('#modal-plano_financeiro', () => carregarBuscaPlanoFin());
    });

    $('#buscaPlanoFinInput').on('input', function () {
        renderizarTabelaPlanoFin(cachePlanosFin, $(this).val().trim());
    });

    $(document).on('click', '.plano-fin-item-row', function () {
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoPlanoContaId').val(id);
        $('#novoPlanoContaNome').val(`${id} - ${nome}`);
        fecharModalAuxiliarEReabrirVinc('#modal-plano_financeiro');
    });

    // 6.5 Centro de Custo (#modal-centro_custo)
    $('#btnBuscarCentroCustoNovo, #novoCentroCustoNome').on('click', function () {
        $('#buscaCentroCustoInput').val('');
        abrirModalAuxiliar('#modal-centro_custo', () => carregarBuscaCentroCusto());
    });

    $('#buscaCentroCustoInput').on('input', function () {
        renderizarTabelaCentroCusto(cacheCentrosCusto, $(this).val().trim());
    });

    $(document).on('click', '.centro-custo-item-row', function () {
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoCentroCustoId').val(id);
        $('#novoCentroCustoNome').val(`${id} - ${nome}`);
        fecharModalAuxiliarEReabrirVinc('#modal-centro_custo');
    });

    // 6.6 Projeto (#modal-projetos)
    $('#btnBuscarProjetoNovo, #novoProjetoNome').on('click', function () {
        $('#buscaProjetoInput').val('');
        abrirModalAuxiliar('#modal-projetos', () => carregarBuscaProjeto());
    });

    $('#buscaProjetoInput').on('input', function () {
        renderizarTabelaProjeto(cacheProjetos, $(this).val().trim());
    });

    $(document).on('click', '.projeto-item-row', function () {
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoProjetoId').val(id);
        $('#novoProjetoNome').val(`${id} - ${nome}`);
        $('#novoAtividadeId').val('');
        $('#novoAtividadeNome').val('');
        $('#novoAtividadeAviso').hide();
        fecharModalAuxiliarEReabrirVinc('#modal-projetos');
    });

    $('#btnLimparProjetoNovo').on('click', function () {
        $('#novoProjetoId').val('');
        $('#novoProjetoNome').val('');
        $('#novoAtividadeId').val('');
        $('#novoAtividadeNome').val('');
        $('#novoAtividadeAviso').hide();
    });

    // 6.7 Atividades (#modal-atividades)
    $('#btnBuscarAtividadeNovo, #novoAtividadeNome').on('click', function () {
        const projId = $('#novoProjetoId').val();
        if (!projId) {
            $('#novoAtividadeAviso').show();
            Swal.fire('Projeto Obrigatório', 'Por favor, selecione primeiro um Projeto para listar suas atividades.', 'warning');
            return;
        }
        $('#novoAtividadeAviso').hide();
        $('#buscaAtividadeInput').val('');
        abrirModalAuxiliar('#modal-atividades', () => carregarBuscaAtividade(projId));
    });

    $('#buscaAtividadeInput').on('input', function () {
        renderizarTabelaAtividade(cacheAtividades, $(this).val().trim());
    });

    $(document).on('click', '.atividade-item-row', function () {
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoAtividadeId').val(id);
        $('#novoAtividadeNome').val(`${id} - ${nome}`);
        fecharModalAuxiliarEReabrirVinc('#modal-atividades');
    });

    $('#btnLimparAtividadeNovo').on('click', function () {
        $('#novoAtividadeId').val('');
        $('#novoAtividadeNome').val('');
    });

    // 6.8 Tipo de Recebimento / Pagamento (#modal-tipo_pagamento_ofx)
    $('#btnBuscarTipoPagtoNovo, #novoTipoPagtoNome').on('click', function () {
        $('#buscaTipoPagtoInput').val('');
        abrirModalAuxiliar('#modal-tipo_pagamento_ofx', () => carregarBuscaTipoPagto());
    });

    $('#buscaTipoPagtoInput').on('input', function () {
        renderizarTabelaTipoPagto(cacheTiposPagto, $(this).val().trim());
    });

    $(document).on('click', '.tipo-pagto-item-row', function () {
        const id = $(this).data('id');
        const nome = $(this).data('nome');
        $('#novoTipoPagtoId').val(id);
        $('#novoTipoPagtoNome').val(`${id} - ${nome}`);
        fecharModalAuxiliarEReabrirVinc('#modal-tipo_pagamento_ofx');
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
    $(document).on('click', '.btn-desvincular-ofx', async function () {
        const id = $(this).data('id');
        await desvincular(id);
    });

    // 8.1 Botão Ver Detalhes do Lançamento Localizado
    $(document).on('click', '.btn-ver-detalhes-localizado', function () {
        const id = $(this).data('id');
        openDetalhesLocalizado(id);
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
        aplicarFiltrosVinc();
    });

    $('#vincFilterBoleto').on('change', function () {
        aplicarFiltrosVinc();
    });

    $('#vincBuscaInput').on('keyup', function (e) {
        if (e.key === 'Enter') buscarTitulosVinc();
    });

    $('#vincFiltroDias').on('change', function () {
        if ($(this).val() === 'todos') {
            $('#vincDataVencimento').val('');
        }
        buscarTitulosVinc();
    });

    $('#vincDataVencimento').on('change', function () {
        buscarTitulosVinc();
    });

    $('#vincDataVencimento').on('keyup', function (e) {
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

    // Alternância do texto do botão conforme a aba ativa no modal de vinculação
    $('#tab-vinc-novo').on('shown.bs.tab click', function () {
        if (currentVincMultiItems && currentVincMultiItems.length > 1) {
            $('#btnConfirmarVinculo').html(`<i class="fas fa-plus-circle mr-1"></i> Criar Título e Vincular (${currentVincMultiItems.length}) Lançamentos`);
        } else {
            $('#btnConfirmarVinculo').html('<i class="fas fa-plus-circle mr-1"></i> Criar título e vincular');
        }
    });

    $('#tab-vinc-existente').on('shown.bs.tab click', function () {
        $('#btnConfirmarVinculo').html('<i class="fas fa-link mr-1"></i> Confirmar Vinculação');
    });

    // 10.1 Seleção múltipla de lançamentos não identificados
    $(document).on('change', '.unmatched-item-check', function (e) {
        e.stopPropagation();
        const bankId = $(this).data('id').toString();
        const tipo = $(this).data('type'); // 'C' ou 'D'

        if (this.checked) {
            // Verificar compatibilidade de tipo com itens já selecionados
            if (viewState.selectedUnmatchedIds.size > 0) {
                const primeiroId = Array.from(viewState.selectedUnmatchedIds)[0];
                const primeiroItem = (viewState.data.unmatched || []).find(m => m.bankId.toString() === primeiroId);
                if (primeiroItem) {
                    const tipoPrimeiro = (primeiroItem.type === 'C' || primeiroItem.amount >= 0) ? 'C' : 'D';
                    if (tipoPrimeiro !== tipo) {
                        $(this).prop('checked', false);
                        Swal.fire({
                            icon: 'warning',
                            title: 'Tipos Incompatíveis',
                            text: 'Não é possível agrupar lançamentos de Recebimento (Crédito) e Pagamento (Débito) em um mesmo título. Selecione apenas lançamentos do mesmo tipo.'
                        });
                        return;
                    }
                }
            }
            viewState.selectedUnmatchedIds.add(bankId);
            $(this).closest('tr').addClass('table-primary');
        } else {
            viewState.selectedUnmatchedIds.delete(bankId);
            $(this).closest('tr').removeClass('table-primary');
        }

        atualizarBotaoMultiplosUnmatched();
    });

    // Selecionar todos os não identificados visíveis
    $('#checkAllUnmatched').on('change', function () {
        const checked = this.checked;
        if (!viewState.data) return;

        const visibleUnmatched = filtrarItens(viewState.data.unmatched || []);
        if (visibleUnmatched.length === 0) {
            this.checked = false;
            return;
        }

        if (checked) {
            const primeiroTipo = (visibleUnmatched[0].type === 'C' || visibleUnmatched[0].amount >= 0) ? 'C' : 'D';
            let selecionadosCount = 0;
            let ignoradosCount = 0;

            visibleUnmatched.forEach(item => {
                const itemTipo = (item.type === 'C' || item.amount >= 0) ? 'C' : 'D';
                if (itemTipo === primeiroTipo) {
                    viewState.selectedUnmatchedIds.add(item.bankId.toString());
                    selecionadosCount++;
                } else {
                    ignoradosCount++;
                }
            });

            if (ignoradosCount > 0) {
                Swal.fire({
                    icon: 'info',
                    title: 'Seleção Filtrada por Tipo',
                    text: `Foram selecionados ${selecionadosCount} lançamentos de ${primeiroTipo === 'C' ? 'Recebimento' : 'Pagamento'}. ${ignoradosCount} lançamentos do tipo oposto foram ignorados para manter o título homogêneo.`
                });
            }
        } else {
            viewState.selectedUnmatchedIds.clear();
        }

        renderizarTabelas();
        atualizarBotaoMultiplosUnmatched();
    });

    // Clique no botão do header de Não Identificados para vincular múltiplos
    $('#btnVincularMultiplosNovo').on('click', function () {
        if (!viewState.data) return;
        const selected = (viewState.data.unmatched || []).filter(item => 
            viewState.selectedUnmatchedIds.has(item.bankId.toString())
        );

        if (selected.length <= 1) {
            Swal.fire('Atenção', 'Selecione mais de um lançamento não identificado para vincular a um novo título.', 'warning');
            return;
        }

        openVincularMultiplos(selected);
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
        aplicarFiltrosMulti();
    });

    $('#multiFilterBoleto').on('change', function () {
        aplicarFiltrosMulti();
    });

    $('#multiBuscaInput').on('keyup', function (e) {
        if (e.key === 'Enter') buscarTitulosMulti();
    });

    $('#multiFiltroDias').on('change', function () {
        if ($(this).val() === 'todos') {
            $('#multiDataVencimento').val('');
        }
        buscarTitulosMulti();
    });

    $('#multiDataVencimento').on('change', function () {
        buscarTitulosMulti();
    });

    $('#multiDataVencimento').on('keyup', function (e) {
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

                const response = await gravarApi('POST', '/conciliacoes/importar_ofx', payload);
                if (response && response.success) {
                    $('#modalImportarOfx').modal('hide');
                    Swal.fire('Importação Concluída', `Extrato ${file.name} importado com sucesso!`, 'success');
                    renderizarConciliacao(response);
                    window.history.replaceState({}, '', `${base_url}/financial/conciliations/ofx/${response.extrato.id}?origem=ofx`);
                } else {
                    Swal.fire('Erro na Importação', response.message || 'Erro ao importar arquivo OFX.', 'error');
                }
            } catch (err) {
                console.error('Erro ao importar OFX:', err);
                if (err.status === 403) { avisarErroApi({ status: 403, mensagem: err.message }); return; } // sem permissão: mensagem da API com o caminho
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

    // 13. Sincronização do Open Finance via botão do Header Bar
    $('#btnSincronizarOpenFinanceHeader').on('click', async function (e) {
        e.preventDefault();
        const $btn = $(this);

        const confirm = await Swal.fire({
            title: 'Sincronizar Open Finance?',
            text: 'Deseja consultar a API bancária para buscar os lançamentos mais recentes das contas habilitadas?',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-sync-alt mr-1"></i> Sincronizar Agora',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#17a2b8'
        });

        if (!confirm.isConfirmed) return;

        $btn.prop('disabled', true);
        Swal.fire({
            title: 'Sincronizando extratos...',
            text: 'Consultando API do Open Finance e processando transações bancárias. Por favor, aguarde.',
            allowOutsideClick: false,
            allowEscapeKey: false,
            didOpen: () => {
                Swal.showLoading();
            }
        });

        try {
            const res = await gravarApi('POST', '/conciliacoes/open_finance/sincronizar', {});
            
            // Recarrega o extrato atual se houver ID
            const paramId = (viewState.data && viewState.data.extrato) ? viewState.data.extrato.id : $('#extratoIdParam').val();
            if (paramId) {
                const extratoAtualizado = await api_get(`/conciliacoes/ofx/${paramId}`);
                if (extratoAtualizado && (extratoAtualizado.success || extratoAtualizado.extrato)) {
                    renderizarConciliacao(extratoAtualizado);
                }
            } else {
                // Se não tinha extrato selecionado, busca o último de Open Finance
                const responseLista = await api_get('/conciliacoes/ofx/lista');
                if (responseLista && responseLista.extratos && responseLista.extratos.length > 0) {
                    const target = responseLista.extratos.find(e => (e.ARQUIVO || '').toLowerCase().includes('open finance')) || responseLista.extratos[0];
                    if (target) {
                        const ultResponse = await api_get(`/conciliacoes/ofx/${target.CODIGO}`);
                        if (ultResponse && ultResponse.success) {
                            renderizarConciliacao(ultResponse);
                            window.history.replaceState({}, '', `${base_url}/financial/conciliations/ofx/${target.CODIGO}?origem=open_finance`);
                        }
                    }
                }
            }

            Swal.fire({
                title: 'Sincronização Concluída!',
                text: res.message || 'Extrato Open Finance sincronizado com sucesso!',
                icon: 'success'
            });
        } catch (error) {
            console.error('Erro na sincronização manual Open Finance:', error);
            if (error.status === 403) { avisarErroApi({ status: 403, mensagem: error.message }); return; } // sem permissão: mensagem da API com o caminho
            Swal.fire({
                title: 'Erro na Sincronização',
                text: error.message || 'Ocorreu um erro ao comunicar com a API do Open Finance.',
                icon: 'error'
            });
        } finally {
            $btn.prop('disabled', false);
        }
    });
});
