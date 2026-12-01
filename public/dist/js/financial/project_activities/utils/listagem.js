import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";

// Rota da tela conforme o menu usado: financial/project_activities ou project/project_activities (módulo Projetos)
const rotaTela = () => $(".tela[data-rota]").first().data("rota") || "financial/project_activities";

/*
 * Grid da listagem de Atividades do projeto, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/projeto_atividades). O general/projects_ativities/utils/datatable.js continua sendo o modal
 * antigo de atividades usado por outras telas e não é alterado por esta tela.
 */

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const ANDAMENTOS = {
    N: '<span class="badge badge-secondary">Não iniciada</span>',
    A: '<span class="badge badge-info">Em andamento</span>',
    C: '<span class="badge badge-success">Concluída</span>',
};

/** "120:30:00" -> "120:30" (vazio para 00:00, como o desktop grava sem esforço). */
function esforco(valor) {
    const m = /^(\d+):(\d{2})/.exec(String(valor ?? ""));
    return m && !(Number(m[1]) === 0 && m[2] === "00") ? `${m[1]}:${m[2]}` : "";
}

// Fim estimado vencido sem fim real: a data aparece em destaque
const atrasada = (r) => r.andamento !== "C" && r.data_fim_estimado && String(r.data_fim_estimado) > "1900"
    && String(r.data_fim_estimado).slice(0, 10) < new Date().toLocaleDateString("sv-SE");

function colunaAcoes(r) {
    const base = window.base_url || "";
    // Sem a permissão Alterar (1033.03) o clique mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base}/${rotaTela()}/view/${r.id_atividade}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base}/${rotaTela()}/edit/${r.id_atividade}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    // Descrição em destaque com o tipo de atividade abaixo
    atividade: (r) => `<div class="grid-titulo">${escapar(r.descricao)}</div>`
        + (textoValido(r.nome_tipo) ? `<div class="grid-subtitulo">${escapar(textoValido(r.nome_tipo))}</div>` : ""),
    projeto: (r) => (Number(r.lig_id_projeto) > 0
        ? `<div>${escapar(textoValido(r.nome_projeto) || "(projeto não encontrado)")}</div><div class="grid-subtitulo">Projeto ${escapar(r.lig_id_projeto)}${r.projeto_ativo === "N" ? " · inativo" : ""}</div>`
        : '<span class="grid-subtitulo">—</span>'),
    andamento: (r) => ANDAMENTOS[r.andamento] || ANDAMENTOS.N,
    esforco: (r, c) => (esforco(r[c.dado]) ? `<span class="grid-numero">${esforco(r[c.dado])}</span>` : '<span class="grid-subtitulo">—</span>'),
};
// Colunas principais são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { atividade: 1, projeto: 4, andamento: 5, codigo: 6, fim_estimado: 7, qtd_lancamentos: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "esforco"]);

function desenharCelula(c, r) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id_atividade)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    const valor = r[c.dado];
    // Datas "0000-00-00" gravadas pelo desktop ficam em branco
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    if (c.coluna === "fim_estimado" && atrasada(r)) return `<span class="text-danger" title="Fim estimado vencido e sem fim real">${formatarValor(c, valor)}</span>`;
    if (c.tipo === "texto") return textoValido(valor) ? escapar(textoValido(valor)) : '<span class="grid-subtitulo">—</span>';
    if (c.coluna === "qtd_lancamentos") return `<span class="grid-numero">${(Number(valor) || 0).toLocaleString("pt-BR")}</span>`;
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-atividades-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) && c.coluna !== "codigo" ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/projeto_atividades, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;

    // Caixa de seleção sempre visível (padrão de telas); sem a permissão Excluir o botão Remover mostra o aviso
    const tabela = $("#datatable-atividades-lista").DataTable({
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
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "desc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "id_atividade", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });

            api_get("/projeto_atividade/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id_atividade, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as atividades. Tente novamente.");
                });
        },
    });
    // Resumo pelo desenho da grid: o DataTables descarta respostas antigas quando os filtros mudam rápido
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

export { criarListagem, escapar, esforco, rotaTela };
