import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Grid do Controle de Sucata (GET /controle_sucata), com as colunas escolhidas pelo usuário
 * (GET /grid_preferencia/controle_sucata). A 1ª coluna é o código: caixa de seleção para quem aceita lançamentos,
 * senão escondida (abre a prévia). Cores do desktop: laranja para o não aceito, vermelho para débitos e saldo negativo.
 * O saldo é de QUANTIDADE de sucata.
 */

export const registros = new Map();
export const qtd = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const seloAceite = (r) => (r.aceite === "S" ? '<span class="selo-cc">Aceito</span>' : '<span class="selo-cc pendente">Não aceito</span>');
export function seloFinanceiro(r) {
    if (!r.titulos) return '<span class="grid-subtitulo">—</span>';
    return r.titulos_baixados
        ? `<span class="selo-fin baixado" title="Conta a pagar/receber com baixa">${r.titulos} título${r.titulos === 1 ? "" : "s"}, baixado</span>`
        : `<span class="selo-fin" title="Conta a pagar/receber vinculada">${r.titulos} título${r.titulos === 1 ? "" : "s"}</span>`;
}
const comSinal = (r, v) => (r.movimento === "DEBITO" ? `<span class="grid-numero valor-debito">−${qtd(v)}</span>` : `<span class="grid-numero">${qtd(v)}</span>`);
export const quantidadeComSinal = (r) => comSinal(r, r.quantidade);
export const valorComSinal = (r) => comSinal(r, r.valor);
export const saldoFormatado = (v) => `<span class="grid-numero${Number(v) < 0 ? " saldo-negativo" : ""}">${qtd(v)}</span>`;

function desenhos(modoData) {
    const DATA = { vencimento: "vencimento", lancamento: "data_lancamento", faturamento: "data_faturamento" };
    const vazio = '<span class="grid-subtitulo">—</span>';
    return {
        vencimento: (r) => dataBr(r[DATA[modoData()]] || r.vencimento),
        tipo_documento: (r) => `<div>${escapar(r.tipo_documento_nome)}</div><div class="grid-subtitulo">${escapar(r.movimento_nome)}</div>`,
        cliente: (r) => (r.cliente ? `<div>${escapar(r.cliente_nome || "")}</div><div class="grid-subtitulo">${escapar(r.cliente)}</div>` : vazio),
        descricao: (r) => (r.descricao ? `<div class="small">${escapar(r.descricao)}</div>` : vazio),
        faturamento: (r) => (r.faturamento ? `<span class="grid-numero">${escapar(r.faturamento)}</span>${r.pedido ? `<div class="grid-subtitulo">pedido ${escapar(r.pedido)}</div>` : ""}` : vazio),
        quantidade: quantidadeComSinal,
        valor: valorComSinal,
        saldo: (r) => saldoFormatado(r.saldo),
        aceite: seloAceite,
        titulos: seloFinanceiro,
        vendedor: (r) => (r.vendedor ? `${escapar(r.vendedor_nome || "")} <span class="grid-subtitulo">${escapar(r.vendedor)}</span>` : vazio),
        data_hora: (r) => (r.data_hora ? dataBr(r.data_hora) : vazio),
        usuario: (r) => (r.usuario ? `${escapar(r.usuario_nome || "")} <span class="grid-subtitulo">${escapar(r.usuario)}</span>` : vazio),
    };
}
const PRIORIDADE = { vencimento: 1, quantidade: 2, saldo: 3, cliente: 4, tipo_documento: 5, valor: 6 };
const DIREITA = new Set(["numero", "moeda", "quantidade"]);

/**
 * Cria a grid. getFiltros() devolve os filtros; modoData() a data do período; selecionavel liga a caixa de seleção.
 * consultar(endpoint, params) → { ok, status, dados, mensagem }.
 */
export function criarListagem({ getFiltros, modoData, selecionavel, aoCarregar, aoFalhar, colunas, consultar }) {
    const desenho = desenhos(modoData);
    $("#grid-lista").html(`
        <table id="datatable-sucata" class="table grid-padrao">
            <thead><tr><th>${selecionavel ? "" : "Código"}</th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    let ultimoPedido = 0;
    const tabela = $("#datatable-sucata").DataTable({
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
            if (r && r.aceite !== "S") linha.classList.add("nao-aceito");
        },
        ajax: (data, callback) => {
            const ordem = data.order && data.order[0];
            const params = { ...getFiltros(), offset: data.start, limit: data.length };
            if (ordem && ordenacao[ordem.column]) params.ordem = JSON.stringify([{ campo: ordenacao[ordem.column], ordem: ordem.dir }]);
            const pedido = ++ultimoPedido;
            consultar("/controle_sucata/", params).then((r) => {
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
