import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_put } from "../../helpers/api/put.js"

var dataTable;

function updateConciliarButtonState() {
    const dataConciliacao = $('#dataConciliacao').val();
    const conciliado = $('#conciliado').val();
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
    const conciliado = $('#conciliado').val();
    
    if (conciliado === 'S') {
        // Mostra botão Desconciliar, esconde Conciliar
        $('#btnDesconciliar').show();
        $('#btnConciliar').hide();
        // Limpa data quando mostrar desconciliar
        $('#dataConciliacao').val('');
    } else if (conciliado === 'N') {
        // Mostra botão Conciliar, esconde Desconciliar
        $('#btnConciliar').show();
        $('#btnDesconciliar').hide();
    } else {
        // Para "Todos", mostra ambos mas desabilita
        $('#btnConciliar').show().prop('disabled', true);
        $('#btnDesconciliar').show().prop('disabled', true);
        $('#dataConciliacao').val('');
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
                console.log(`Registro ${id} conciliado com sucesso`);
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
                console.log(`Registro ${id} desconciliado com sucesso`);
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
        
        window.location.reload();

        // dataTable.ajax.reload(null, false);
        
        // dataTable.column(0).checkboxes.deselectAll();
        
        // Limpar campo de data se existir
        // if ($('#dataConciliacao').length) {
        //     $('#dataConciliacao').val('');
        // }
        
        // setTimeout(() => {
        //     dataTable.draw();
        // }, 500);
        
    };
    
    // Iniciar processamento
    processarTodos().catch(error => {
        console.error('Erro no processo de desconciliação:', error);
        Swal.fire('Erro', 'Falha ao processar desconciliação.', 'error').then(() => {
            // Mesmo com erro, atualiza a tabela
            dataTable.ajax.reload();
            dataTable.column(0).checkboxes.deselectAll();
        });
    });
}

window.updateConciliarButtonState = updateConciliarButtonState;
window.updateButtonVisibility = updateButtonVisibility;
window.conciliarRegistros = conciliarRegistros;
window.desconciliarRegistros = desconciliarRegistros;

$(document).ready(function() {
    $("#datatable-list-conciliations").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/conciliacoes/');
    
    // Controle do campo dataConciliacao
    $('#dataConciliacao').on('input change', function() {
        updateConciliarButtonState();
    });
    
    // Controle do filtro conciliado
    $('#conciliado').on('change', function() {
        updateButtonVisibility();
        updateConciliarButtonState();
    });
    
    // Inicializa estado dos botões
    updateButtonVisibility();
    updateConciliarButtonState();
    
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
});