import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Grid do painel Compras > Avaliação de fornecedores, com as colunas escolhidas pelo usuário (catálogo de
 * GET /grid_preferencia/avaliacao_fornecedor). Tipos próprios da tela: fornecedor, classe (selo colorido), nota (0 a
 * 100 com barrinha), percentual e tendencia (variação do IQF sobre o mês anterior). Clique na linha abre a prévia
 * (index.js); duplo clique ou Enter abre o cadastro do fornecedor.
 */

export const CLASSES = {
    A: { texto: "A", rotulo: "Preferencial" },
    B: { texto: "B", rotulo: "Aprovado" },
    C: { texto: "C", rotulo: "Aprovado com restrição" },
    D: { texto: "D", rotulo: "Bloqueado ou em reavaliação" },
    O: { texto: "Em observação", rotulo: "Poucos recebimentos: a nota ainda é provisória" },
};

const numeroBr = (v, casas = 1) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const vazio = '<span class="grid-subtitulo">—</span>';

/** Selo da classe (A verde, B azul, C amarelo, D vermelho, em observação cinza). */
export function seloClasse(classe, grande = false, curto = false) {
    const c = CLASSES[classe];
    if (!c) return vazio;
    const texto = classe === "O" && curto ? "Obs." : c.texto;
    return `<span class="af-classe af-classe-${classe}${grande ? " af-classe-grande" : ""}" title="${escapar(classe === "O" ? `Em observação: ${c.rotulo.toLowerCase()}` : `Classe ${classe}: ${c.rotulo}`)}">${escapar(texto)}</span>`;
}

/** Nota de 0 a 100 com a barrinha (cor pela classe da nota, quando informada). */
export function nota(valor, classe = "") {
    if (valor === null || valor === undefined || valor === "") return vazio;
    const largura = Math.max(0, Math.min(100, Number(valor)));
    const cor = classe ? ` af-cor-${classe}` : "";
    return `<span class="af-nota"><span class="grid-numero">${numeroBr(valor)}</span><span class="af-nota-barra${cor}"><span style="width:${largura}%"></span></span></span>`;
}

export const percentual = (v) => (v === null || v === undefined || v === "" ? vazio : `<span class="grid-numero">${numeroBr(v)}%</span>`);

/** Variação do IQF sobre o mês anterior: ▲ verde, ▼ vermelho. */
export function tendencia(v) {
    if (v === null || v === undefined || v === "") return '<span class="grid-subtitulo" title="Sem nota no mês anterior">—</span>';
    // Arredonda antes de comparar (0,02 aparece como "= 0", não "▲ 0,0")
    const n = Math.round(Number(v) * 10) / 10;
    if (n > 0) return `<span class="af-sobe grid-numero" title="Subiu ${numeroBr(n)} ponto(s) sobre o mês anterior">▲ ${numeroBr(n)}</span>`;
    if (n < 0) return `<span class="af-desce grid-numero" title="Caiu ${numeroBr(-n)} ponto(s) sobre o mês anterior">▼ ${numeroBr(-n)}</span>`;
    return '<span class="af-igual grid-numero" title="Igual ao mês anterior">= 0</span>';
}

/** Cor da barra do IQF pela classe (em observação usa a azul padrão). */
const corDaNota = (r) => (["A", "B", "C", "D"].includes(r.classe) ? r.classe : "");

const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");
export const nomeFornecedor = (r) => textoValido(r.fornecedor_nome) || textoValido(r.fornecedor_razao) || `Fornecedor ${r.fornecedor}`;

export const urlFornecedor = (codigo) => `${window.base_url || ""}/general/providers/view/${encodeURIComponent(codigo)}`;

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <a ${linkPermitido(urlFornecedor(r.fornecedor), "fornecedor")} class="btn btn-sm btn-light border" title="Abrir o cadastro do fornecedor">Fornecedor</a>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    fornecedor: (r) => {
        const razao = textoValido(r.fornecedor_razao);
        const sub = [razao && razao !== nomeFornecedor(r) ? escapar(razao) : "", r.fornecedor_cidade_uf ? escapar(r.fornecedor_cidade_uf) : ""].filter(Boolean).join(" · ");
        return `<div class="grid-titulo">${escapar(nomeFornecedor(r))}</div><div class="grid-subtitulo">Cód. <span class="grid-numero">${escapar(r.fornecedor)}</span>${sub ? ` · ${sub}` : ""}</div>`;
    },
    classe: (r) => seloClasse(r.classe),
    nota: (r, c) => nota(r[c.dado], c.coluna === "iqf" ? corDaNota(r) : ""),
    percentual: (r, c) => percentual(r[c.dado]),
    tendencia: (r, c) => tendencia(r[c.dado]),
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"
const PRIORIDADE = { fornecedor: 1, classe: 2, iqf: 3 };
const DIREITA = new Set(["nota", "percentual", "tendencia", "numero", "quantidade", "moeda"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    if (c.coluna === "atraso_medio" && r[c.dado] !== null && r[c.dado] !== undefined) return `<span class="grid-numero">${numeroBr(r[c.dado])}</span>`;
    return formatarValor(c, r[c.dado]);
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-avaliacao-lista" class="table grid-padrao">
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
 * Cria a grid com as colunas escolhidas. Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo da API.
 * aoCarregar(resposta) recebe { total, ativa, periodo } a cada carga.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#datatable-list-avaliacao").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;

    const tabela = $("#datatable-avaliacao-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        // Sem ordem escolhida a API ordena pela classe (A primeiro) e pelo maior IQF
        order: [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "classe" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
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

            api_get("/avaliacao_fornecedor", params)
                .then((response) => {
                    const lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    lista.forEach(lembrar);
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [r.fornecedor, ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                    if (aoCarregar) aoCarregar({ total, ativa: !(response && response.ativa === false), periodo: response && response.periodo, lista });
                })
                .catch(() => {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"]("Não foi possível carregar a avaliação de fornecedores. Tente novamente.");
                });
        },
    });
    return { tabela, ordenacao };
}
