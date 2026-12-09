import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu, linkCadastro } from "./acoes.js";

/* Grid de Contábil e Escrita > Plano contábil: colunas escolhidas pelo usuário (GET /grid_preferencia/plano_contabil). */

// Registros da página atual (prévia e Mais ações usam sem consultar de novo)
export const registros = new Map();

export const urlConta = (modo, codigo) => `${window.base_url || ""}/accounting/accounting_plan/${modo}/${codigo}`;

const CORES_TIPO = { A: "badge-info", P: "badge-warning", R: "badge-primary", L: "badge-success", C: "badge-secondary" };
/** Selo do tipo de conta (Ativo, Passivo, Resultado, Patrimônio líquido, Compensação). */
export const seloTipo = (r) => (r.tipo_conta ? `<span class="badge ${CORES_TIPO[r.tipo_conta] || "badge-light border"}">${escapar(r.tipo_conta_nome)}</span>` : "");
/** Selo da situação: só a inativa chama atenção. */
export const seloSituacao = (r) => (r.ativa === "N" ? '<span class="badge badge-secondary">Inativa</span>' : '<span class="badge badge-light border">Ativa</span>');
/** Sintética (grupo, com subcontas) ou analítica (recebe lançamentos). */
export const seloAnaSin = (r) => (r.ana_sin === "S"
    ? '<span class="badge badge-light border" title="Conta sintética: agrupa as subcontas e não recebe lançamentos"><i class="fas fa-folder-open mr-1 text-warning"></i>Sintética</span>'
    : '<span class="badge badge-light border" title="Conta analítica: recebe os lançamentos contábeis"><i class="far fa-file-alt mr-1"></i>Analítica</span>');

/** Avisos da estrutura da conta (conta superior não cadastrada, titular gravado diferente da superior). */
export function avisosEstrutura(r) {
    const avisos = [];
    if (r.superior_cod && !r.superior) avisos.push(`A conta superior ${r.superior_cod} não está cadastrada.`);
    else if (r.titular_desatualizado) avisos.push("O titular gravado é diferente da conta superior pelo código: use \"Atualizar titular das contas\".");
    return avisos;
}

/** Atributos do link "Editar": com o plano idêntico o aviso; senão o link com a permissão de alterar. */
export const linkEditar = (r) => linkCadastro(linkPermitido(urlConta("edit", r.codigo), "alterar"));

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a href="${urlConta("view", r.codigo)}" class="btn btn-sm btn-light border">Ver</a>
            ${botaoMaisAcoes(itensMenu(r))}
            <a ${linkEditar(r)} class="btn btn-sm btn-light border" title="Editar"><i class="fas fa-pen"></i></a>
        </div>`;
}

/** Conta como na árvore do desktop: recuada pelo nível, nome em destaque e o código abaixo. */
function celulaConta(r) {
    const nivel = Math.max(Number(r.nivel) || 1, 1);
    const avisos = avisosEstrutura(r);
    const alerta = avisos.length ? ` <i class="fas fa-exclamation-triangle text-warning" title="${escapar(avisos.join(" "))}"></i>` : "";
    const icone = r.ana_sin === "S" ? '<i class="fas fa-folder-open text-warning mr-1" aria-hidden="true"></i>' : "";
    return `<div class="pc-conta" style="--pc-nivel:${nivel - 1}">
            <div class="grid-titulo${r.ana_sin === "S" ? "" : " pc-analitica"}">${icone}${escapar(r.nome)}${alerta}</div>
            <div class="grid-subtitulo grid-numero">${escapar(r.cod_contabil)}</div>
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    conta: (r) => celulaConta(r),
    codigo: (r, c) => (Number(r[c.dado]) ? `<span class="grid-numero">${escapar(r[c.dado])}</span>` : ""),
    tipo_conta: (r) => seloTipo(r),
    ana_sin: (r) => seloAnaSin(r),
    natureza: (r) => (r.deb_cre ? escapar(r.deb_cre_nome) : '<span class="grid-subtitulo">—</span>'),
    situacao: (r) => seloSituacao(r),
    contagem: (r, c) => ((Number(r[c.dado]) || 0) ? `<span class="grid-numero">${Number(r[c.dado]).toLocaleString("pt-BR")}</span>` : '<span class="grid-subtitulo">Nenhuma</span>'),
};
const PRIORIDADE = { conta: 1, tipo_conta: 4, situacao: 5, codigo: 6 };
const DIREITA = new Set(["contagem", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-plano-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas (metadados de GET /grid_preferencia/plano_contabil, na ordem).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-plano").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    // Ordem inicial: pelo código contábil, como a árvore do plano
    const colunaInicial = Math.max(colunas.findIndex((c) => c.ordem === "cod_contabil"), 0) + 1;

    const tabela = $("#datatable-plano-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: [[colunaInicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : ["codigo", "data", "tipo_conta", "ana_sin", "situacao"].includes(c.tipo) ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: colunaInicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "cod_contabil", ordem: ordem.dir }]),
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };

            api_get("/plano_contabil/", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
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
                    toastr["error"]("Não foi possível carregar o plano contábil. Tente novamente.");
                });
        },
    });
    // O Responsive mede as colunas no primeiro desenho, às vezes antes de a fonte da tela carregar: mede de novo depois
    tabela.one("draw", () => {
        const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
        fontes.then(() => requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc()));
    });
    return { tabela, ordenacao };
}
