import { api_get } from "../../../helpers/api/get.js";
import { corParaHex, corDoTexto } from "./cores.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { botaoMercosGrid } from "../../../helpers/mercos_vinculo.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

// Onde o status aparece no Maestria ERP (campos S/N de cad_status)
const USOS = {
    exibir_em_orcamentos: "Orçamentos",
    exibir_em_pedidos: "Pedidos",
    aprovar_ordem_servico: "Aprova O.S.",
    site: "Site",
    visivel_cliente_online: "Cliente online",
};

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Selo com a própria cor do status, como aparece em pedidos e orçamentos
function seloStatus(s) {
    const fundo = corParaHex(s.cor);
    return `<span class="badge" style="background:${fundo};color:${corDoTexto(fundo)};border:1px solid rgba(0,0,0,.15);font-size:.8rem">${escapar(s.descricao)}</span>`;
}

function colunaUsos(s) {
    const marcados = Object.keys(USOS).filter((campo) => s[campo] === "S");
    if (!marcados.length) return '<span class="grid-subtitulo">Nenhum</span>';
    return marcados.map((campo) => `<span class="badge badge-light border mr-1">${USOS[campo]}</span>`).join("");
}

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(s) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1004.03) o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/general/status/view/${s.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/status/edit/${s.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${botaoMercosGrid("status", s.codigo, s.descricao)}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/status); as demais usam formatarValor()
const DESENHOS = {
    codigo: (s) => `<span class="grid-numero">${escapar(s.codigo)}</span>`,
    status: (s) => seloStatus(s),
    usos: (s) => colunaUsos(s),
    ativo: (s) => (s.situacao === "True" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'),
    cor: (s) => {
        const hex = corParaHex(s.cor);
        return `<span class="text-nowrap"><span class="d-inline-block align-middle mr-1 border rounded" style="width:14px;height:14px;background:${hex}"></span><span class="grid-numero">${hex}</span></span>`;
    },
    contagem: (s, c) => quantidade(s[c.dado]),
    // O desktop grava "0000-00-00" como data vazia
    data: (s, c) => formatarValor(c, String(s[c.dado] || "").startsWith("0000") ? "" : s[c.dado]),
};
// Status, caixa de seleção e Ver/Editar são as últimas a ir para o "+" (continuam visíveis no celular); as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { descricao: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

function desenharCelula(c, s) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](s, c);
    return formatarValor(c, s[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-status-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/status, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-status").html(htmlTabela(colunas));
    // Sem a permissão Excluir (1004.04) não há seleção na grid; o botão Remover mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pelo campo "ordem" (como aparece em pedidos e orçamentos); sem a coluna, pela descrição
    const indiceOrdem = colunas.findIndex((c) => c.coluna === "ordem");
    const colunaInicial = (indiceOrdem >= 0 ? indiceOrdem : Math.max(colunas.findIndex((c) => c.coluna === "descricao"), 0)) + 1;

    const tabela = $("#datatable-status-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "ativo"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "ordem", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/status/", params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((s) => [s.codigo, ...colunas.map((c) => desenharCelula(c, s)), colunaAcoes(s)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os status. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, USOS };
