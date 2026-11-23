import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(d || "") && !String(d).startsWith("0000") ? d.slice(0, 10).split("-").reverse().join("/") : "");

// Validade da CNH com selo: vencida, vence em até 30 dias ou válida
function situacaoCnh(validade) {
    if (!dataBr(validade)) return { texto: "Sem validade", cor: "secondary" };
    const hoje = new Date().toISOString().slice(0, 10);
    const em30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    if (validade < hoje) return { texto: "Vencida", cor: "danger" };
    if (validade <= em30) return { texto: "Vence em breve", cor: "warning" };
    return { texto: "Válida", cor: "success" };
}

// Situação da CNH calculada pela API (coluna "Situação da CNH")
const SITUACOES_API = { V: ["Vencida", "danger"], A: ["Vence em até 30 dias", "warning"], OK: ["Válida", "success"], S: ["Sem validade", "secondary"] };

function colunaAcoes(m) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1000.03) o clique mostra o aviso em vez de abrir a edição
    return `
        <div class="btn-group">
            <a href="${base}/general/drivers/view/${m.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/general/drivers/edit/${m.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

const quantidade = (qtd) => {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
};

// Desenho das colunas próprias da tela (pelo tipo do catálogo de GET /grid_preferencia/motoristas); as demais usam formatarValor()
const DESENHOS = {
    codigo: (m) => `<span class="grid-numero">${escapar(m.codigo)}</span>`,
    motorista: (m) => `<div class="grid-titulo">${escapar(m.nome)}</div>${m.cpf ? `<div class="grid-subtitulo">CPF <span class="grid-numero">${escapar(m.cpf)}</span></div>` : ""}`,
    cnh: (m) => `<span class="grid-numero">${escapar(m.cnh)}</span>${m.categoria ? `<div class="grid-subtitulo">Categoria ${escapar(m.categoria)}</div>` : ""}`,
    validade: (m) => {
        const s = situacaoCnh(m.validade);
        return `<span class="grid-numero">${dataBr(m.validade) || "—"}</span> <span class="badge badge-${s.cor}">${s.texto}</span>`;
    },
    situacao_cnh: (m, c) => {
        const [texto, cor] = SITUACOES_API[m[c.dado]] || ["—", "secondary"];
        return `<span class="badge badge-${cor}">${texto}</span>`;
    },
    contagem: (m, c) => quantidade(m[c.dado]),
    data: (m, c) => formatarValor(c, dataBr(m[c.dado]) ? m[c.dado] : ""),
};
// Motorista, caixa de seleção e Ver/Editar são as últimas a ir para o "+" (continuam visíveis no celular)
const PRIORIDADE = { nome: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

function desenharCelula(c, m) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](m, c);
    return formatarValor(c, m[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-motoristas-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/motoristas, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-drivers").html(htmlTabela(colunas));
    // Sem a permissão Excluir (1000.04) não há seleção na grid; o botão Remover mostra o aviso
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const colunaInicial = Math.max(colunas.findIndex((c) => c.coluna === "nome"), 0) + 1;

    const tabela = $("#datatable-motoristas-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "validade", "situacao_cnh"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/motorista/", params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((m) => [m.codigo, ...colunas.map((c) => desenharCelula(c, m)), colunaAcoes(m)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os motoristas. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, situacaoCnh };
