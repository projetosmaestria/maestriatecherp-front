import { datatable_html, datatable, atualizarSaldoAnterior } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_put } from "../../helpers/api/put.js"
import { api_get } from "../../helpers/api/get.js";

var dataTable;
var filtrosAtuais = {
    conciliado: 'N', // Valor padrão
    origem: 'todas',
    tipo: '',
    data_inicial: '',
    data_final: '',
    conta_id: ''
};

function updateConciliarButtonState() {
    const dataConciliacao = $('#dataConciliacao').val();
    const conciliado = filtrosAtuais.conciliado; // Usa filtros atuais
    const selectedCount = dataTable.rows({ selected: true }).count();
    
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

function updateButtonVisibility() {
    const conciliado = filtrosAtuais.conciliado; // Usa filtros atuais
    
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

function atualizarVisibilidadeColunaSaldo() {
    if (dataTable) {
        const conciliado = filtrosAtuais.conciliado; // Usa filtros atuais
        const table = $('#datatable-conciliations').DataTable();
        
        if (conciliado === 'S') {
            // Mostra a coluna de saldo (coluna 10 - nova posição)
            table.column(10).visible(true);
        } else {
            // Oculta a coluna de saldo
            table.column(10).visible(false);
        }
    }
}

async function conciliarRegistros() {
    const dataConciliacao = $('#dataConciliacao').val();
    const ids = dataTable.column(0).checkboxes.selected().toArray();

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
            
            // Chama api_put(endpoint, id, body)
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
            });
        } else if (sucesso > 0) {
            Swal.fire({
                title: 'Concluído com avisos',
                html: `Conciliados: <b>${sucesso}</b> registro(s)<br>Erros: <b>${erros}</b> registro(s)`,
                icon: 'warning'
            });
        } else {
            Swal.fire({
                title: 'Falha',
                html: `Nenhum registro foi conciliado. Verifique os logs.`,
                icon: 'error'
            });
        }
        
        dataTable.ajax.reload();
        dataTable.column(0).checkboxes.deselectAll();
        $('#dataConciliacao').val('');
    };

    processarTodos().catch(error => {
        console.error('Erro no processo de conciliação:', error);
        Swal.fire('Erro', 'Falha ao processar conciliação.', 'error');
    });
}

async function desconciliarRegistros() {
    const ids = dataTable.column(0).checkboxes.selected().toArray();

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
        
        // Recarrega a tabela para refletir as mudanças
        dataTable.ajax.reload();
        dataTable.column(0).checkboxes.deselectAll();
    };
    
    // Iniciar processamento
    processarTodos().catch(error => {
        console.error('Erro no processo de desconciliação:', error);
        Swal.fire('Erro', 'Falha ao processar desconciliação.', 'error').then(() => {
            dataTable.ajax.reload();
            dataTable.column(0).checkboxes.deselectAll();
        });
    });
}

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

window.updateConciliarButtonState = updateConciliarButtonState;
window.updateButtonVisibility = updateButtonVisibility;
window.atualizarVisibilidadeColunaSaldo = atualizarVisibilidadeColunaSaldo;
window.conciliarRegistros = conciliarRegistros;
window.desconciliarRegistros = desconciliarRegistros;

$(document).ready(function() {
    $("#datatable-list-conciliations").html(datatable_html());
    dataTable = datatable();
    
    // Inicializa com valores padrão
    updateButtonVisibility();
    updateConciliarButtonState();
    atualizarVisibilidadeColunaSaldo();
    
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
        
        // Atualiza visibilidade dos botões
        updateButtonVisibility();
        updateConciliarButtonState();
        
        // Atualiza visibilidade da coluna saldo
        atualizarVisibilidadeColunaSaldo();
        
        // Recarrega os dados da tabela
        if (dataTable) {
            dataTable.ajax.reload();
        }
    });
    
    // Botão Limpar Busca
    $('#btnLimparBusca').on('click', function() {
        // Limpa campos do modal
        $('input[name=qtxt]').val('');
        $('#data_inicial').val('');
        $('#data_final').val('');
        $('#conciliado').val('N'); // Volta para padrão
        $('#origem').val('todas');
        $('#tipo').val('');
        $('#conta_id').val('');
        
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
        
        // Atualiza visibilidade dos botões
        updateButtonVisibility();
        updateConciliarButtonState();
        atualizarVisibilidadeColunaSaldo();
        
        // Recarrega os dados da tabela
        if (dataTable) {
            dataTable.ajax.reload();
        }
    });
    
    // Botão Conciliar
    $('#btnConciliar').on('click', function() {
        conciliarRegistros();
    });
    
    // Botão Desconciliar
    $('#btnDesconciliar').on('click', function() {
        desconciliarRegistros();
    });
    
    // Atualiza ao selecionar/desselecionar linhas na tabela
    dataTable.on('select deselect', function() {
        updateConciliarButtonState();
    });
    
    // Pressionar F8 para abrir modal de filtro
    $(document).on('keydown', function(e) {
        if (e.key === 'F8') {
            e.preventDefault();
            $('#modalFiltroList').modal('show');
        }
    });
    
    $('#modalFiltroList').on('show.bs.modal', function() {
        $('#conciliado').val(filtrosAtuais.conciliado);
        $('#origem').val(filtrosAtuais.origem);
        $('#tipo').val(filtrosAtuais.tipo);
        $('#data_inicial').val(filtrosAtuais.data_inicial);
        $('#data_final').val(filtrosAtuais.data_final);
        $('#conta_id').val(filtrosAtuais.conta_id);

        // Carrega as contas e marca as selecionadas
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

});