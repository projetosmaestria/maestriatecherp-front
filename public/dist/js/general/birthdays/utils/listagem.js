import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar } from "../../../helpers/acoes_registro.js";
import { botaoAcoes, telefoneValido, textoValido } from "./acoes.js";

/*
 * Grid de Clientes > Aniversariantes (GET /aniversariante), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/aniversariantes). A coluna 0 é a chave da linha ("<cliente>-<origem><sequência>"), usada
 * pela caixa de seleção e pela prévia do cliente.
 */

const ORIGENS = { C: ["Cliente", "badge-primary"], T: ["Contato", "badge-info"], S: ["Sócio", "badge-secondary"] };
const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Dia da semana em que cai o aniversário do período (ano do nascimento + idade que a pessoa faz). */
function diaDaSemana(r) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(r.data_nasc || "")) || r.faz === null || r.faz === undefined) return "";
    const ano = Number(r.data_nasc.slice(0, 4)) + Number(r.faz);
    let [mes, dia] = [Number(r.data_nasc.slice(5, 7)), Number(r.data_nasc.slice(8, 10))];
    const d = new Date(ano, mes - 1, dia);
    if (d.getMonth() !== mes - 1) d.setDate(0); // 29/02 em ano comum: 28/02
    return DIAS_SEMANA[d.getDay()];
}

/** Empresa ou cliente ligado ao aniversariante (linha de baixo do nome). */
function vinculo(r) {
    const cliente = textoValido(r.cliente_apelido) || r.cliente_nome || "";
    if (r.origem === "C") return textoValido(r.cliente_apelido) && r.cliente_apelido !== r.nome ? r.cliente_apelido : "";
    const papel = r.origem === "T" ? `Contato${textoValido(r.detalhe) ? ` (${r.detalhe})` : ""}` : "Sócio";
    return `${papel} de ${cliente}`;
}

const DESENHOS = {
    aniversario: (r) => {
        const selo = r.hoje === "S" ? ' <span class="badge badge-warning">Hoje</span>' : "";
        const fundacao = r.fundacao === "S" ? ' <span class="badge badge-light border">Fundação</span>' : "";
        const semana = diaDaSemana(r);
        return `<span class="grid-numero font-weight-bold">${escapar(r.dia_mes)}</span>${selo}${fundacao}${semana ? `<div class="grid-subtitulo">${semana}</div>` : ""}`;
    },
    pessoa: (r) => {
        const sub = vinculo(r);
        return `<div class="grid-titulo">${escapar(r.nome)}</div>${sub ? `<div class="grid-subtitulo">${escapar(sub)}</div>` : ""}`;
    },
    origem: (r) => {
        const [texto, classe] = ORIGENS[r.origem] || ["", "badge-light"];
        return `<span class="badge ${classe}">${texto}</span>`;
    },
    idade: (r) => {
        if (r.idade === null || r.idade === undefined) return "—";
        const faz = Number(r.faz) > Number(r.idade) ? `<div class="grid-subtitulo">faz ${r.faz}</div>` : "";
        return `<span class="grid-numero">${r.idade} ano${Number(r.idade) === 1 ? "" : "s"}</span>${faz}`;
    },
    telefone: (r, col) => {
        // "Telefone" mostra o primeiro válido entre o comercial e o residencial
        const t = col.coluna === "telefone" ? telefoneValido(r.telefone) || telefoneValido(r.telefone2) : telefoneValido(r[col.dado]);
        return t ? `<span class="grid-numero">${escapar(t)}</span>` : "—";
    },
    cidade: (r) => escapar([r.cidade, r.estado].filter((x) => textoValido(x)).join(" - ")) || "—",
    situacao: (r) => (r.ativo === "N" ? '<span class="badge badge-secondary">Inativo</span>' : '<span class="badge badge-success">Ativo</span>'),
    ultima_compra: (r, col) => {
        const v = r[col.dado];
        if (v === "-") {
            const aviso = document.querySelector(".tela")?.getAttribute("data-aviso-ultima-compra") || "";
            return `<a href="#" class="text-muted" data-sem-permissao="${escapar(aviso)}" title="Sem permissão"><i class="fas fa-lock"></i></a>`;
        }
        return formatarValor({ tipo: "data" }, v);
    },
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; as demais seguem a ordem escolhida (prioridadeColuna)
const PRIORIDADE = { pessoa: 1, aniversario: 3, celular: 4, origem: 6, idade: 7, telefone: 8, cidade: 9, vendedor: 10 };
const DIREITA = new Set(["moeda", "quantidade"]);

function desenharCelula(col, r) {
    if (DESENHOS[col.tipo]) return DESENHOS[col.tipo](r, col);
    return formatarValor(col, r[col.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-aniversariantes" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao, linhas } — ordenacao: índice da coluna ->
 * campo de ordenação da API; linhas: Map chave -> registro da página atual (usado pela prévia e pelas ações).
 */
function criarListagem({ getParams, aoCarregar, colunas }) {
    $("#datatable-list-aniversariantes").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const inicial = colunas.findIndex((c) => c.coluna === "aniversario") + 1 || 1;
    const linhas = new Map();

    // Só a resposta do último pedido vale (troca rápida de filtros não deixa contagem/linhas antigas)
    let ultimoPedido = 0;
    const tabela = $("#datatable-aniversariantes").DataTable({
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
                className: DIREITA.has(c.tipo) ? "text-right" : ["data", "telefone", "aniversario", "idade"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const pedido = ++ultimoPedido;
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "aniversario", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getParams(),
            };

            api_get("/aniversariante/", params)
                .then((response) => {
                    if (pedido !== ultimoPedido) return; // resposta de um filtro anterior: a grid já pediu de novo
                    // Erro da API (ex.: filtro avançado inválido): api_get devolve "HTTP error: <status>"
                    if (typeof response === "string") toastr["warning"]("Não foi possível aplicar os filtros. Confira o filtro avançado e tente de novo.");
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    linhas.clear();
                    lista.forEach((r) => linhas.set(String(r.id), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.id, ...colunas.map((col) => desenharCelula(col, r)), botaoAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar(total, response || {});
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar os aniversariantes. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao, linhas };
}

export { criarListagem, vinculo, ORIGENS };
