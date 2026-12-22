import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const SELOS = { P: '<span class="badge badge-info">Própria</span>', A: '<span class="badge badge-primary">Administrada</span>' };
const quantidade = (qtd) => {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
};
const coeficiente = (v) => (v === null || v === undefined || v === "" ? "" : `<span class="grid-numero">${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 6, maximumFractionDigits: 7 })}</span>`);

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (445.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/realty/properties/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/realty/properties/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/imoveis); as demais usam formatarValor()
// Shopping: box com uma locação ativa em cada empresa; o locatário aparece uma vez, com as locações dele abaixo
function locacoesPorLocatario(locacoes) {
    const grupos = new Map();
    locacoes.forEach((l) => {
        const nome = l.locatario_nome || "Locatário não encontrado";
        grupos.set(nome, [...(grupos.get(nome) || []), l]);
    });
    return [...grupos].map(([nome, lista]) => `<div>${escapar(nome)}</div>${lista.map((l) => `<div class="grid-subtitulo">Locação ${escapar(l.codigo)} · ${escapar(l.empresa_nome || `Empresa ${l.filial}`)}</div>`).join("")}`).join("");
}

const DESENHOS = {
    imovel: (r) => `<div class="grid-titulo">${escapar(r.identificacao || "(sem identificação)")}</div><div class="grid-subtitulo">Cód. ${escapar(r.codigo)}</div>`,
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    tipo_admin: (r) => SELOS[r.tipo_admin] || '<span class="badge badge-light border">Sem tipo</span>',
    empresa: (r) => `<div>${escapar(r.empresa_nome || `Empresa ${r.filial}`)}</div><div class="grid-subtitulo">Empresa ${escapar(r.filial)}</div>`,
    proprietario: (r) => (r.proprietario_nome
        ? `<div>${escapar(r.proprietario_nome)}</div>${r.qtd_proprietarios > 1 ? `<div class="grid-subtitulo">+ ${r.qtd_proprietarios - 1} proprietário${r.qtd_proprietarios > 2 ? "s" : ""}</div>` : ""}`
        : '<span class="grid-subtitulo">Sem proprietário</span>'),
    locacao: (r) => {
        if ((r.locacoes || []).length > 1) return locacoesPorLocatario(r.locacoes);
        return r.locatario_nome
            ? `<div>${escapar(r.locatario_nome)}</div><div class="grid-subtitulo">Locação ${escapar(r.locacao_codigo)}</div>`
            : '<span class="badge badge-light border">Disponível</span>';
    },
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    contagem: (r, c) => quantidade(r[c.dado]),
    coeficiente: (r, c) => coeficiente(r[c.dado]),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { imovel: 1, locacao: 2, ativo: 3 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "coeficiente", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-imoveis-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/imoveis, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 * aoLinha(registro) recebe cada imóvel carregado (para o menu "Mais ações" e a prévia).
 */
function criarListagem({ getFiltros, aoCarregar, colunas, aoLinha }) {
    $("#datatable-list-properties").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "imovel"), 0) + 1;

    const tabela = $("#datatable-imoveis-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem || !!c.sql,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "tipo_admin", "sn", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "identificacao", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/imovel/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    if (aoLinha) lista.forEach(aoLinha);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.codigo, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os imóveis. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, escapar, SELOS };
