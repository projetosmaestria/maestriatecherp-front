import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (351.03) o clique mostra o aviso em vez de abrir a tela
    const editar = `<a ${linkPermitido(`${base}/general/group_mesh/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>`;
    return `
        <div class="btn-group">
            <a href="${base}/general/group_mesh/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            ${editar}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    rede: (r) => `<div class="grid-titulo">${escapar(r.nome)}</div>${r.email ? `<div class="grid-subtitulo">${escapar(r.email)}</div>` : ""}`,
    centro_custo: (r) => (r.centro_custo_id ? escapar(`${r.centro_custo_id} - ${r.centro_custo_nome || ""}`) : '<span class="grid-subtitulo">—</span>'),
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-success">Ativa</span>'),
};
// Cores da marca (tipo "cor"): amostra + código; vazia = a padrão da planilha de carregamento
const COR_PADRAO = { cor_fundo: "#BFBFBF", cor_texto: "#000000" };
DESENHOS.cor = (r, c) => {
    const valor = r[c.dado];
    const cor = valor || COR_PADRAO[c.dado] || "#FFFFFF";
    return `<span class="d-inline-block align-middle mr-1" style="width:1rem;height:1rem;border:1px solid #6c757d;border-radius:3px;background:${escapar(cor)}"></span>`
        + (valor ? `<span class="grid-numero">${escapar(valor)}</span>` : '<span class="grid-subtitulo">Padrão</span>');
};
// Logo / imagem (tipo "logo"): miniatura pela rota do Maestria ERP, que repassa a imagem da API com o token
DESENHOS.logo = (r) => (r.tem_logo === "S"
    ? `<img class="logo-rede-mini" src="${window.base_url || ""}/general/group_mesh/logo/${encodeURIComponent(r.codigo)}?v=${encodeURIComponent(r.logo_versao || "")}" alt="Logo de ${escapar(r.nome)}" loading="lazy" onerror="this.replaceWith(document.createTextNode('—'))">`
    : '<span class="grid-subtitulo">—</span>');
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { rede: 1, codigo: 4, qtd_clientes: 5, centro_custo: 6, ativo: 7, logo: 8 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.codigo)}</span>`;
    if (c.coluna === "qtd_clientes") return `<span class="grid-numero">${Number(r.qtd_clientes) || 0}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-redes-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/redes_grupos, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-redes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "rede") + 1 || 1;

    // Caixa de seleção sempre visível (padrão de telas); sem a permissão Excluir o botão Remover mostra o aviso
    const tabela = $("#datatable-redes-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "nome", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/rede_grupo/", params)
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
                    toastr["error"]("Não foi possível carregar as redes/grupos. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}

export { criarListagem, escapar };
