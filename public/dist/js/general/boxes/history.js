import { api_get } from "../../helpers/api/get.js";

$(document).ready(function () {
    const id = parseInt($("#id_caixa").val(), 10) || 0;

    carregarDadosCaixa(id);
    carregarHistoricoCaixa(id);

    $("#btnRecarregarHistorico").on("click", function () {
        carregarHistoricoCaixa(id);
    });
});

function carregarDadosCaixa(id) {
    if (!id) return;

    api_get(`/caixa_carrinho/${id}`)
        .then((caixa) => {
            if (!caixa) return;
            const html = `
                <div class="d-flex align-items-center flex-wrap">
                    <span class="badge badge-primary mr-2" style="font-size: 0.95rem;">
                        <i class="fas fa-qrcode mr-1"></i> ${caixa.codigo}
                    </span>
                    <strong class="text-dark" style="font-size: 1.1rem;">${caixa.nome}</strong>
                    <span class="badge badge-${caixa.situacao === 'LIVRE' ? 'success' : 'warning'} ml-2">
                        ${caixa.situacao}
                    </span>
                </div>
            `;
            $("#caixa_header_info").html(html);
        })
        .catch((error) => {
            console.error("Erro ao carregar dados do caixa:", error);
            $("#caixa_header_info").html(`<span class="text-muted">Caixa #${id}</span>`);
        });
}

function carregarHistoricoCaixa(id) {
    if (!id) return;

    const tbody = $("#tabelaHistorico tbody");
    tbody.html('<tr><td colspan="8" class="text-center py-4 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando histórico...</td></tr>');

    api_get(`/caixa_carrinho/${id}/historico`)
        .then((response) => {
            const lista = Array.isArray(response) ? response : (response && response.data ? response.data : []);
            tbody.empty();

            if (lista.length === 0) {
                tbody.html('<tr><td colspan="8" class="text-center py-4 text-muted"><i class="fas fa-info-circle mr-1"></i> Nenhum histórico registrado para este caixa até o momento.</td></tr>');
                return;
            }

            lista.forEach((item) => {
                const histId = item.id;
                const usuario = item.usuario_nome || `Usuário #${item.usuario_id}`;
                const pedidoId = item.pedido_id;
                const pedidoInterna = item.pedido_id_interna ? ` (ID: ${item.pedido_id_interna})` : '';
                const cliente = item.cliente_nome || '<span class="text-muted">—</span>';
                const dataInicio = item.data_inicio ? moment(item.data_inicio).format("DD/MM/YYYY HH:mm:ss") : '-';
                const dataFim = item.data_fim ? moment(item.data_fim).format("DD/MM/YYYY HH:mm:ss") : '<span class="badge badge-warning text-dark">Em Andamento</span>';
                
                let statusBadge = `<span class="badge badge-secondary">${item.status}</span>`;
                if (item.status === 'INICIADO') {
                    statusBadge = '<span class="badge badge-info px-2 py-1"><i class="fas fa-play mr-1"></i> Iniciado</span>';
                } else if (item.status === 'FINALIZADO') {
                    statusBadge = '<span class="badge badge-success px-2 py-1"><i class="fas fa-check-circle mr-1"></i> Finalizado</span>';
                } else if (item.status === 'CANCELADO') {
                    statusBadge = '<span class="badge badge-danger px-2 py-1"><i class="fas fa-times-circle mr-1"></i> Cancelado</span>';
                }

                const observacao = item.observacao || '<span class="text-muted small">—</span>';

                const tr = `
                    <tr>
                        <td class="text-center font-weight-bold text-muted">${histId}</td>
                        <td class="font-weight-bold text-dark"><i class="fas fa-user text-secondary mr-1"></i> ${usuario}</td>
                        <td class="text-center font-weight-bold text-primary">#${pedidoId}${pedidoInterna}</td>
                        <td>${cliente}</td>
                        <td class="text-center small">${dataInicio}</td>
                        <td class="text-center small">${dataFim}</td>
                        <td class="text-center">${statusBadge}</td>
                        <td class="small text-muted">${observacao}</td>
                    </tr>
                `;
                tbody.append(tr);
            });
        })
        .catch((error) => {
            console.error("Erro ao carregar histórico do caixa:", error);
            tbody.html('<tr><td colspan="8" class="text-center py-4 text-danger"><i class="fas fa-exclamation-triangle mr-1"></i> Erro ao carregar histórico do caixa.</td></tr>');
        });
}
