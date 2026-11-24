import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

/*
 * Grid do passo 1 de Clientes > Alterações dinâmicas (GET /cliente/alteracao_dinamica): caixa de seleção na
 * primeira coluna, colunas escolhidas pelo usuário (tela "clientes_alteracao") e clique na linha marcando o cliente.
 */

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Nomes só com símbolos (preenchimento do desktop) ficam vazios
function textoValido(t) {
    return /[\p{L}\p{N}]/u.test(String(t || "")) ? String(t).trim() : "";
}

const VAZIO = '<span class="grid-subtitulo">—</span>';

const DESENHOS = {
    cliente: (c) => {
        const fantasia = textoValido(c.apelido);
        const titulo = fantasia || c.nome;
        const sub = fantasia && fantasia !== c.nome ? c.nome : "";
        return `<div class="grid-titulo">${escapar(titulo)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
    },
    cidade: (c) => escapar([c.cidade, c.estado].filter(Boolean).join(" - ")) || VAZIO,
    vendedor: (c) => (c.vendedor_nome ? escapar(c.vendedor_nome) : '<span class="badge badge-light border">Sem vendedor</span>'),
    // Última compra de clientes de outros vendedores exige 477.02
    ultima_compra: (c) => (c.ultima_compra_bloqueada === "S"
        ? '<span class="text-muted" title="Sem permissão para ver a última compra de clientes de outros vendedores (477.02)"><i class="fas fa-lock"></i></span>'
        : formatarValor({ tipo: "data" }, c.ultima_compra)),
    situacao: (c) => (c.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    // Dias sem comprar pelas notas: '-' = sem a 477.01 (ou a 477.02 para clientes de outros vendedores); vazio = nunca comprou
    compra_dias: (c, col) => {
        const v = c[col.dado];
        if (v === "-") return '<span class="text-muted" title="Sem permissão para ver a última compra deste cliente (477.01 / 477.02)"><i class="fas fa-lock"></i></span>';
        if (v === null || v === undefined || v === "") return '<span class="grid-subtitulo" title="Sem compra nas empresas liberadas para você">nunca</span>';
        return formatarValor({ tipo: "numero" }, v);
    },
};
const PRIORIDADE = { cliente: 1, vendedor: 4, codigo: 5, rede_grupo: 6, tabela_preco: 7, ativo: 8 };

function desenharCelula(col, c) {
    if (col.coluna === "codigo") return `<span class="grid-numero">${escapar(c.codigo)}</span>`;
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](c, col);
    return formatarValor(col, c[col.dado]);
}

/**
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } (índice da coluna -> campo de ordenação).
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-clientes-alteracao").html(`
        <table id="datatable-clientes-alteracao" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "cliente") + 1 || 1;
    const base = window.base_url || "";

    // Só a resposta do último pedido vale (troca rápida de filtros não deixa contagem/linhas antigas)
    let ultimoPedido = 0;
    const tabela = $("#datatable-clientes-alteracao").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 2 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: ["data", "ultima_compra"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 3, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const pedido = ++ultimoPedido;
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            api_get("/cliente/alteracao_dinamica", {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            }).then((r) => {
                if (pedido !== ultimoPedido) return; // resposta de um filtro anterior: a grid já pediu de novo
                const lista = r && Array.isArray(r.data) ? r.data : [];
                const total = r && r.total ? parseInt(r.total, 10) : 0;
                if (typeof r === "string") toastr["error"]("Não foi possível carregar os clientes. Tente novamente.");
                callback({
                    draw: data.draw, recordsTotal: total, recordsFiltered: total,
                    data: lista.map((c) => [
                        c.codigo,
                        ...colunas.map((col) => desenharCelula(col, c)),
                        `<a href="${base}/general/clients/view/${encodeURIComponent(c.codigo)}" target="_blank" rel="noopener" class="btn btn-sm btn-light border" title="Abrir o cadastro em outra aba">Ver</a>`,
                    ]),
                });
                if (aoCarregar) aoCarregar(total);
            }).catch(() => {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr["error"]("Não foi possível carregar os clientes. Tente novamente.");
            });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, escapar, textoValido };
