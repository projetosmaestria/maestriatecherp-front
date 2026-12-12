import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { config, base, escapar, seloVigencia, periodo, amostraCor } from "./config.js";
import { menuAcoes } from "./acoes.js";

function quantidade(qtd) {
    const n = Number(qtd) || 0;
    return n ? `<span class="grid-numero">${n.toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhum</span>';
}

function colunaAcoes(r) {
    const { rota } = config();
    // Sem a permissão Alterar o clique em Editar mostra o aviso em vez de abrir a tela
    return `
        <div class="btn-group">
            <a href="${base()}/${rota}/view/${r.codigo}" class="btn btn-sm btn-light border">Ver</a>
            <a ${linkPermitido(`${base()}/${rota}/edit/${r.codigo}`, "alterar")} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
            ${config().semAcoes ? "" : botaoMaisAcoes(menuAcoes(r))}
        </div>`;
}

// Desenho das colunas próprias das telas (tipo do catálogo de GET /grid_preferencia/crm_<cadastro>s)
const DESENHOS = {
    codigo: (r) => `<span class="grid-numero">${escapar(r.codigo)}</span>`,
    titulo: (r) => {
        const sub = r.descricao_reduzida ? `<div class="grid-subtitulo">${escapar(r.descricao_reduzida)}</div>` : "";
        const antiga = Number(r.saxweb_id) ? ' <i class="fas fa-lock text-muted small" title="Veio da integração antiga: só para consulta"></i>' : "";
        return `<div class="grid-titulo">${escapar(r.descricao)}${antiga}</div>${sub}`;
    },
    ativo: (r) => (r.ativo === "N" ? `<span class="badge badge-secondary">Inativ${config().artigo}</span>` : `<span class="badge badge-success">Ativ${config().artigo}</span>`),
    periodo: (r) => `${periodo(r)}<div>${seloVigencia(r, config().artigo)}</div>`,
    contagem: (r, c) => quantidade(r[c.dado]),
    origem: (r) => (Number(r.saxweb_id) ? '<span class="badge badge-light border">Integração antiga</span>' : '<span class="grid-subtitulo">—</span>'),
    texto: (r, c) => (r[c.dado] ? escapar(r[c.dado]) : '<span class="grid-subtitulo">—</span>'),
    // Estratégias: fases em ordem, como etiquetas numeradas
    fases: (r) => {
        const lista = String(r.fases_texto || "").split(" › ").filter(Boolean);
        if (!lista.length) return '<span class="badge badge-warning">Sem fases</span>';
        return `<div class="d-flex flex-wrap" style="gap:.25rem">${lista.map((f, i) => `<span class="badge badge-light border font-weight-normal">${i + 1}. ${escapar(f)}</span>`).join("")}</div>`;
    },
    // Status de oportunidades: amostra da cor e se o status encerra a oportunidade
    cor: (r) => amostraCor(r.cor_hex, `Cor ${r.cor_hex}`),
    encerrado: (r) => (r.encerrado === "S" ? '<span class="badge badge-secondary">Encerra a oportunidade</span>' : '<span class="badge badge-success">Aberta</span>'),
    sn: (r, c) => (r[c.dado] === "S" ? '<span class="badge badge-info">Sim</span>' : '<span class="grid-subtitulo">—</span>'),
};
const PRIORIDADE = { descricao: 1 };
const DIREITA = new Set(["moeda", "quantidade", "contagem", "numero"]);

const desenharCelula = (c, r) => (DESENHOS[c.tipo] ? DESENHOS[c.tipo](r, c) : formatarValor(c, r[c.dado]));

function htmlTabela(colunas) {
    return `
        <table id="datatable-cadastro-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/<tela>, na ordem).
 * Devolve { tabela, ordenacao, registro } — ordenacao: índice da coluna -> campo de ordenação da API;
 * registro(codigo): dados da linha carregada (para o "Mais ações").
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    const cfg = config();
    $("#datatable-list-cadastro").html(htmlTabela(colunas));
    const selecionavel = $(".tela").data("pode-excluir") !== 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: mídias pela descrição; campanhas e eventos pelo início, mais recentes primeiro; as demais na config
    const inicial = cfg.ordemInicial || (cfg.tipo === "midia" ? ["descricao", "asc"] : ["data_inicial", "desc"]);
    const indice = colunas.findIndex((c) => c.ordem === inicial[0]);
    const order = indice >= 0 ? [[indice + 1, inicial[1]]] : [];
    let carregados = {};

    const tabela = $("#datatable-cadastro-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order,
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
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = {
                offset: data.start,
                limit: data.length,
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);

            api_get(`${cfg.api}/`, params)
                .then((response) => {
                    if (response === "HTTP error: 422") toastr["warning"]("O filtro avançado tem uma condição inválida. Revise o filtro.", "Filtro avançado");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    carregados = Object.fromEntries(lista.map((r) => [String(r.codigo), r]));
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
                    toastr["error"](`Não foi possível carregar ${cfg.artigo}s ${cfg.plural}. Tente novamente.`);
                });
        },
    });
    return { tabela, ordenacao, registro: (codigo) => carregados[String(codigo)] };
}
