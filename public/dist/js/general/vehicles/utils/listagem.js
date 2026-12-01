import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { corParaHex } from "../../status/utils/cores.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// "BI-COMBUSTÍVEL" -> "Bi-combustível"
const legivel = (texto) => String(texto || "").charAt(0) + String(texto || "").slice(1).toLowerCase();

function colunaAcoes(v) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (006.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/general/vehicles/edit/${v.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/vehicles/view/${v.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(v))}
        </div>`;
}

const vazio = '<span class="grid-subtitulo">—</span>';

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    placa: (v) => `<div class="grid-titulo grid-numero">${escapar(v.placa)}</div>${v.uf_placa ? `<div class="grid-subtitulo">${escapar(v.uf_placa)}</div>` : ""}`,
    veiculo: (v) => `<div class="grid-titulo">${escapar(v.modelo && v.modelo.descricao) || "—"}</div><div class="grid-subtitulo">${escapar(v.marca && v.marca.descricao)}${v.combustivel ? ` · ${escapar(legivel(v.combustivel))}` : ""}</div>`,
    cliente: (v) => {
        const nome = v.cliente && v.cliente.nome ? v.cliente.apelido || v.cliente.nome : "";
        return nome ? `<div class="grid-titulo">${escapar(nome)}</div>${v.cliente.cidade ? `<div class="grid-subtitulo">${escapar([v.cliente.cidade, v.cliente.estado].filter(Boolean).join(" - "))}</div>` : ""}` : vazio;
    },
    combustivel: (v) => escapar(legivel(v.combustivel)) || vazio,
    // Cor gravada pelo desktop (número BGR): amostra com o código hexadecimal
    cor: (v) => (Number(v.cor) || v.cor === 0 ? `<span class="d-inline-block border rounded align-middle mr-1" style="width:1.1rem;height:1.1rem;background:${corParaHex(v.cor)}"></span><span class="grid-subtitulo">${corParaHex(v.cor)}</span>` : vazio),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { placa: 1, veiculo: 4, cliente: 5, frota: 6, ano: 7 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, v) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](v);
    if (c.coluna === "ano") return `<span class="grid-numero">${escapar(v.ano) || "—"}</span>`;
    return formatarValor(c, v[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-veiculos-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/veiculos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-vehicles").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-veiculos-lista").DataTable({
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
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                // Marca/modelo e cliente quebram linha em vez de levar as demais colunas para o "+"
                className: DIREITA.has(c.tipo) ? "text-right" : ["placa", "data", "cor"].includes(c.tipo) ? "text-nowrap" : ["veiculo", "cliente"].includes(c.tipo) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "placa", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/veiculos/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((v) => [v.codigo, ...colunas.map((c) => desenharCelula(c, v)), colunaAcoes(v)]),
                    });
                    if (aoCarregar) aoCarregar(total);
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os veículos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem };
