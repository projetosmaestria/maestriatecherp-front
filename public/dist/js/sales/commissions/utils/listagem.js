import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { botaoMaisAcoes, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { itensMenu, lembrar } from "./acoes.js";

/*
 * Grid do Gerenciador de comissões (GET /comissao_gerenciador, server-side) com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/vendas_comissoes). A primeira coluna marca as comissões ainda sem pagamento (liberadas ou
 * bloqueadas) para as ações em lote; as pagas ficam com a caixa desabilitada (o estorno é pela linha ou pela prévia).
 * Valores restritos (072.04) chegam vazios da API e aparecem com cadeado.
 */

export const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cadeado = '<span class="text-muted" title="Dado restrito: exige a permissão Visualizar dados restritos (072.04)"><i class="fas fa-lock"></i></span>';

// Linhas já carregadas (todas as páginas vistas), para somar os selecionados e agrupar por vendedor
export const linhas = new Map();
/** Comissão marcável: ainda sem pagamento gerado (liberar, bloquear, ajustar; gerar pagamento usa só as liberadas). */
export const marcavel = (r) => !!r && !(r.selos && r.selos.paga);

export function selos(r, { compacto = false } = {}) {
    const s = r.selos || {};
    const lista = [];
    if (s.paga) lista.push(`<span class="badge badge-success" title="Pagamento gerado${r.data_pgto ? ` em ${dataBr(r.data_pgto)}` : ""}">Paga</span>`);
    if (s.devolucao) lista.push('<span class="badge badge-danger" title="Devolução: comissão negativa">Devolução</span>');
    if (s.cancelada) lista.push('<span class="badge badge-warning" title="O faturamento foi cancelado">Cancelada</span>');
    if (s.faturamento_excluido) lista.push('<span class="badge badge-dark" title="O faturamento desta comissão foi excluído: ela não pode ser paga">Faturamento excluído</span>');
    if (s.titulo_excluido) lista.push('<span class="badge badge-dark" title="O título a receber desta comissão foi excluído">Título excluído</span>');
    if (!compacto && Number(r.cartao)) lista.push('<span class="badge badge-light border" title="Comissão dividida por transação de cartão">Cartão</span>');
    return lista.join(" ");
}

export function textoFaturamento(r) {
    if (r.selos && r.selos.faturamento_excluido) return `Faturamento ${escapar(r.nota)}`;
    if (r.numero_nf === null || r.numero_nf === undefined) return `Faturamento ${cadeado}`;
    return `${escapar(r.serie || "")} ${escapar(r.numero_nf)}`.trim();
}
export const nomeCliente = (r) => r.cliente_fantasia || r.cliente_nome || (Number(r.cliente) ? `Cliente ${r.cliente}` : "");

function colunaFaturamento(r) {
    const s = selos(r, { compacto: true });
    // Título que é um número (série e nº): a coluna fica na largura do número e os selos e o cliente quebram linha, para
    // as colunas padrão caberem a 1366 px
    return `<div class="grid-titulo grid-numero">${textoFaturamento(r)}</div>${s ? `<div class="text-wrap">${s}</div>` : ""}
        <div class="grid-subtitulo">${escapar(nomeCliente(r))}${r.cidade_uf ? ` · ${escapar(r.cidade_uf)}` : ""}</div>`;
}

function colunaLiberacao(r) {
    if (r.liberado !== "S") return '<span class="badge badge-secondary">Bloqueada</span>';
    const detalhe = [r.tipo_lib_texto, dataBr(r.data_lib)].filter(Boolean).join(" · ");
    return `<span class="badge badge-success">Liberada</span>${detalhe ? `<div class="grid-subtitulo text-wrap">${escapar(detalhe)}</div>` : ""}`;
}

const valorRestrito = (v, formatar) => (v === null || v === undefined ? cadeado : formatar(v));
const numeroCor = (v, texto) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}">${texto}</span>`;

// Desenho das colunas próprias da tela; as demais usam formatarValor() pelo tipo do catálogo
const DESENHOS = {
    faturamento: colunaFaturamento,
    vendedor: (r) => `<div class="text-wrap">${escapar(r.vendedor_nome || `Colaborador ${r.vendedor}`)}</div>${r.vendedor_tipo === "I" ? '<div class="grid-subtitulo">Indicação</div>' : ""}`,
    parcela: (r) => (r.parcela_texto ? `<span class="grid-numero">${escapar(r.parcela_texto)}</span>` : '<span class="grid-subtitulo" title="Comissão pelo faturamento inteiro">—</span>'),
    transacao: (r) => valorRestrito(r.transacao_tipo, (v) => escapar(v)),
    base: (r) => numeroCor(r.base, moeda(r.base)),
    percentual: (r) => valorRestrito(r.percentual, (v) => numeroCor(v, `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`)),
    comissao: (r) => valorRestrito(r.comissao, (v) => `<strong>${numeroCor(v, moeda(v))}</strong>`),
    comissao_paga: (r) => valorRestrito(r.comissao_paga, (v) => numeroCor(v, moeda(v))),
    data_pgto: (r) => (r.data_pgto ? `<span class="text-nowrap">${dataBr(r.data_pgto)}</span>` : '<span class="grid-subtitulo">—</span>'),
    liberacao: colunaLiberacao,
};
// Colunas principais (1 a 3) são as últimas a ir para o "+"; depois as listadas aqui (4 em diante), nessa ordem; as demais
// seguem a ordem escolhida pelo usuário (prioridadeColuna)
const PRIORIDADE = { faturamento: 1, comissao: 4, vendedor: 5, liberacao: 6, vencimento: 7, base: 8 };
const DIREITA = new Set(["moeda", "quantidade", "numero"]);
const DIREITA_COLUNA = new Set(["base", "percentual", "comissao", "comissao_paga"]);

function htmlTabela(colunas) {
    return `
        <table id="datatable-comissoes" class="table grid-padrao table-sm">
            <thead>
                <tr>
                    <th></th>
                    ${colunas.map((c) => `<th${DIREITA.has(c.tipo) || DIREITA_COLUNA.has(c.coluna) ? ' class="text-right"' : ""}>${escapar(c.rotulo).replace(/\//g, "/<wbr>")}</th>`).join("")}
                    <th></th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-comissao" data-codigo="${escapar(r.codigo)}" title="Ver a prévia da comissão">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

/**
 * Cria a grid com as colunas escolhidas. aoCarregar(resposta) recebe a resposta inteira da API (total, totais, avisos).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarListagem({ getFiltros, aoCarregar, colunas }) {
    $("#grid-lista").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const ultima = colunas.length + 1;
    const indiceCadastro = colunas.findIndex((c) => c.coluna === "data_cadastro");

    const tabela = $("#datatable-comissoes").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        order: indiceCadastro >= 0 ? [[indiceCadastro + 1, "asc"]] : [],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) || DIREITA_COLUNA.has(c.coluna) ? "text-right" : c.tipo === "data" ? "text-nowrap" : "",
            })),
            { targets: ultima, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        createdRow: (tr, dados) => {
            const r = linhas.get(String(dados[0]));
            if (r && r.liberado !== "S" && !(r.selos && r.selos.paga)) tr.classList.add("text-muted");
        },
        drawCallback: function () {
            // Comissão paga não é marcável (o pagamento já foi gerado). A cada desenho vale a situação atual da linha:
            // depois de um estorno (recarga parcial) a comissão volta a "sem pagamento" e a caixa é habilitada de novo
            const api = this.api();
            api.rows({ page: "current" }).every(function () {
                const r = linhas.get(String(this.data()[0]));
                const celula = api.cell(this.index(), 0).checkboxes;
                if (r && !marcavel(r)) celula.disable();
                else celula.enable();
            });
        },
        ajax: async (data, callback) => {
            const ordem = data.order && data.order[0] ? data.order[0] : null;
            const params = {
                offset: data.start,
                limit: data.length,
                colunas: colunas.map((c) => c.coluna).join(","),
                ...getFiltros(),
            };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const r = await api_requisicao("GET", `/comissao_gerenciador?${new URLSearchParams(params)}`);
            if (!r.ok) {
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                if (aoCarregar) aoCarregar(null, r);
                return;
            }
            const lista = Array.isArray(r.dados.data) ? r.dados.data : [];
            lista.forEach((l) => { linhas.set(String(l.codigo), l); lembrar(l); });
            const total = Number(r.dados.total) || 0;
            callback({
                draw: data.draw,
                recordsTotal: total,
                recordsFiltered: total,
                data: lista.map((l) => [
                    l.codigo,
                    ...colunas.map((c) => (DESENHOS[c.coluna] ? DESENHOS[c.coluna](l) : formatarValor(c, l[c.dado]))),
                    colunaAcoes(l),
                ]),
            });
            if (aoCarregar) aoCarregar(r.dados);
        },
    });
    return { tabela, ordenacao };
}
