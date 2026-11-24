import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Valores de preenchimento do desktop ("(  )     -    ", "(00)0000-0000") e nomes só com símbolos ficam vazios
function telefoneValido(t) {
    const d = String(t || "").replace(/\D/g, "");
    return d.length >= 10 && /[1-9]/.test(d.slice(2)) ? String(t).trim() : "";
}

function textoValido(t) {
    return /[\p{L}\p{N}]/u.test(String(t || "")) ? String(t).trim() : "";
}

function colunaAcoes(c) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (001.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/clients/edit/${c.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    // "Mais ações": as do menu de contexto da consulta de clientes do desktop (utils/acoes.js)
    return `
        <div class="btn-group">
            <a href="${base}/general/clients/view/${c.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(c))}
        </div>`;
}

function colunaCliente(c) {
    const fantasia = textoValido(c.apelido);
    const titulo = fantasia || c.nome;
    const subtitulo = [fantasia && fantasia !== c.nome ? c.nome : "", c.vendedor_nome ? `Vendedor: ${c.vendedor_nome}` : ""].filter(Boolean);
    return `<div class="grid-titulo">${escapar(titulo)}</div>${subtitulo.length ? `<div class="grid-subtitulo">${escapar(subtitulo.join(" · "))}</div>` : ""}`;
}

const CADEADO_COMPRA = '<span class="text-muted" title="Sem permissão para ver a última compra deste cliente (477.01 / 477.02)"><i class="fas fa-lock"></i></span>';

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    cliente: (c) => colunaCliente(c),
    documento: (c) => `<span class="grid-numero">${escapar(c.doc)}</span><div class="grid-subtitulo">${c.tipo === "F" ? "Pessoa física" : "Pessoa jurídica"}</div>`,
    cidade: (c) => escapar([c.cidade, c.estado].filter(Boolean).join(" - ")) || "—",
    telefone: (c, col) => {
        // "Telefone" mostra o primeiro válido entre comercial, celular e residencial
        const t = col.coluna === "telefone" ? telefoneValido(c.telefone) || telefoneValido(c.celular) || telefoneValido(c.telefone_res) : telefoneValido(c[col.dado]);
        return t ? `<span class="grid-numero">${escapar(t)}</span>` : "—";
    },
    situacao: (c) => (c.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    // Data e dias da última compra: '-' = sem a 477.01 (ou a 477.02 para clientes de outros vendedores)
    compra_data: (c, col) => (c[col.dado] === "-" ? CADEADO_COMPRA : formatarValor({ tipo: "data" }, c[col.dado])),
    compra_dias: (c, col) => (c[col.dado] === "-" ? CADEADO_COMPRA : formatarValor({ tipo: "numero" }, c[col.dado])),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { cliente: 1, codigo: 4, doc: 5, cidade: 6, telefone: 7, ativo: 8 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(col, c) {
    if (col.coluna === "codigo") return `<span class="grid-numero">${escapar(c.codigo)}</span>`;
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c, col);
    return formatarValor(col, c[col.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-clientes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/clientes, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-clients").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || colunas.findIndex((c) => c.ordem) + 1 || 1;

    const tabela = $("#datatable-clientes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, visible: selecionavel, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right" : ["data", "documento", "telefone"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "codigo", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/cliente/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((c) => [c.codigo, ...colunas.map((col) => desenharCelula(col, c)), colunaAcoes(c)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os clientes. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, telefoneValido, textoValido, escapar };
