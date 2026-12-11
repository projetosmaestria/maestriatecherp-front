import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, itensMenu, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";

/*
 * Grid de Parâmetros > Parâmetros da API, com as colunas escolhidas pelo usuário (GET /grid_preferencia/parametros_api).
 * O token aparece só mascarado (o começo); o completo, quando pode ser mostrado, fica no formulário (470.05).
 */

export const registros = new Map();

const hoje = () => new Date().toISOString().slice(0, 10);
const diasAte = (data) => Math.round((new Date(`${String(data).slice(0, 10)}T00:00:00`) - new Date(`${hoje()}T00:00:00`)) / 86400000);

export function menuAcoes(r) {
    return itensMenu([
        ["Token", [["ver", "fa-eye", "Ver"], ["alterar", "fa-pen", "Alterar"]]],
        ["Excluir", [["excluir", "fa-trash-alt", "Excluir"]]],
    ], { atributo: "acao-token", codigo: r.id });
}

const colunaAcoes = (r) => `
    <div class="btn-group">
        <a href="${base()}/param/api_parameters/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
        ${botaoMaisAcoes(menuAcoes(r))}
    </div>`;

function seloTipo(r) {
    if (r.tipo === "INTEGRACAO") return '<span class="badge badge-info">Integração</span>';
    return '<span class="badge badge-light border">Aplicação</span>';
}

function seloValidade(r) {
    if (!r.validade) return r.tipo === "INTEGRACAO" ? '<span class="grid-subtitulo">Sem validade</span>' : '<span class="grid-subtitulo">—</span>';
    const dias = diasAte(r.validade);
    if (dias < 0) return `<span class="badge badge-danger" title="Vencido: a API recusa o token">Venceu em ${dataBr(r.validade)}</span>`;
    if (dias <= 15) return `<span class="badge badge-warning" title="Vence em ${dias} dia(s)">${dataBr(r.validade)}</span>`;
    return `<span class="grid-numero">${dataBr(r.validade)}</span>`;
}

function textoUso(r) {
    if (!r.ultimo_uso) return '<span class="grid-subtitulo">Sem uso</span>';
    const direto = r.ultima_forma === "DIRETO"
        ? '<div class="grid-subtitulo text-warning" title="A integração ainda manda o token em cada chamada. Peça a troca pelo acesso de 1 hora (POST /auth/integracao).">token direto</div>'
        : "";
    return `<span class="grid-numero">${dataBr(r.ultimo_uso)}</span>${direto}`;
}

function descricao(r) {
    let sub = "";
    if (r.tipo === "INTEGRACAO") {
        sub = r.colaborador_id
            ? `<div class="grid-subtitulo"><i class="fas fa-user-cog mr-1"></i>${escapar(r.colaborador_id)} - ${escapar(r.colaborador_nome)}${r.colaborador_ativo === "N" ? ' <span class="badge badge-secondary">usuário inativo</span>' : ""}</div>`
            : '<div class="grid-subtitulo text-danger">Sem usuário de integração</div>';
    } else if (r.fila_integracao) {
        sub = '<div class="grid-subtitulo"><i class="fas fa-stream mr-1"></i>Maestria ERP, aplicativo e fila de integração</div>';
    }
    return `<div class="grid-titulo">${escapar(r.descricao || "(sem descrição)")}</div>${sub}`;
}

const DESENHOS = {
    descricao: descricao,
    tipo_token: seloTipo,
    mascarado: (r) => `<code class="text-muted">${escapar(r.mascarado)}</code>`,
    situacao: (r) => (r.ativo === "S" ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'),
    validade: seloValidade,
    uso: textoUso,
    fila: (r) => (r.fila_integracao ? (r.fila_ativa === "S" ? '<span class="badge badge-success">Fila ativa</span>' : '<span class="badge badge-secondary">Fila parada</span>') : '<span class="grid-subtitulo">—</span>'),
    codigo: (r) => `<span class="grid-numero">${escapar(r.id)}</span>`,
};
const PRIORIDADE = { descricao: 1, tipo: 3, ativo: 4, ultimo_uso: 5, validade: 6, codigo: 7, mascarado: 8 };
const DIREITA = new Set(["numero", "moeda"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, c.dado ? r[c.dado] : r[`col_${c.coluna}`]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-parametros-api" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/** Cria a grid. Devolve { tabela, ordenacao }. */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "codigo") + 1 || 1;
    const tabela = $("#datatable-parametros-api").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : (["tipo_token", "situacao", "validade", "codigo"].includes(c.tipo) ? "text-nowrap" : ""),
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const coluna = colunas[ordem.column - 1];
            const params = {
                offset: data.start, limit: data.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || (coluna && coluna.coluna) || "codigo", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });
            api_get("/parametros_api/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    const itens = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    itens.forEach((r) => registros.set(String(r.id), r));
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: itens.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]) });
                })
                .catch((erro) => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
                    toastr["error"](status === "422" ? "O filtro avançado tem uma condição inválida." : "Não foi possível carregar os parâmetros da API. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}
