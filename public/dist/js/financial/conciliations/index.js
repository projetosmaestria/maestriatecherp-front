import { datatable_html, datatable, atualizarSaldoAnterior } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_put } from "../../helpers/api/put.js"
import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { inicializarModuloOfx } from "./ofx.js";

var dataTable;
var filtrosAtuais = {
    conciliado: 'N',
    origem: 'todas',
    tipo: '',
    data_inicial: '',
    data_final: '',
    conta_id: ''
};

// Estado global para controle mobile
let mobileState = {
    currentPage: 1,
    pageSize: 10,
    totalRecords: 0,
    totalPages: 1,
    selectedIds: new Set(),
    currentFilteredData: [],
    isLoading: false
};

// Função para verificar se é mobile
function isMobile() {
    return window.innerWidth <= 768;
}

// Função para atualizar estado dos botões de conciliação
function updateConciliarButtonState() {
    const dataConciliacao = $('#dataConciliacao').val();
    const conciliado = filtrosAtuais.conciliado;
    
    if (isMobile()) {
        // Lógica mobile
        const selectedCount = mobileState.selectedIds.size;
        
        if (conciliado === 'N') {
            // Para conciliar, precisa ter data e registros selecionados
            if (dataConciliacao && selectedCount > 0) {
                $('#btnConciliar').prop('disabled', false);
            } else {
                $('#btnConciliar').prop('disabled', true);
            }
        } else if (conciliado === 'S') {
            // Para desconciliar, precisa apenas ter registros selecionados
            if (selectedCount > 0) {
                $('#btnDesconciliar').prop('disabled', false);
            } else {
                $('#btnDesconciliar').prop('disabled', true);
            }
        }
    } else {
        // Lógica desktop
        const selectedCount = dataTable ? dataTable.rows({ selected: true }).count() : 0;
        
        if (conciliado === 'N') {
            // Para conciliar, precisa ter data e registros selecionados
            if (dataConciliacao && selectedCount > 0) {
                $('#btnConciliar').prop('disabled', false);
            } else {
                $('#btnConciliar').prop('disabled', true);
            }
        } else if (conciliado === 'S') {
            // Para desconciliar, precisa apenas ter registros selecionados
            if (selectedCount > 0) {
                $('#btnDesconciliar').prop('disabled', false);
            } else {
                $('#btnDesconciliar').prop('disabled', true);
            }
        }
    }
}

// Função para atualizar visibilidade dos botões
function updateButtonVisibility() {
    const conciliado = filtrosAtuais.conciliado;
    
    if (conciliado === 'S') {
        // Mostra botão Desconciliar, esconde Conciliar
        $('#btnDesconciliar').show();
        $('#btnConciliar').hide();
        // Limpa data quando mostrar desconciliar
        $('#dataConciliacao').val('');
        // Mostra container do saldo anterior
        $('#saldoAnteriorContainer').show();
    } else if (conciliado === 'N') {
        // Mostra botão Conciliar, esconde Desconciliar
        $('#btnConciliar').show();
        $('#btnDesconciliar').hide();
        // Esconde container do saldo anterior
        $('#saldoAnteriorContainer').hide();
    } else {
        // Para "Todos", mostra ambos mas desabilita
        $('#btnConciliar').show().prop('disabled', true);
        $('#btnDesconciliar').show().prop('disabled', true);
        $('#dataConciliacao').val('');
        // Esconde container do saldo anterior
        $('#saldoAnteriorContainer').hide();
    }
}

// Função para atualizar visibilidade da coluna saldo (desktop)
function atualizarVisibilidadeColunaSaldo() {
    if (dataTable && !isMobile()) {
        const conciliado = filtrosAtuais.conciliado;
        const table = $('#datatable-conciliations').DataTable();
        
        if (conciliado === 'S') {
            // Mostra a coluna de saldo (coluna 10)
            table.column(10).visible(true);
        } else {
            // Oculta a coluna de saldo
            table.column(10).visible(false);
        }
    }
}

// Função para renderizar cards mobile
function renderMobileCards(data) {
    const container = $('#mobile-cards-container');
    container.empty();
    
    if (data.length === 0) {
        container.html(`
            <div class="alert alert-info text-center">
                <i class="fas fa-info-circle"></i> Nenhum registro encontrado.
            </div>
        `);
        return;
    }
    
    data.forEach(item => {
        const isSelected = mobileState.selectedIds.has(item.CODIGO.toString());
        const cardClass = isSelected ? 'mobile-card selected' : 'mobile-card';
        
        // Formatar valores
        const entrada = item.CREDITO_DEBITO === 'C' ? 
            parseFloat(item.VALOR || 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : 
            'R$ 0,00';
        
        const saida = (item.CREDITO_DEBITO === 'D' || item.CREDITO_DEBITO === 'R') ? 
            parseFloat(item.VALOR || 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : 
            'R$ 0,00';
        
        const saldo = item.saldo !== undefined ? 
            parseFloat(item.saldo || 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : 
            '-';
        
        const cardHtml = `
            <div class="${cardClass}" data-id="${item.CODIGO}">
                <div class="card-header bg-primary">
                    <div class="card-header-checkbox">
                        <input type="checkbox" class="card-checkbox" 
                               data-id="${item.CODIGO}"
                               ${isSelected ? 'checked' : ''}>
                        <span class="card-header-code">Código: ${item.CODIGO}</span>
                    </div>
                </div>
                <div class="card-body">
                    <div class="card-row">
                        <span class="card-label">Documento:</span>
                        <span class="card-value">${item.DOCUMENTO || '-'}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Lançamento:</span>
                        <span class="card-value">${item.DATA_MVTO ? new Date(item.DATA_MVTO).toLocaleDateString('pt-BR') : '-'}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Conciliação:</span>
                        <span class="card-value">${item.CONCILIACAO_FORMATADA || '-'}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Plano Financeiro:</span>
                        <span class="card-value">${item.N_PLANO || '-'}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Cliente/Fornecedor:</span>
                        <span class="card-value">${item.N_CLI_FOR || '-'}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Origem:</span>
                        <span class="card-value">${item.N_PAGAR_RECEBER || '-'}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Entrada:</span>
                        <span class="card-value entrada">${entrada}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Saída:</span>
                        <span class="card-value saida">${saida}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Saldo:</span>
                        <span class="card-value saldo">${saldo}</span>
                    </div>
                    <div class="card-row">
                        <span class="card-label">Centro de Custo:</span>
                        <span class="card-value">${item.N_CENTROCUSTO || '-'}</span>
                    </div>
                </div>
            </div>
        `;
        
        container.append(cardHtml);
    });
    
    // Adicionar eventos aos checkboxes
    $('.card-checkbox').on('change', function() {
        const id = $(this).data('id').toString();
        const card = $(this).closest('.mobile-card');
        
        if ($(this).is(':checked')) {
            mobileState.selectedIds.add(id);
            card.addClass('selected');
            // Atualizar visual do checkbox no header
            $(this).prop('checked', true);
        } else {
            mobileState.selectedIds.delete(id);
            card.removeClass('selected');
            // Atualizar visual do checkbox no header
            $(this).prop('checked', false);
        }
        
        updateConciliarButtonState();
        updateMobileSelectedCounter();
    });
    
    // Evento de clique no card (exceto no checkbox)
    $('.mobile-card').on('click', function(e) {
        // Permitir clique apenas no corpo do card, não no header
        if ($(e.target).closest('.card-header').length === 0) {
            const checkbox = $(this).find('.card-checkbox');
            checkbox.prop('checked', !checkbox.prop('checked')).trigger('change');
        }
    });
    
    // Evento de clique no header (para selecionar via código)
    $('.card-header-checkbox').on('click', function(e) {
        // Se clicar no span do código, também seleciona
        if ($(e.target).is('.card-header-code')) {
            const checkbox = $(this).find('.card-checkbox');
            checkbox.prop('checked', !checkbox.prop('checked')).trigger('change');
            e.stopPropagation();
        }
    });
}

// Função para atualizar contador mobile
function updateMobileSelectedCounter() {
    const count = mobileState.selectedIds.size;
    
    // Remover contador existente
    $('.selected-counter').remove();
    
    if (count > 0) {
        // Criar novo contador
        const counterHtml = `
            <div class="selected-counter alert alert-info">
                <i class="fas fa-check-circle"></i>
                <span class="font-weight-bold">${count}</span> registro(s) selecionado(s)
            </div>
        `;
        
        $('body').append(counterHtml);
    }
}

// Função para carregar dados mobile
async function loadMobileData() {
    if (mobileState.isLoading) return;
    
    mobileState.isLoading = true;
    const container = $('#mobile-cards-container');
    
    // Mostrar loader
    container.html(`
        <div class="mobile-loader">
            <div class="spinner-border text-primary" role="status">
                <span class="sr-only">Carregando...</span>
            </div>
            <p class="mt-2">Carregando registros...</p>
        </div>
    `);
    
    const startIndex = (mobileState.currentPage - 1) * mobileState.pageSize;
    
    try {
        const params = {
            offset: startIndex,
            limit: mobileState.pageSize,
            texto: $("input[name=qtxt]").val(),
            conciliado: filtrosAtuais.conciliado,
            origem: filtrosAtuais.origem,
            tipo: filtrosAtuais.tipo,
            data_inicial: filtrosAtuais.data_inicial,
            data_final: filtrosAtuais.data_final,
            conta_id: filtrosAtuais.conta_id,
            calcular_saldo_anterior: 'S',
            ordem: JSON.stringify([{campo: "DATA_MVTO", ordem: "asc"}, {campo: "CODIGO", ordem: "asc"}])
        };
        
        const response = await api_get('/conciliacoes/', params);
        
        if (response && response.data) {
            mobileState.totalRecords = response.total || 0;
            mobileState.totalPages = Math.max(1, Math.ceil(mobileState.totalRecords / mobileState.pageSize));
            mobileState.currentFilteredData = response.data;
            
            // Calcular saldo acumulado para cada item
            let saldoAcumulado = response.saldo_anterior || 0;
            const dataWithSaldo = response.data.map(item => {
                const valor = parseFloat(item.VALOR) || 0;
                if (item.CREDITO_DEBITO === 'C') {
                    saldoAcumulado += valor;
                } else if (item.CREDITO_DEBITO === 'D' || item.CREDITO_DEBITO === 'R') {
                    saldoAcumulado -= valor;
                }
                return {
                    ...item,
                    saldo: saldoAcumulado
                };
            });
            
            renderMobileCards(dataWithSaldo);
            updateMobilePagination();
            
            if (response.saldo_anterior !== undefined) {
                atualizarSaldoAnterior(response.saldo_anterior);
            }
        }
    } catch (error) {
        console.error('Erro ao carregar dados mobile:', error);
        container.html(`
            <div class="alert alert-danger text-center">
                <i class="fas fa-exclamation-circle"></i> Erro ao carregar registros.
                <button class="btn btn-sm btn-outline-danger mt-2" onclick="loadMobileData()">
                    <i class="fas fa-redo"></i> Tentar novamente
                </button>
            </div>
        `);
    } finally {
        mobileState.isLoading = false;
    }
}

// Função para atualizar paginação mobile
function updateMobilePagination() {
    const pagination = $('#mobile-pagination');
    const currentPageSpan = $('#currentPage');
    const totalPagesSpan = $('#totalPages');
    const prevBtn = $('#prevPage');
    const nextBtn = $('#nextPage');
    
    currentPageSpan.text(mobileState.currentPage);
    totalPagesSpan.text(mobileState.totalPages);
    
    if (mobileState.totalPages > 1) {
        pagination.show();
        prevBtn.prop('disabled', mobileState.currentPage === 1);
        nextBtn.prop('disabled', mobileState.currentPage === mobileState.totalPages);
    } else {
        pagination.hide();
    }
}

// Função para alternar entre desktop/mobile
function toggleViewBasedOnScreenSize() {
    if (isMobile()) {
        $('.desktop-only').hide();
        $('.mobile-only').show();
        loadMobileData();
    } else {
        $('.desktop-only').show();
        $('.mobile-only').hide();
        // Limpar contador mobile
        $('.selected-counter').remove();
        if (typeof dataTable !== 'undefined' && dataTable) {
            dataTable.draw();
        }
    }
}

// Função para conciliar registros (compatível com mobile e desktop)
async function conciliarRegistros() {
    const dataConciliacao = $('#dataConciliacao').val();
    let ids = [];
    
    if (isMobile()) {
        // Mobile: pegar IDs do estado mobile
        ids = Array.from(mobileState.selectedIds);
    } else {
        // Desktop: pegar IDs da DataTable
        ids = dataTable.column(0).checkboxes.selected().toArray();
    }
    
    if (!dataConciliacao) {
        Swal.fire('Atenção', 'Informe a data de conciliação.', 'warning');
        return;
    }
    
    if (ids.length === 0) {
        Swal.fire('Atenção', 'Selecione ao menos um registro.', 'warning');
        return;
    }
    
    const confirm = await Swal.fire({
        title: 'Confirmar Conciliação',
        html: `Deseja conciliar <b>${ids.length}</b> registro(s)?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sim',
        cancelButtonText: 'Cancelar'
    });
    
    if (!confirm.isConfirmed) return;
    
    Swal.fire({
        title: 'Processando...',
        text: `Conciliando 0 de ${ids.length} registros`,
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
    });
    
    let sucesso = 0;
    let erros = 0;
    
    const processarRegistro = async (id, index) => {
        try {
            // Atualizar progresso
            Swal.update({
                text: `Conciliando ${index + 1} de ${ids.length} registros`
            });
            
            const body = JSON.stringify({
                data_conciliacao: dataConciliacao,
                conciliacao: 'S'
            });
            
            const resultado = await api_put(`/conciliacoes/conciliar/`, id, body);
            
            if (resultado && resultado.success !== false) {
                sucesso++;
            } else {
                erros++;
                console.error(`Erro no registro ${id}:`, resultado);
            }
            
        } catch (error) {
            erros++;
            console.error(`Erro ao conciliar registro ${id}:`, error);
        }
    };
    
    // Processa todos os IDs sequencialmente
    const processarTodos = async () => {
        for (let i = 0; i < ids.length; i++) {
            await processarRegistro(ids[i], i);
        }
        
        if (erros === 0) {
            Swal.fire({
                title: 'Sucesso!',
                html: `Todos os <b>${sucesso}</b> registro(s) foram conciliados com sucesso!`,
                icon: 'success'
            }).then(() => {
                // Recarregar dados
                if (isMobile()) {
                    mobileState.selectedIds.clear();
                    $('.selected-counter').remove();
                    loadMobileData();
                } else {
                    dataTable.ajax.reload();
                    dataTable.column(0).checkboxes.deselectAll();
                    $('#dataConciliacao').val('');
                }
            });
        } else if (sucesso > 0) {
            Swal.fire({
                title: 'Concluído com avisos',
                html: `Conciliados: <b>${sucesso}</b> registro(s)<br>Erros: <b>${erros}</b> registro(s)`,
                icon: 'warning'
            }).then(() => {
                // Recarregar dados
                if (isMobile()) {
                    mobileState.selectedIds.clear();
                    $('.selected-counter').remove();
                    loadMobileData();
                } else {
                    dataTable.ajax.reload();
                    dataTable.column(0).checkboxes.deselectAll();
                    $('#dataConciliacao').val('');
                }
            });
        } else {
            Swal.fire({
                title: 'Falha',
                html: `Nenhum registro foi conciliado. Verifique os logs.`,
                icon: 'error'
            });
        }
    };
    
    processarTodos().catch(error => {
        console.error('Erro no processo de conciliação:', error);
        Swal.fire('Erro', 'Falha ao processar conciliação.', 'error');
    });
}

// Função para desconciliar registros (compatível com mobile e desktop)
async function desconciliarRegistros() {
    let ids = [];
    
    if (isMobile()) {
        // Mobile: pegar IDs do estado mobile
        ids = Array.from(mobileState.selectedIds);
    } else {
        // Desktop: pegar IDs da DataTable
        ids = dataTable.column(0).checkboxes.selected().toArray();
    }
    
    if (ids.length === 0) {
        Swal.fire('Atenção', 'Selecione ao menos um registro.', 'warning');
        return;
    }
    
    const confirm = await Swal.fire({
        title: 'Confirmar Desconciliação',
        html: `Deseja Desconciliar <b>${ids.length}</b> registro(s)?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'Sim',
        cancelButtonText: 'Cancelar'
    });
    
    if (!confirm.isConfirmed) return;
    
    Swal.fire({
        title: 'Processando...',
        text: `Desconciliando 0 de ${ids.length} registros`,
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
    });
    
    let sucesso = 0;
    let erros = 0;
    
    // Função para processar cada ID
    const processarRegistro = async (id, index) => {
        try {
            Swal.update({
                text: `Desconciliando ${index + 1} de ${ids.length} registros`
            });
            
            const body = JSON.stringify({
                desconciliar: true // Flag para identificar que é desconciliação
            });
            
            const resultado = await api_put(`/conciliacoes/desconciliar/`, id, body);
            
            if (resultado && resultado.success === true) {
                sucesso++;
            } else {
                erros++;
                console.error(`Erro no registro ${id}:`, resultado);
            }
            
        } catch (error) {
            erros++;
            console.error(`Erro ao desconciliar registro ${id}:`, error);
        }
    };
    
    // Processar todos os IDs sequencialmente
    const processarTodos = async () => {
        for (let i = 0; i < ids.length; i++) {
            await processarRegistro(ids[i], i);
        }
        
        // Mostrar resultado final
        let resultadoSwal;
        if (erros === 0) {
            resultadoSwal = Swal.fire({
                title: 'Sucesso!',
                html: `Todos os <b>${sucesso}</b> registro(s) foram desconciliados com sucesso!`,
                icon: 'success',
                confirmButtonText: 'OK'
            });
        } else if (sucesso > 0) {
            resultadoSwal = Swal.fire({
                title: 'Concluído com avisos',
                html: `Desconciliados: <b>${sucesso}</b> registro(s)<br>Erros: <b>${erros}</b> registro(s)`,
                icon: 'warning',
                confirmButtonText: 'OK'
            });
        } else {
            resultadoSwal = Swal.fire({
                title: 'Falha',
                html: `Nenhum registro foi desconciliado. Verifique os logs.`,
                icon: 'error',
                confirmButtonText: 'OK'
            });
        }
        
        await resultadoSwal;
        
        // Recarrega os dados
        if (isMobile()) {
            mobileState.selectedIds.clear();
            $('.selected-counter').remove();
            loadMobileData();
        } else {
            dataTable.ajax.reload();
            dataTable.column(0).checkboxes.deselectAll();
        }
    };
    
    // Iniciar processamento
    processarTodos().catch(error => {
        console.error('Erro no processo de desconciliação:', error);
        Swal.fire('Erro', 'Falha ao processar desconciliação.', 'error');
    });
}

// Função para carregar contas no modal
async function carregarContas() {
    try {
        const params = {
            ativa: "S",
            tipo_conta: "B,F"
        };
        const response = await api_get('/contas_movimento/', params);
        const contas = response.data || [];
        
        const tabelaContas = $('#tabelaContas tbody');
        tabelaContas.empty();
        
        contas.forEach(conta => {
            const row = $('<tr>');
            const checkbox = $(`
                <input type="checkbox" class="conta-checkbox"
                       value="${conta.codigo}"
                       data-filial="${conta.filial}"
                       data-nome="${conta.nome}">
            `);
            row.append($('<td>').append(checkbox));
            row.append($('<td>').text(conta.filial || ''));
            row.append($('<td>').text(conta.codigo || ''));
            row.append($('<td>').text(conta.nome || ''));
            row.append($('<td>').text(conta.titular || ''));
            row.append($('<td>').text(conta.banco || ''));
            row.append($('<td>').text(conta.agencia || ''));
            row.append($('<td>').text(conta.saldo_sistema ? parseFloat(conta.saldo_sistema).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : 'R$ 0,00'));
            row.append($('<td>').text(conta.saldo_conciliado ? parseFloat(conta.saldo_conciliado).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : 'R$ 0,00'));
            tabelaContas.append(row);
        });
        
        // Atualiza o filtro ao selecionar/desselecionar contas
        $('.conta-checkbox').on('change', function() {
            const selectedContas = [];
            $('.conta-checkbox:checked').each(function() {
                selectedContas.push($(this).val());
            });
            $('#conta_id').val(selectedContas.join(','));
        });
        
    } catch (error) {
        console.error('Erro ao carregar contas:', error);
        Swal.fire('Erro', 'Falha ao carregar contas bancárias.', 'error');
    }
}

// Função para verificar se existe alguma conta com Open Finance habilitado
async function verificarBotaoOpenFinance() {
    try {
        const response = await api_get('/contas_movimento/', {
            ativa: 'S',
            limit: -1
        });
        const contas = (response && response.data) ? response.data : [];
        const temContaOpenFinance = contas.some(conta => {
            return conta.open_finance === true || conta.open_finance === 1 || conta.open_finance === '1' || conta.open_finance === 'S';
        });

        if (temContaOpenFinance) {
            $('#btnOpenFinance').prop('disabled', false).attr('title', 'Open Finance');
        } else {
            $('#btnOpenFinance').prop('disabled', true).attr('title', 'Nenhuma conta bancária habilitada no Open Finance');
        }
    } catch (error) {
        console.warn('Erro ao verificar contas com Open Finance:', error);
        $('#btnOpenFinance').prop('disabled', true);
    }
}

// Formatação amigável de data DD/MM/AAAA
function formatarDataSimples(dataStr) {
    if (!dataStr) return '-';
    const partes = String(dataStr).substring(0, 10).split('-');
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataStr;
}

// Carrega as contas habilitadas e a contagem de pendências do Open Finance
async function carregarResumoContasOpenFinance() {
    const $tbody = $('#corpoContasOpenFinance');
    const $total = $('#totalGeralPendentesOpenFinance');
    const $info = $('#infoContasOpenFinance');

    $tbody.html(`
        <tr>
            <td colspan="7" class="text-center text-muted py-4">
                <div class="spinner-border text-info spinner-border-sm mr-2" role="status"></div>
                Carregando contas integradas...
            </td>
        </tr>
    `);

    try {
        const response = await api_get('/conciliacoes/open_finance/contas');
        if (!response || !response.success) {
            throw new Error(response && response.message ? response.message : 'Falha ao buscar contas Open Finance');
        }

        const totalGeral = response.totalGeralPendentes || 0;
        if (totalGeral > 0) {
            $total.removeClass('badge-success badge-light').addClass('badge-warning text-dark').text(`${totalGeral} pendente(s)`);
        } else {
            $total.removeClass('badge-warning text-dark').addClass('badge-success text-white').text('0 pendentes');
        }

        const contas = response.contas || [];
        $info.text(`${contas.length} conta(s) habilitada(s) encontrada(s)`);

        if (contas.length === 0) {
            $tbody.html(`
                <tr>
                    <td colspan="7" class="text-center text-muted py-4">
                        <i class="fas fa-info-circle mr-1"></i> Nenhuma conta bancária habilitada no Open Finance foi encontrada.
                    </td>
                </tr>
            `);
            return;
        }

        let linhasHtml = '';
        contas.forEach(c => {
            const pendentes = parseInt(c.pendentes || 0, 10);
            const totalLinhas = parseInt(c.totalLinhas || 0, 10);

            // Badge de pendências
            let pendentesBadge = '';
            if (pendentes > 0) {
                pendentesBadge = `
                    <span class="badge badge-warning text-dark px-2 py-1 font-weight-bold" style="font-size: 0.85rem;">
                        <i class="fas fa-clock mr-1"></i> ${pendentes} pendente(s)
                    </span>
                `;
            } else if (totalLinhas > 0) {
                pendentesBadge = `
                    <span class="badge badge-success px-2 py-1 font-weight-bold" style="font-size: 0.82rem;">
                        <i class="fas fa-check-circle mr-1"></i> Conciliado
                    </span>
                `;
            } else {
                pendentesBadge = `
                    <span class="badge badge-light border text-muted px-2 py-1 font-weight-normal" style="font-size: 0.82rem;">
                        <i class="fas fa-minus mr-1"></i> Sem transações
                    </span>
                `;
            }

            // Info de banco/agência/conta
            const bancoInfo = `
                <div class="font-weight-bold text-dark" style="font-size: 0.875rem;">${c.banco || '-'}</div>
                <div class="text-muted small" style="font-size: 0.75rem;">Ag: ${c.agencia || '-'} | CC: ${c.conta || '-'}</div>
            `;

            // Data de última sincronização
            let syncInfo = '';
            if (c.dataImportacao) {
                syncInfo = `<span class="font-weight-bold text-dark">${formatarDataSimples(c.dataImportacao)}</span>`;
            } else {
                syncInfo = `<span class="text-muted small">Nunca</span>`;
            }

            // Botão de conciliar
            let btnAcao = '';
            if (c.extratoId) {
                btnAcao = `
                    <a href="${base_url}/financial/conciliations/ofx/${c.extratoId}?origem=open_finance" 
                       class="btn btn-xs btn-primary font-weight-bold px-2 py-1"
                       title="Abrir tela de conciliação desta conta">
                        <i class="fas fa-check-double mr-1"></i> Conciliar
                    </a>
                `;
            } else {
                btnAcao = `
                    <button type="button" class="btn btn-xs btn-light border text-muted px-2 py-1" disabled title="Nenhum extrato sincronizado ainda">
                        <i class="fas fa-ban mr-1"></i> Sem dados
                    </button>
                `;
            }

            linhasHtml += `
                <tr>
                    <td class="text-center font-weight-bold text-muted" style="vertical-align: middle; font-size: 0.85rem;">${c.codigo}</td>
                    <td style="vertical-align: middle;">
                        <div class="font-weight-bold text-dark" style="font-size: 0.875rem;">${c.filialNome || 'Filial ' + c.filial}</div>
                        <div class="small text-muted" style="font-size: 0.75rem;">Filial ${c.filial}</div>
                    </td>
                    <td style="vertical-align: middle;">
                        <span class="font-weight-bold text-dark" style="font-size: 0.875rem;">${c.nome || '-'}</span>
                    </td>
                    <td style="vertical-align: middle;">${bancoInfo}</td>
                    <td class="text-center" style="vertical-align: middle;">${pendentesBadge}</td>
                    <td class="text-center" style="vertical-align: middle; font-size: 0.85rem;">${syncInfo}</td>
                    <td class="text-center" style="vertical-align: middle;">${btnAcao}</td>
                </tr>
            `;
        });

        $tbody.html(linhasHtml);
    } catch (error) {
        console.error('Erro ao carregar resumo de contas Open Finance:', error);
        $tbody.html(`
            <tr>
                <td colspan="7" class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-triangle mr-1"></i> Falha ao carregar contas Open Finance: ${error.message}
                </td>
            </tr>
        `);
        $total.removeClass('badge-warning').addClass('badge-light text-muted').text('0');
    }
}

// Inicialização principal
$(document).ready(function() {
    // Inicializar DataTable para desktop
    $("#datatable-list-conciliations").html(datatable_html());
    dataTable = datatable();
    
    // Inicializar módulo de conciliação OFX
    inicializarModuloOfx();

    // Verificar se existe conta com Open Finance habilitado
    verificarBotaoOpenFinance();

    // Abertura do Modal de Contas Habilitadas no Open Finance
    $('#btnOpenFinance').on('click', function(e) {
        e.preventDefault();
        $('#modalContasOpenFinance').modal('show');
        carregarResumoContasOpenFinance();
    });

    // Botão de atualizar listagem de contas no modal
    $('#btnRecarregarContasOpenFinance').on('click', function(e) {
        e.preventDefault();
        carregarResumoContasOpenFinance();
    });

    // Botão provisório de sincronização sob demanda para teste (ignora cron)
    $('#btnSincronizarOpenFinanceAgora').on('click', async function(e) {
        e.preventDefault();
        const $btn = $(this);
        const $icon = $('#iconSyncOpenFinance');

        const confirm = await Swal.fire({
            title: 'Sincronizar Extratos Open Finance?',
            text: 'A rotina irá consultar a API bancária para todas as contas habilitadas e importar os lançamentos bancários.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-sync-alt mr-1"></i> Sincronizar Agora',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#17a2b8'
        });

        if (!confirm.isConfirmed) {
            return;
        }

        try {
            $btn.prop('disabled', true);
            $icon.addClass('fa-spin');

            Swal.fire({
                title: 'Sincronizando extratos...',
                text: 'Consultando API do Open Finance e processando transações bancárias. Por favor, aguarde.',
                allowOutsideClick: false,
                allowEscapeKey: false,
                didOpen: () => {
                    Swal.showLoading();
                }
            });

            const res = await api_post('/conciliacoes/open_finance/sincronizar', JSON.stringify({}));

            let msgComplementar = '';
            if (res && res.resultados && res.resultados.length > 0) {
                const totalNovas = res.resultados.reduce((acc, r) => acc + (r.novasTransacoes || r.novas || 0), 0);
                const totalIgnoradas = res.resultados.reduce((acc, r) => acc + (r.transacoesIgnoradas || r.ignoradas || 0), 0);
                const protocolosCriados = res.resultados.filter(r => r.status === 'protocolo_solicitado').length;
                const protocolosProcessando = res.resultados.filter(r => r.status === 'protocolo_em_processamento').length;

                let detalhes = [];
                if (totalNovas > 0) detalhes.push(`<strong>Novas transações:</strong> ${totalNovas}`);
                if (totalIgnoradas > 0) detalhes.push(`<strong>Já importadas:</strong> ${totalIgnoradas}`);
                if (protocolosCriados > 0) detalhes.push(`<strong>Protocolos solicitados:</strong> ${protocolosCriados}`);
                if (protocolosProcessando > 0) detalhes.push(`<strong>Em processamento bancário:</strong> ${protocolosProcessando}`);

                if (detalhes.length > 0) {
                    msgComplementar = `<div class="mt-2 text-left small text-muted border-top pt-2">${detalhes.join('<br>')}</div>`;
                }
            }

            Swal.fire({
                title: 'Sincronização Concluída!',
                html: `<p class="mb-1">${res.message || 'Extratos sincronizados com sucesso!'}</p>${msgComplementar}`,
                icon: 'success'
            });

            // Recarrega o resumo de contas no modal
            await carregarResumoContasOpenFinance();
        } catch (error) {
            console.error('Erro na sincronização manual:', error);
            Swal.fire({
                title: 'Erro na Sincronização',
                text: error.message || 'Ocorreu um erro ao comunicar com a API do Open Finance.',
                icon: 'error'
            });
        } finally {
            $btn.prop('disabled', false);
            $icon.removeClass('fa-spin');
        }
    });
    
    // Inicializar visibilidade dos botões
    updateButtonVisibility();
    updateConciliarButtonState();
    atualizarVisibilidadeColunaSaldo();
    
    // Verificar se é mobile inicialmente
    toggleViewBasedOnScreenSize();
    
    // Adicionar listener para redimensionamento
    $(window).on('resize', toggleViewBasedOnScreenSize);
    
    // Controle do campo dataConciliacao
    $('#dataConciliacao').on('input change', function() {
        updateConciliarButtonState();
    });
    
    // Botão Buscar no modal
    $('#btnBuscar').on('click', function() {
        // Atualiza filtros atuais com os valores do modal
        filtrosAtuais = {
            conciliado: $('#conciliado').val(),
            origem: $('#origem').val(),
            tipo: $('#tipo').val(),
            data_inicial: $('#data_inicial').val(),
            data_final: $('#data_final').val(),
            conta_id: $('#conta_id').val()
        };
        
        // Fecha o modal
        $('#modalFiltroList').modal('hide');
        
        // Resetar estado mobile se for mobile
        if (isMobile()) {
            mobileState.currentPage = 1;
            mobileState.selectedIds.clear();
            $('.selected-counter').remove();
        }
        
        // Atualizar visibilidade dos botões
        updateButtonVisibility();
        updateConciliarButtonState();
        
        // Atualizar visibilidade da coluna saldo (desktop)
        atualizarVisibilidadeColunaSaldo();
        
        // Recarregar dados
        if (isMobile()) {
            loadMobileData();
        } else {
            if (dataTable) {
                dataTable.ajax.reload();
            }
        }
    });
    
    // Botão Limpar Busca
    $('#btnLimparBusca').on('click', function() {
        // Limpa campos do modal
        $('input[name=qtxt]').val('');
        $('#data_inicial').val('');
        $('#data_final').val('');
        $('#conciliado').val('N');
        $('#origem').val('todas');
        $('#tipo').val('');
        $('#conta_id').val('');
        $('.conta-checkbox').prop('checked', false);
        
        // Atualiza filtros atuais para valores padrão
        filtrosAtuais = {
            conciliado: 'N',
            origem: 'todas',
            tipo: '',
            data_inicial: '',
            data_final: '',
            conta_id: ''
        };
        
        // Fecha o modal
        $('#modalFiltroList').modal('hide');
        
        // Resetar estado mobile se for mobile
        if (isMobile()) {
            mobileState.currentPage = 1;
            mobileState.selectedIds.clear();
            $('.selected-counter').remove();
        }
        
        // Atualiza visibilidade dos botões
        updateButtonVisibility();
        updateConciliarButtonState();
        atualizarVisibilidadeColunaSaldo();
        
        // Recarregar dados
        if (isMobile()) {
            loadMobileData();
        } else {
            if (dataTable) {
                dataTable.ajax.reload();
            }
        }
    });
    
    // Botão Conciliar
    $('#btnConciliar').on('click', conciliarRegistros);
    
    // Botão Desconciliar
    $('#btnDesconciliar').on('click', desconciliarRegistros);
    
    // Atualiza ao selecionar/desselecionar linhas na tabela (desktop)
    if (dataTable) {
        dataTable.on('select deselect', function() {
            updateConciliarButtonState();
        });
    }
    
    // Eventos de paginação mobile
    $('#prevPage').on('click', function() {
        if (mobileState.currentPage > 1) {
            mobileState.currentPage--;
            loadMobileData();
        }
    });
    
    $('#nextPage').on('click', function() {
        if (mobileState.currentPage < mobileState.totalPages) {
            mobileState.currentPage++;
            loadMobileData();
        }
    });
    
    // Pressionar F8 para abrir modal de filtro
    $(document).on('keydown', function(e) {
        if (e.key === 'F8') {
            e.preventDefault();
            $('#modalFiltroList').modal('show');
        }
    });
    
    // Quando abrir o modal de filtro
    $('#modalFiltroList').on('show.bs.modal', function() {
        // Preencher campos com filtros atuais
        $('input[name=qtxt]').val($("input[name=qtxt]").val());
        $('#conciliado').val(filtrosAtuais.conciliado);
        $('#origem').val(filtrosAtuais.origem);
        $('#tipo').val(filtrosAtuais.tipo);
        $('#data_inicial').val(filtrosAtuais.data_inicial);
        $('#data_final').val(filtrosAtuais.data_final);
        $('#conta_id').val(filtrosAtuais.conta_id);
        
        // Carregar e marcar as contas
        carregarContas().then(() => {
            if (filtrosAtuais.conta_id) {
                const selectedIds = filtrosAtuais.conta_id.split(',');
                $('.conta-checkbox').each(function() {
                    if (selectedIds.includes($(this).val())) {
                        $(this).prop('checked', true);
                    }
                });
            }
        });
    });
    
    // Quando fechar o modal de filtro sem buscar
    $('#modalFiltroList').on('hidden.bs.modal', function() {
        // Se foi mobile e não clicou em buscar, restaurar filtros anteriores
        if (isMobile()) {
            // Atualizar campos do modal para refletir filtros atuais
            $('#conciliado').val(filtrosAtuais.conciliado);
            $('#origem').val(filtrosAtuais.origem);
            // etc...
        }
    });
});

// Exportar funções para uso global se necessário
window.updateConciliarButtonState = updateConciliarButtonState;
window.updateButtonVisibility = updateButtonVisibility;
window.atualizarVisibilidadeColunaSaldo = atualizarVisibilidadeColunaSaldo;
window.conciliarRegistros = conciliarRegistros;
window.desconciliarRegistros = desconciliarRegistros;
window.loadMobileData = loadMobileData;
window.verificarBotaoOpenFinance = verificarBotaoOpenFinance;