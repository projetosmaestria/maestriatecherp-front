import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";

// Situação gravada em caixa_carrinho (L/U/M/AC) -> texto e cor do selo
const SITUACOES = {
    L: ["Livre", "success"],
    U: ["Em uso", "primary"],
    M: ["Manutenção", "warning"],
    AC: ["Aguardando conferência", "info"],
};

// Índice da coluna na tabela -> campo de ordenação da API
const ORDENACAO = { 1: "codigo", 2: "nome", 3: "situacao", 5: "ativo" };

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Nome da empresa como aparece nos filtros e no formulário
function nomeEmpresa(e) {
    const nome = e.nome_reduz || e.nome_fantasia || e.razao_social || `Empresa ${e.codigo}`;
    return `${nome}${e.cidade ? ` · ${e.cidade}` : ""} (${e.codigo})`;
}

async function carregarEmpresas() {
    const resposta = await api_get("/empresa", { limit: 100 }).catch(() => null);
    const lista = resposta && Array.isArray(resposta.data) ? resposta.data : Array.isArray(resposta) ? resposta : [];
    return lista.map((e) => ({ codigo: String(e.codigo), nome: nomeEmpresa(e) }));
}

function seloSituacao(situacao) {
    const [texto, cor] = SITUACOES[situacao] || [situacao || "—", "secondary"];
    return `<span class="badge badge-${cor}">${escapar(texto)}</span>`;
}

function colunaUso(c) {
    if (!c.usuario_atual && !c.pedido_atual_id) return '<span class="grid-subtitulo">—</span>';
    const usuario = c.usuario_atual ? c.usuario_atual.apelido || c.usuario_atual.nome : "";
    return `<div class="grid-titulo">${escapar(usuario || "—")}</div>${c.pedido_atual_id ? `<div class="grid-subtitulo">Pedido ${escapar(c.pedido_atual_id)}</div>` : ""}`;
}

function colunaAcoes(c) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1001.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/boxes/edit/${c.id}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    // Em uso no celular ou aguardando conferência: liberar manualmente (1001.07; sem ela o clique mostra o aviso)
    const liberar = ["U", "AC"].includes(c.situacao)
        ? `<button type="button" class="btn btn-sm btn-light border btn-liberar-caixa" data-id="${escapar(c.id)}" data-codigo="${escapar(c.codigo)}" data-nome="${escapar(c.nome)}" data-situacao="${escapar(c.situacao)}" data-pedido="${escapar(c.pedido_atual_id || "")}" data-usuario="${escapar(c.usuario_atual ? c.usuario_atual.apelido || c.usuario_atual.nome : "")}" title="Liberar o carrinho"><i class="fas fa-unlock"></i></button>`
        : "";
    return `
        <div class="btn-group">
            <a href="${base}/general/boxes/view/${c.id}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${liberar}
        </div>`;
}

function htmlTabela() {
    return `
        <table id="datatable-caixas-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Código / QR</th>
                    <th>Caixa / carrinho</th>
                    <th>Situação</th>
                    <th>Em uso por</th>
                    <th>Cadastro</th>
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarListagem({ getFiltros, aoCarregar, empresas }) {
    $("#datatable-list-boxes").html(htmlTabela());
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const nomes = Object.fromEntries(empresas.map((e) => [e.codigo, e.nome]));

    return $("#datatable-caixas-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[1, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            { targets: 1, responsivePriority: 4, className: "text-nowrap" },
            { targets: 2, responsivePriority: 1 },
            { targets: 3, responsivePriority: 5 },
            { targets: 4, orderable: false, responsivePriority: 6 },
            { targets: 5, responsivePriority: 7 },
            { targets: 6, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ORDENACAO[ordem.column] || "codigo", ordem: ordem.dir }]),
                ...getFiltros(),
            };

            api_get("/caixa_carrinho", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((c) => [
                            c.id,
                            `<span class="grid-numero">${escapar(c.codigo)}</span>`,
                            `<div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar(nomes[String(c.empresa_id)] || `Empresa ${c.empresa_id}`)}</div>`,
                            seloSituacao(c.situacao),
                            colunaUso(c),
                            c.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>',
                            colunaAcoes(c),
                        ]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os caixas/carrinhos. Tente novamente.");
                });
        },
    });
}

export { criarListagem, carregarEmpresas, seloSituacao, SITUACOES, ORDENACAO };
