import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao } from "./situacao.js";

/*
 * Grid dos cartões recebidos com as colunas escolhidas pelo usuário (GET /grid_preferencia/cartoes_recebidos). A cor da
 * situação segue a grid do desktop (crédito a receber, hoje, vencido, conciliado, antecipado). Na conciliação, a
 * primeira coluna marca os lançamentos que podem ser conciliados; a seleção vale entre as páginas (ver selecao.js).
 * Os registros da página ficam em `registros` (código -> linha da API), usados pelo menu "Mais ações".
 */

export const registros = new Map();
/** Código do lançamento a partir das células da linha (a última é a das ações). */
export const codigoDaLinha = (celulas) => (String(celulas[celulas.length - 1]).match(/data-codigo="(\d+)"/) || [])[1] || "";
const vazio = '<span class="grid-subtitulo">—</span>';
const numero = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

const DESENHOS = {
    situacao: (r) => seloSituacao(r),
    conta: (r) => `<div class="grid-titulo">${escapar(r.conta_nome)}</div><div class="grid-subtitulo">Conta ${r.conta}</div>`,
    cartao: (r) => `<div class="grid-titulo">${escapar(r.cartao_nome || `Cartão ${r.cartao}`)}</div><div class="grid-subtitulo">${escapar(r.tipo_cartao_texto)}${r.manual ? " · lançado à mão" : ""}</div>`,
    titulos: (r) => (r.documento
        ? `<div class="grid-titulo">${escapar(r.documento)}</div>${r.titulos > 1 ? `<div class="grid-subtitulo">${r.titulos} títulos</div>` : ""}`
        : vazio),
    historico: (r) => `<span class="grid-subtitulo" title="${escapar(r.historico)}">${escapar(r.historico.length > 90 ? r.historico.slice(0, 90) + "…" : r.historico) || "—"}</span>`,
};
const VALORES = {
    taxa: (r) => `<span class="grid-numero">${numero(r.taxa)}%</span>`,
    valor_taxa: (r) => `<span class="grid-numero text-danger">${numero(r.valor_taxa)}</span>`,
    liquido: (r) => `<span class="grid-numero font-weight-bold">${numero(r.liquido)}</span>`,
    parcela: (r) => (r.parcela ? `<span class="grid-numero">${r.parcela}</span>` : vazio),
};
// Cartão, bruto, líquido e crédito são os últimos a ir para o "+"
const PRIORIDADE = { cartao: 4, liquido: 5, bruto: 6, credito: 7, situacao: 8 };
const DIREITA = new Set(["moeda", "numero"]);

function desenharCelula(c, r) {
    if (VALORES[c.coluna]) return VALORES[c.coluna](r);
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r);
    const valor = c.dado ? r[c.dado] : r[`col_${c.coluna}`];
    if (c.tipo === "data" && (!valor || String(valor).startsWith("0000"))) return vazio;
    return formatarValor(c, valor);
}

const colunaAcoes = (r) => `
    <div class="btn-group">
        <button type="button" class="btn btn-sm btn-light border" data-acao-cartao="detalhes" data-codigo="${r.codigo}" title="Ver os detalhes, os títulos de origem e o histórico"><i class="fas fa-eye mr-1"></i>Ver</button>
        ${botaoMaisAcoes(menuAcoes(r))}
    </div>`;

function htmlTabela(colunas, comSelecao) {
    return `
        <table id="datatable-cartoes-lista" class="table grid-padrao">
            <thead>
                <tr>
                    ${comSelecao ? '<th class="text-center"><input type="checkbox" id="marcar_pagina" title="Marcar os lançamentos em aberto desta página" aria-label="Marcar a página"></th>' : ""}
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function mensagemErro(erro) {
    const status = erro && erro.message ? (erro.message.match(/HTTP error: (\d+)/) || [])[1] : "";
    if (status === "403") return "Você não tem permissão para consultar os cartões recebidos.";
    if (status === "422") return "O filtro avançado tem uma condição inválida. Revise o filtro.";
    if (status === "503") return "O banco de dados está ocupado. Tente novamente em instantes.";
    return "Não foi possível carregar os cartões recebidos. Tente novamente.";
}

/**
 * Cria a grid. selecao (opcional, só na conciliação): { marcado(codigo), podeMarcar(r) } para desenhar as caixas.
 * aoCarregar(total, resumo) recebe os totais da API. Devolve { tabela, ordenacao } — ordenacao: índice -> campo da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas, selecao = null }) {
    $("#grid-lista").html(htmlTabela(colunas, !!selecao));
    const desloc = selecao ? 1 : 0;
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + desloc] = c.ordem; });
    // Pela data de crédito, como a conciliação do desktop
    const inicial = (colunas.findIndex((c) => c.coluna === "credito") + 1 || 1) - 1 + desloc;
    let ultimoResumo = null;
    let lista = []; // linhas da página atual (createdRow usa para marcar a seleção)

    const caixa = (r) => {
        if (!selecao) return [];
        if (!selecao.podeMarcar(r)) return ['<span class="text-muted" title="Só os lançamentos em aberto podem ser conciliados">—</span>'];
        return [`<input type="checkbox" class="marcar-cartao" data-codigo="${r.codigo}"${selecao.marcado(r.codigo) ? " checked" : ""} aria-label="Selecionar o lançamento ${r.codigo}">`];
    };

    const tabela = $("#datatable-cartoes-lista").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 250], [25, 50, 100, 250]],
        order: [[inicial, "asc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            ...(selecao ? [{ targets: 0, orderable: false, responsivePriority: 1, className: "text-center", width: "2rem" }] : []),
            ...colunas.map((c, i) => ({
                targets: i + desloc,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: colunas.length + desloc, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        createdRow: (tr, _dados, indice) => {
            const r = lista[indice];
            if (r) tr.dataset.codigo = r.codigo;
            if (r && selecao && selecao.marcado(r.codigo)) tr.classList.add("linha-selecionada");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : { column: inicial, dir: "asc" };
            const params = {
                offset: data.start,
                limit: data.length,
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "credito", ordem: ordem.dir }]),
            };
            Object.entries(getFiltros()).forEach(([k, v]) => { if (v !== "" && v !== undefined) params[k] = v; });

            api_get("/cartoes_recebidos/", params)
                .then((response) => {
                    if (typeof response === "string") throw new Error(response);
                    lista = response && Array.isArray(response.data) ? response.data : [];
                    const total = response && response.total ? parseInt(response.total, 10) : 0;
                    ultimoResumo = response && response.resumo ? response.resumo : null;
                    registros.clear();
                    lista.forEach((r) => registros.set(String(r.codigo), r));
                    callback({
                        draw: data.draw,
                        recordsTotal: total,
                        recordsFiltered: total,
                        data: lista.map((r) => [...caixa(r), ...colunas.map((c) => desenharCelula(c, r)), colunaAcoes(r)]),
                    });
                })
                .catch((erro) => {
                    lista = [];
                    ultimoResumo = null;
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    toastr["error"](mensagemErro(erro));
                });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultimoResumo));
    return { tabela, ordenacao };
}
