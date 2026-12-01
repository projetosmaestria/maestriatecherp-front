import { api_get } from "../../helpers/api/get.js";

function GetEmpresa() {
    api_get("/empresa/", { situacao: 'A' }).then((response) => {
        const filialSelect = document.getElementById('filial');
        
        if (filialSelect) {
            filialSelect._defaultHTML = '<option value="">Todas as filiais</option>';
            filialSelect.innerHTML = filialSelect._defaultHTML;
            
            response.data.forEach(empresa => {
                const option = document.createElement('option');
                option.value = empresa.codigo;
                option.textContent = empresa.nome_reduz || empresa.razao_social;
                filialSelect.appendChild(option);
            });
        }
    });
}

function GetProjeto() {
    api_get("/projeto/").then((response) => {
        const projetoSelect = document.getElementById('projeto');

        if (projetoSelect) {
            projetoSelect._defaultHTML = '<option value="">Todos os projetos</option>';
            projetoSelect.innerHTML = projetoSelect._defaultHTML;

            response.data.forEach(projeto => {
                const option = document.createElement('option');
                option.value = projeto.id_projeto;
                option.textContent = projeto.descricao;
                projetoSelect.appendChild(option);
            });
        }
    });
}

function limparFiltros() {
    const dataInicio = document.getElementById('data-de');
    const dataFim = document.getElementById('data-ate');
    
    if (dataInicio) dataInicio.value = '';
    if (dataFim) dataFim.value = '';

    const filialSelect = document.getElementById('filial');
    const projetoSelect = document.getElementById('projeto');
    
    if (filialSelect && filialSelect._defaultHTML) {
        filialSelect.innerHTML = filialSelect._defaultHTML;
    }
    
    if (projetoSelect && projetoSelect._defaultHTML) {
        projetoSelect.innerHTML = projetoSelect._defaultHTML;
    }

    // Desativa o auto-refresh ao limpar filtros
    const autoRefreshSwitch = document.getElementById('autoRefreshSwitch');
    if (autoRefreshSwitch) {
        autoRefreshSwitch.checked = false;
        if (autoRefreshInterval) {
            clearInterval(autoRefreshInterval);
            autoRefreshInterval = null;
        }
    }

    GetEmpresa();
    GetProjeto();
    CarregarPedidos();
}

function CarregarPedidos() {

    const kanbanContainer = document.querySelector('.kanban-container');
    if (!kanbanContainer) return;

    const overlay = document.createElement('div');
    overlay.className = 'kanban-loading-overlay';
    overlay.innerHTML = `<div class="kanban-loading-spinner"></div>`;
    kanbanContainer.appendChild(overlay);

    document.querySelectorAll('.kanban-cards').forEach(column => column.innerHTML = '');
    document.querySelectorAll('.column-count').forEach(count => count.textContent = '0');

    const filialValue = (document.getElementById('filial')?.value || '').toString();
    const projetoValue = (document.getElementById('projeto')?.value || '').toString();
    const dataDeValue = document.getElementById('data-de')?.value || '';
    const dataAteValue = document.getElementById('data-ate')?.value || '';

    const filtros = {};
    if (filialValue && filialValue !== '') filtros.filial_id = filialValue;
    if (projetoValue && projetoValue !== '') filtros.id_projeto = projetoValue;
    if (dataDeValue.match(/^\d{4}-\d{2}-\d{2}$/)) filtros.data_inicio = dataDeValue;
    if (dataAteValue.match(/^\d{4}-\d{2}-\d{2}$/)) filtros.data_fim = dataAteValue;

    api_get('/pedido/controlePedidos', filtros).then((response) => { 
        
        const counters = {
            pedido: 0,
            faturado: 0,
            transito: 0,
            entregue: 0
        };

        response.data.forEach(pedido => {
            // Determina a coluna com base na situação e dados das notas/rastreamentos
            let statusColumn = 'pedido';
            let situacaoText = '';
            let situacaoClass = '';
            
            // Verifica se tem notas
            const hasNotas = pedido.notas && pedido.notas.length > 0;
            
            // Variáveis para verificação de rastreamento
            let hasDataColetaValida = false;
            let hasDataEntregaValida = false;
            let hasDataEntregaNula = true; 

            if (hasNotas) {
                pedido.notas.forEach(nota => {
                    if (nota.rastreamento && nota.rastreamento.length > 0) {
                        nota.rastreamento.forEach(rastreamento => {
                            if (
                                rastreamento.data_coleta && 
                                !rastreamento.data_coleta.startsWith('0000-00-00') &&
                                rastreamento.data_coleta.trim() !== ''
                            ) {
                                hasDataColetaValida = true;
                            }
                            if (
                                rastreamento.data_entrega && 
                                !rastreamento.data_entrega.startsWith('0000-00-00') &&
                                rastreamento.data_entrega.trim() !== ''
                            ) {
                                hasDataEntregaValida = true;
                                hasDataEntregaNula = false;
                            }
                        });
                    }
                });
            }
            
            if (hasDataEntregaValida) {
                situacaoText = 'Entregue';
                situacaoClass = 'status-entregue';
                statusColumn = 'entregue';
            }
            else if (hasDataColetaValida && hasDataEntregaNula) {
                situacaoText = 'Em Trânsito';
                situacaoClass = 'status-transito';
                statusColumn = 'transito';
            }
            else if (pedido.situacao === 'FI' && hasNotas) {
                situacaoText = 'Faturado';
                situacaoClass = 'status-faturado';
                statusColumn = 'faturado';
            }
            else {
                situacaoText = 'Pedido';
                situacaoClass = 'status-pedido';
                statusColumn = 'pedido';
            }
            
            counters[statusColumn]++;

            const dataPedido = formatarData(pedido.data_cadastro);
            const previsaoEntrega = formatarData(pedido.previsao_entrega);
            const dataEntrega = formatarData(pedido.data_entrega);

            const card = document.createElement('div');
            card.className = `kanban-card ${statusColumn}`;
            card.dataset.id = pedido.id;
            card.dataset.status = statusColumn;
            card.innerHTML = `
                <div class="card-header-content">
                    <span class="card-filial">${pedido.filial_id?.razao_social || 'N/A'}</span>
                    ${situacaoText ? `<span class="card-situacao ${situacaoClass}">${situacaoText}</span>` : ''}
                </div>
                <div class="card-numero">${pedido.codigo || 'N/A'}</div>
                <div class="card-cliente">${pedido.cliente?.nome || 'Cliente não informado'}</div>
                <div class="card-info">
                    ${pedido.previsao_entrega ? `
                    <div class="card-info-row">
                        <span class="card-info-label">Previsão de entrega:</span>
                        <span>${getStatusIndicator(pedido.previsao_entrega)} ${previsaoEntrega}</span>
                    </div>` : ''}
                    ${statusColumn === 'entregue' ? `
                    <div class="card-info-row">
                        <span class="card-info-label">Data entrega:</span>
                        <span>${dataEntrega}</span>
                    </div>` : ''}
                    <div class="card-info-row">
                        <span class="card-info-label">Projeto:</span>
                        <span>${pedido.id_projeto?.descricao || 'N/A'}</span>
                    </div>
                    <div class="card-info-row">
                        <span class="card-info-label">Data pedido:</span>
                        <span>${dataPedido}</span>
                    </div>
                </div>
            `;

            const column = document.getElementById(`${statusColumn}-cards`);
            if (column) {
                column.appendChild(card);
            }
        });

        Object.keys(counters).forEach(status => {
            const counterElement = document.getElementById(`count-${status}`);
            if (counterElement) {
                counterElement.textContent = counters[status];
            }
        });
        if (kanbanContainer.contains(overlay)) {
            kanbanContainer.removeChild(overlay);
        }
    });
}

function getStatusIndicator(previsaoEntrega) {
    if (!previsaoEntrega || previsaoEntrega === '0000-00-00') return '';
    
    const hoje = new Date();
    hoje.setUTCHours(0, 0, 0, 0);
    
    const dataPrevisao = new Date(previsaoEntrega + 'T00:00:00Z');
    
    const diffTime = dataPrevisao - hoje;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays <= 7) {
        return '<span class="status-indicator status-danger"></span>';
    } else if (diffDays <= 10) {
        return '<span class="status-indicator status-warning"></span>';
    } else {
        return '<span class="status-indicator status-ok"></span>';
    }
}

function formatarData(dataString) {
    if (!dataString || dataString === '0000-00-00') return 'N/A';
    
    const data = new Date(dataString + 'T00:00:00Z');
    
    const dia = String(data.getUTCDate()).padStart(2, '0');
    const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
    const ano = data.getUTCFullYear();
    
    return `${dia}/${mes}/${ano}`;
}

function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

let autoRefreshInterval = null;
const AUTO_REFRESH_DELAY = 180000; // 3 minutos em milissegundos

// Adicione esta função para controlar o auto-refresh
function toggleAutoRefresh() {
    const autoRefreshSwitch = document.getElementById('autoRefreshSwitch');
    
    if (autoRefreshSwitch.checked) {
        // Inicia o auto-refresh
        autoRefreshInterval = setInterval(() => {
            console.log('Atualização automática executada');
            CarregarPedidos();
        }, AUTO_REFRESH_DELAY);
        
        // Carrega imediatamente ao ativar
        CarregarPedidos();
    } else {
        // Para o auto-refresh
        if (autoRefreshInterval) {
            clearInterval(autoRefreshInterval);
            autoRefreshInterval = null;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {

    GetEmpresa();
    GetProjeto();

    ['filial', 'projeto'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', CarregarPedidos);
    });

    const debouncedCarregarPedidos = debounce(() => {
        const dataDe = document.getElementById('data-de')?.value || '';
        const dataAte = document.getElementById('data-ate')?.value || '';

        const dataDeValida = dataDe.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(dataDe);
        const dataAteValida = dataAte.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(dataAte);

        // Só chama a função se a data estiver vazia ou completa (com 10 caracteres)
        if ((dataDe === '' || dataDeValida) && (dataAte === '' || dataAteValida)) {
            CarregarPedidos();
        }
    }, 500);

    // Aplica no evento 'input' para ter feedback ao digitar
    ['data-de', 'data-ate'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', debouncedCarregarPedidos);
    });

    const autoRefreshSwitch = document.getElementById('autoRefreshSwitch');
    if (autoRefreshSwitch) {
        autoRefreshSwitch.addEventListener('change', toggleAutoRefresh);
    }

    // Carrega os pedidos inicialmente
    CarregarPedidos();
});

window.addEventListener('beforeunload', () => {
    if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
    }
});

export {
    GetEmpresa,
    GetProjeto,
    limparFiltros,
    CarregarPedidos
};
