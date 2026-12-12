import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { escapar, textoValido, seloSituacao, seloPrioridade, barraPercentual, selosAlerta, itensMenuTarefa, horas } from "./comum.js";

/*
 * Grid de Projetos > Tarefas e Minhas tarefas, com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/projeto_tarefas). Na ordem "Tarefa" (estrutura), as subtarefas aparecem abaixo da mãe, com
 * recuo; o nome do projeto e da atividade (ou a oportunidade, nas tarefas do CRM) ficam abaixo do título.
 */

const base = () => window.base_url || "";

/** Oportunidade (ou lead) dona da tarefa do CRM, com o link para o registro. */
export function origemCrm(r) {
    if (!r.crm_tipo) return "";
    const texto = escapar(textoValido(r.origem_texto) || `${r.crm_tipo === "L" ? "Lead" : "Oportunidade"} nº ${r.crm_id}`);
    return r.crm_link ? `<a href="${base()}/${r.crm_link}" title="${r.crm_tipo === "L" ? "Abrir o lead" : "Abrir a oportunidade"}"><i class="fas fa-handshake mr-1" aria-hidden="true"></i>${texto}</a>` : texto;
}

function colunaAcoes(r) {
    // Sem a permissão Alterar (1045.03) o clique mostra o aviso em vez de abrir a tela; nas tarefas do CRM vale a
    // permissão da oportunidade (pode_alterar da API)
    const editar = r.crm_tipo ? `href="${base()}/project/tasks/edit/${r.id}"` : linkPermitido(`${base()}/project/tasks/edit/${r.id}`, "alterar");
    return `
        <div class="btn-group">
            <a href="${base()}/project/tasks/view/${r.id}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenuTarefa(r))}
        </div>
        <a ${editar} class="btn btn-sm btn-light border ml-1" title="Editar"><i class="fas fa-pen"></i></a>`;
}

const DESENHOS = {
    // Horas apontadas (tarefa + subtarefas), em vermelho quando passam das previstas
    horas_apontadas: (r) => {
        const v = Number(r.col_horas_apontadas) || 0;
        if (!v) return '<span class="grid-subtitulo">—</span>';
        const previstas = Number(r.horas_previstas) || 0;
        const excedeu = previstas > 0 && v > previstas;
        return `<span class="grid-numero${excedeu ? " text-danger" : ""}"${excedeu ? ` title="Acima das ${horas(previstas)} previstas"` : ""}>${horas(v)}</span>`;
    },
    // Título com o recuo do nível, ícone de marco e o projeto/atividade abaixo
    tarefa: (r, c, { arvore }) => {
        const nivel = arvore ? Math.max(0, Number(r.nivel) - 1) : 0;
        const icone = r.tipo === "M" ? '<i class="fas fa-flag text-primary mr-1" title="Marco"></i>'
            : Number(r.qtd_subtarefas) > 0 ? '<i class="fas fa-folder-open text-muted mr-1" title="Tem subtarefas"></i>' : "";
        const sub = r.crm_tipo ? "" : [textoValido(r.nome_projeto), textoValido(r.nome_atividade)].filter(Boolean).join(" · ");
        const mae = !arvore && r.titulo_pai ? `<div class="grid-subtitulo"><i class="fas fa-level-up-alt fa-rotate-90 mr-1"></i>${escapar(r.titulo_pai)}</div>` : "";
        return `<div style="padding-left:${nivel * 1.25}rem">
            <div class="grid-titulo${["C", "X"].includes(r.situacao) ? " text-muted" : ""}">${nivel ? '<span class="text-muted mr-1">↳</span>' : ""}${icone}${escapar(r.titulo)}</div>
            ${mae}${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}${r.crm_tipo ? `<div class="grid-subtitulo">${origemCrm(r)}</div>` : ""}
            ${selosAlerta(r) ? `<div class="mt-1">${selosAlerta(r)}</div>` : ""}
        </div>`;
    },
    // Origem: o projeto ou a oportunidade (link)
    origem: (r) => (r.crm_tipo ? origemCrm(r) : textoValido(r.origem_texto) ? escapar(textoValido(r.origem_texto)) : '<span class="grid-subtitulo">—</span>'),
    pessoa: (r, c) => (textoValido(r[c.dado]) ? escapar(textoValido(r[c.dado])) : '<span class="grid-subtitulo">Sem responsável</span>'),
    situacao: (r) => seloSituacao(r.situacao),
    prioridade: (r) => seloPrioridade(r.prioridade),
    percentual: (r) => barraPercentual(r.percentual),
    prazo: (r) => {
        if (!r.fim_previsto) return '<span class="grid-subtitulo">—</span>';
        const data = String(r.fim_previsto).slice(0, 10).split("-").reverse().join("/");
        return r.atrasada === "S" ? `<span class="text-danger font-weight-bold" title="Fim previsto vencido">${data}</span>` : data;
    },
};
const PRIORIDADE = { tarefa: 1, situacao: 3, fim_previsto: 4, responsavel: 5, percentual: 6, prioridade: 7 };
const DIREITA = new Set(["moeda", "quantidade", "numero", "horas_apontadas"]);

function desenharCelula(c, r, opcoes) {
    if (c.coluna === "codigo") return `<span class="grid-numero">${escapar(r.id)}</span>`;
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c, opcoes);
    const valor = r[c.dado] ?? r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return '<span class="grid-subtitulo">—</span>';
    if (c.coluna === "horas_previstas") return valor === null || valor === undefined ? '<span class="grid-subtitulo">—</span>' : `<span class="grid-numero">${horas(valor)}</span>`;
    if (c.tipo === "texto") return textoValido(valor) ? escapar(textoValido(valor)) : '<span class="grid-subtitulo">—</span>';
    if (c.coluna === "subtarefas") return Number(valor) ? `<span class="grid-numero">${valor}</span>` : '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, valor);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-tarefas" class="table grid-padrao">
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
 * Cria a grid. Devolve { tabela, ordenacao, linhas } — linhas: Map código -> tarefa da página atual (prévia e menu).
 */
function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "tarefa") + 1 || 1;
    const linhas = new Map();

    const tabela = $("#datatable-tarefas").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) && c.coluna !== "codigo" ? "text-right text-nowrap" : ["data", "prazo", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const campo = ordenacao[ordem.column] || "estrutura";
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo, ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "") params[k] = v; });
            // Recuo das subtarefas só na ordem da estrutura (crescente)
            const opcoes = { arvore: campo === "estrutura" && ordem.dir !== "desc" };

            api_get("/projeto_tarefa/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    linhas.clear();
                    lista.forEach((r) => linhas.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((c) => desenharCelula(c, r, opcoes)), colunaAcoes(r)]),
                    });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar as tarefas. Tente novamente.");
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao, linhas };
}

export { criarListagem };
