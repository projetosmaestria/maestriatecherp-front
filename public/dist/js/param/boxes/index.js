import { api_get } from "../../helpers/api/get.js";
import { api_delete } from "../../helpers/api/delete.js";

let caixasData = [];

$(document).ready(function () {
    carregarCaixas();

    $("#btnRecarregarTabela").on("click", function () {
        carregarCaixas();
    });

    $("#filtroTexto").on("keyup", function (e) {
        if (e.key === "Enter") {
            carregarCaixas();
        }
    });

    $("#btnBuscar").on("click", function () {
        carregarCaixas();
    });

    $(document).on("click", ".btn-remover-caixa", function () {
        const id = $(this).data("id");
        const nome = $(this).data("nome");
        removerCaixa(id, nome);
    });
});

function formatarBadgeSituacao(situacao) {
    const sit = (situacao || 'LIVRE').toUpperCase();
    if (sit === 'LIVRE') {
        return '<span class="badge badge-success px-2 py-1 font-weight-bold"><i class="fas fa-check-circle mr-1"></i> LIVRE</span>';
    } else if (sit === 'EM_USO') {
        return '<span class="badge badge-warning text-dark px-2 py-1 font-weight-bold"><i class="fas fa-spinner fa-spin mr-1"></i> EM USO</span>';
    } else if (sit === 'MANUTENCAO') {
        return '<span class="badge badge-danger px-2 py-1 font-weight-bold"><i class="fas fa-wrench mr-1"></i> MANUTENÇÃO</span>';
    }
    return `<span class="badge badge-secondary px-2 py-1">${situacao}</span>`;
}

function carregarCaixas() {
    const tbody = $("#tabelaCaixas tbody");
    tbody.html('<tr><td colspan="8" class="text-center py-4 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando registros...</td></tr>');

    const params = {
        texto: $("#filtroTexto").val().trim()
    };

    api_get('/caixa_carrinho', params)
        .then((response) => {
            caixasData = response && response.data ? response.data : (Array.isArray(response) ? response : []);
            renderizarTabela();
        })
        .catch((error) => {
            console.error("Erro ao carregar caixas:", error);
            tbody.html('<tr><td colspan="8" class="text-center py-4 text-danger"><i class="fas fa-exclamation-triangle mr-1"></i> Erro ao carregar caixas/carrinhos.</td></tr>');
        });
}

function renderizarTabela() {
    const tbody = $("#tabelaCaixas tbody");
    tbody.empty();

    if (caixasData.length === 0) {
        tbody.html('<tr><td colspan="8" class="text-center py-4 text-muted"><i class="fas fa-info-circle mr-1"></i> Nenhum caixa/carrinho encontrado.</td></tr>');
        return;
    }

    caixasData.forEach((item) => {
        const id = item.id;
        const codigo = item.codigo;
        const nome = item.nome;
        const situacaoHtml = formatarBadgeSituacao(item.situacao);
        const usuarioAtual = item.usuario_atual ? (item.usuario_atual.nome || item.usuario_atual.apelido) : '<span class="text-muted">—</span>';
        const dataVinculo = item.data_vinculo ? moment(item.data_vinculo).format("DD/MM/YYYY HH:mm") : '<span class="text-muted">—</span>';
        const ativoBadge = item.ativo === 'S' 
            ? '<span class="badge badge-success">Sim</span>' 
            : '<span class="badge badge-danger">Não</span>';

        const tr = `
            <tr>
                <td class="text-center font-weight-bold text-muted">${id}</td>
                <td class="text-center font-weight-bold text-primary">
                    <span class="badge badge-light border text-dark px-2 py-1"><i class="fas fa-qrcode mr-1"></i>${codigo}</span>
                </td>
                <td class="font-weight-bold text-dark">${nome}</td>
                <td class="text-center">${situacaoHtml}</td>
                <td>${usuarioAtual}</td>
                <td class="text-center small">${dataVinculo}</td>
                <td class="text-center">${ativoBadge}</td>
                <td class="text-center">
                    <div class="btn-group btn-group-sm">
                        <a href="${base_url}/param/boxes/edit/${id}" class="btn btn-outline-primary" title="Editar Caixa/Carrinho">
                            <i class="fas fa-edit"></i>
                        </a>
                        <a href="${base_url}/param/boxes/history/${id}" class="btn btn-outline-info" title="Ver Histórico de Utilização">
                            <i class="fas fa-history"></i>
                        </a>
                        <button type="button" class="btn btn-outline-danger btn-remover-caixa" data-id="${id}" data-nome="${nome}" title="Inativar Caixa">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
        tbody.append(tr);
    });
}

function removerCaixa(id, nome) {
    if (!confirm(`Deseja realmente inativar o caixa/carrinho '${nome}'?`)) {
        return;
    }

    api_delete(`/caixa_carrinho/${id}`)
        .then((response) => {
            toastr.success(response.message || "Caixa inativado com sucesso!");
            carregarCaixas();
        })
        .catch((error) => {
            console.error("Erro ao inativar caixa:", error);
            toastr.error(error.message || "Erro ao inativar caixa/carrinho.");
        });
}
