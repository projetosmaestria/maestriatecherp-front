import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Grid da Conta Corrente do Vendedor (GET /conta_corrente_vendedor), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/conta_corrente_vendedor). A 1ª coluna é o código do lançamento: caixa de seleção quando o
 * usuário pode aceitar ou verificar, senão escondida (abre a prévia). As cores seguem o desktop: laranja para o não
 * aceito, rosa para o lançamento direto com verificação financeira, vermelho para débitos e saldos negativos.
 */

export const registros = new Map();
const numero = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Selo da situação do lançamento (aceite e verificação financeira). */
export function seloSituacao(r) {
    if (r.verificacao_financeira === "S") return '<span class="selo-cc verificado">Verificado</span>';
    if (r.aceite === "S") return '<span class="selo-cc">Aceito</span>';
    return '<span class="selo-cc pendente">Não aceito</span>';
}

export const valorComSinal = (r) => (r.movimento === "DEBITO"
    ? `<span class="grid-numero valor-debito">−${numero(r.valor)}</span>`
    : `<span class="grid-numero">${numero(r.valor)}</span>`);
export const saldoFormatado = (v) => `<span class="grid-numero${Number(v) < 0 ? " saldo-negativo" : ""}">${numero(v)}</span>`;

function desenhos(modoData) {
    return {
        data_faturamento: (r) => dataBr(modoData() === "lancamento" ? r.data_lancamento : r.data_faturamento || r.data_lancamento),
        tipo_documento: (r) => `<div>${escapar(r.tipo_documento_nome)}</div><div class="grid-subtitulo">${escapar(r.movimento_nome)}</div>`,
        descricao: (r) => (r.descricao ? `<div class="small">${escapar(r.descricao)}</div>` : '<span class="grid-subtitulo">—</span>'),
        faturamento: (r) => (r.faturamento ? `<span class="grid-numero">${escapar(r.faturamento)}</span>${r.pedido ? `<div class="grid-subtitulo">pedido ${escapar(r.pedido)}</div>` : ""}` : '<span class="grid-subtitulo">—</span>'),
        vendedor: (r) => `<div>${escapar(r.vendedor_nome || "")}</div><div class="grid-subtitulo">${escapar(r.vendedor)}</div>`,
        valor: valorComSinal,
        saldo: (r) => saldoFormatado(r.saldo),
        aceite: seloSituacao,
        verificacao_financeira: (r) => (r.verificacao_financeira === "S" ? '<span class="badge badge-light border">Sim</span>' : "Não"),
        data_hora: (r) => (r.data_hora ? dataBr(r.data_hora) : '<span class="grid-subtitulo">—</span>'),
        usuario: (r) => (r.usuario ? `${escapar(r.usuario_nome || "")} <span class="grid-subtitulo">${escapar(r.usuario)}</span>` : '<span class="grid-subtitulo">—</span>'),
    };
}
const PRIORIDADE = { data_faturamento: 1, valor: 2, saldo: 3, tipo_documento: 4, aceite: 5, descricao: 6 };
const DIREITA = new Set(["numero", "moeda"]);

/**
 * Cria a grid. getFiltros() devolve os filtros; modoData() a data do período ("faturamento" | "lancamento");
 * selecionavel liga a caixa de seleção. aoCarregar(resposta) e aoFalhar(resultado) atualizam o resto da tela.
 * consultar(endpoint, params) → { ok, status, dados, mensagem }.
 */
export function criarListagem({ getFiltros, modoData, selecionavel, aoCarregar, aoFalhar, colunas, consultar }) {
    const desenho = desenhos(modoData);
    $("#grid-lista").html(`
        <table id="datatable-conta-corrente" class="table grid-padrao">
            <thead><tr><th>${selecionavel ? "" : "Código"}</th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-conta-corrente").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50,
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], order: [], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            selecionavel
                ? { targets: 0, orderable: false, checkboxes: { selectRow: true, selectAllPages: false }, responsivePriority: 1 }
                : { targets: 0, visible: false, orderable: false },
            ...colunas.map((c, i) => ({
                targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : "",
            })),
        ],
        ...(selecionavel ? { select: { style: "multi", selector: "td:first-child" } } : {}),
        createdRow: (linha, dados) => {
            const r = registros.get(String(dados[0]));
            if (!r) return;
            if (r.aceite !== "S") linha.classList.add("nao-aceito");
            else if (r.verificacao_financeira === "S" && r.tipo_documento === "LANCAMENTO_DIRETO") linha.classList.add("verificado");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultar("/conta_corrente_vendedor/", params).then((r) => {
                if (pedido !== ultimoPedido) return;
                if (!r.ok) {
                    callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                    aoFalhar(r);
                    return;
                }
                const itens = Array.isArray(r.dados.data) ? r.dados.data : [];
                itens.forEach((x) => registros.set(String(x.id), x));
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: itens.map((x) => [x.id, ...colunas.map((c) => (desenho[c.coluna] ? desenho[c.coluna](x) : formatarValor(c, x[c.dado])))]),
                });
                aoCarregar(r.dados);
            });
        },
    });
    return { tabela, ordenacao };
}
