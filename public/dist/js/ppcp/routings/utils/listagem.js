import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { itensMenu } from "./acoes.js";
import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const vazio = '<span class="grid-subtitulo">—</span>';

/** "01:30:00" -> "1 h 30 min"; "00:00:45" -> "45 s"; zero -> "—". */
export function tempoLegivel(t) {
    const [h, m, s] = String(t || "").split(":").map((n) => parseInt(n, 10) || 0);
    if (!h && !m && !s) return "";
    if (!h && !m) return `${s} s`;
    return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ") || `${h} h`;
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1007.03) o clique mostra o aviso em vez de abrir a edição
    const editar = `<a ${linkPermitido(`${base}/ppcp/routings/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/ppcp/routings/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    // "Aplica-se a": o produto (com referência) ou o grupo de produtos (com quantos produtos usam o roteiro)
    produto: (r) => (r.tipo === "G"
        ? `<div class="grid-titulo"><i class="fas fa-layer-group text-muted mr-1" aria-hidden="true"></i>${escapar(r.grupo_nome) || `Grupo ${escapar(r.grupo_id)}`}
            <span class="badge badge-info font-weight-normal">Grupo de produtos</span>${r.grupo_ativo ? "" : ' <span class="badge badge-secondary">Grupo inativo</span>'}</div>
            <div class="grid-subtitulo">${r.produtos_usam ? `${r.produtos_usam.toLocaleString("pt-BR")} produto${r.produtos_usam === 1 ? "" : "s"} sem roteiro próprio usa${r.produtos_usam === 1 ? "" : "m"}` : "Nenhum produto usa agora"} · Cód. grupo ${escapar(r.grupo_id)}</div>`
        : `<div class="grid-titulo">${escapar(r.produto) || `Produto ${escapar(r.produto_id)}`}${r.produto_ativo ? "" : ' <span class="badge badge-secondary">Produto inativo</span>'}</div>
            <div class="grid-subtitulo">Cód. ${escapar(r.produto_id)}${r.referencia ? ` · Ref. ${escapar(r.referencia)}` : ""}</div>`),
    // Produtos que usam: só no roteiro de grupo (no roteiro de produto não se aplica)
    produtos_usam: (r) => (r.tipo === "G" ? `<span class="grid-numero">${Number(r.produtos_usam || 0).toLocaleString("pt-BR")}</span>` : vazio),
    tipo_roteiro: (r) => (r.tipo === "G" ? '<span class="badge badge-info font-weight-normal">Grupo de produtos</span>' : '<span class="badge badge-light border font-weight-normal">Produto</span>'),
    roteiro: (r) => `<span class="grid-numero">${escapar(r.roteiro)}</span>${r.roteiro_padrao ? ` <span class="badge badge-light border" title="${r.tipo === "G" ? "Roteiro do grupo usado na OP dos produtos sem roteiro próprio" : "Roteiro usado ao gerar a OP quando nenhum outro é escolhido"}">Padrão${r.tipo === "G" ? " do grupo" : ""}</span>` : ""}`,
    setor: (r) => escapar(r.setor) || vazio,
    tempo: (r, c) => {
        const valor = r[c.dado];
        const legivel = tempoLegivel(valor);
        return legivel ? `<span class="grid-numero" title="${escapar(valor)}">${legivel}</span>` : vazio;
    },
    celulas: (r) => {
        const lista = Array.isArray(r.celulas) ? r.celulas : [];
        if (!lista.length) return vazio;
        const mostradas = lista.slice(0, 3).map((c) => `<span class="badge badge-light border font-weight-normal mr-1 mb-1">${escapar(c)}</span>`).join("");
        return `${mostradas}${lista.length > 3 ? `<span class="grid-subtitulo" title="${escapar(lista.slice(3).join(", "))}">+${lista.length - 3}</span>` : ""}`;
    },
};
// Prioridade no celular (menor aparece primeiro)
const PRIORIDADE = { produto: 1, roteiro: 4, tipo: 5, etapas: 6, tempo_total: 7, setor: 8, celulas: 9 };
const DIREITA = new Set(["moeda", "quantidade", "tempo", "produtos_usam"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-roteiros-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/roteiros_producao, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-routings").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-roteiros-lista").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "roteiro" ? "text-nowrap" : ["celulas", "texto"].includes(c.tipo) ? "grid-quebra" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: 1, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "produto", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/operacoes/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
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
                    toastr["error"]("Não foi possível carregar os roteiros. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}
