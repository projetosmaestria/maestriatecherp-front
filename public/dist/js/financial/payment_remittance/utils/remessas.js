import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, moeda, dataHora, seloRemessa, seloTipo, plural } from "./comum.js";
import { itensMenu, botoesRodape, cartaoItem, lembrar } from "./acoes.js";

/*
 * Listagem das remessas de pagamento (GET /pagamento_remessa, colunas escolhidas pelo usuário em
 * GET /grid_preferencia/pagamento_remessa) e a prévia lateral (GET /pagamento_remessa/:id) com os contadores do
 * retorno, a lista dos pagamentos e as ações da situação.
 */

function seloRetorno(r) {
    const partes = [
        [r.agendados, "agendado", "agendados", "primary"], [r.pagos, "pago", "pagos", "success"],
        [r.recusados, "recusado", "recusados", "danger"], [r.cancelados, "cancelado", "cancelados", "secondary"],
    ].filter(([n]) => Number(n) > 0);
    if (!partes.length) return `<span class="grid-subtitulo">${["E", "L"].includes(r.situacao) ? (r.canal_api ? "aguardando o banco" : "aguardando o retorno") : "—"}</span>`;
    return `<div class="pr-retorno">${partes.map(([n, um, varios, cor]) => `<span class="badge badge-${cor}">${plural(n, um, varios)}</span>`).join("")}</div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r, c) => {
        const texto = dataHora(r[c.dado]);
        if (c.coluna !== "gerada_em") return texto ? `<span class="grid-numero">${texto}</span>` : '<span class="grid-subtitulo">—</span>';
        return `<div class="grid-numero text-nowrap">${texto}</div><div class="grid-subtitulo">${escapar(r.gerada_por_nome || "")}</div>`;
    },
    arquivo: (r) => `<div class="grid-titulo">${escapar(r.nome_arquivo || `Remessa ${r.id}`)}</div><div class="grid-subtitulo">${r.canal_api ? "enviada pela API do banco" : `${r.nsa ? `nº ${escapar(r.nsa)} · ` : ""}convênio ${escapar(r.convenio || "")}`}</div>`,
    tipo_remessa: (r) => seloTipo(r.tipo),
    retorno: (r) => seloRetorno(r),
    situacao_remessa: (r) => seloRemessa(r.situacao, r.situacao_nome),
    moeda: (r, c) => `<span class="grid-numero">${moeda(r[c.dado])}</span>`,
};
const PRIORIDADE = { nome_arquivo: 1, situacao: 2, valor: 3 };
const DIREITA = new Set(["moeda", "numero"]);

function desenharCelula(c, r) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](r, c);
    return formatarValor(c, r[c.dado]);
}

function colunaAcoes(r) {
    return `
        <div class="btn-group">
            <button type="button" class="btn btn-sm btn-light border btn-ver-remessa" data-codigo="${escapar(r.id)}">Ver</button>
            ${botaoMaisAcoes(itensMenu(r))}
        </div>`;
}

function htmlTabela(colunas) {
    return `
        <table id="datatable-remessas" class="table grid-padrao">
            <thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead>
            <tbody></tbody>
        </table>`;
}

/**
 * Grid das remessas com as colunas escolhidas. getParams() devolve os filtros (com `avancado`).
 * Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarGradeRemessas({ getParams, aoCarregar, colunas }) {
    $("#datatable-list-remessas").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "gerada_em") + 1 || 1;

    const tabela = $("#datatable-remessas").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        deferLoading: 0,
        pageLength: 25,
        lengthMenu: [[10, 25, 50, 100], [10, 25, 50, 100]],
        order: [[inicial, "desc"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 4 },
            ...colunas.map((c, i) => ({
                targets: i + 1,
                orderable: !!c.ordem,
                responsivePriority: prioridadeColuna(PRIORIDADE, c, i),
                className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data_hora" ? "text-nowrap" : "",
            })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: async (dt, callback) => {
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: inicial, dir: "desc" };
            const p = {
                ...getParams(), offset: dt.start, limit: dt.length, colunas: colunas.map((c) => c.coluna).join(","),
                ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "gerada_em", ordem: ordem.dir }]),
            };
            const r = await api_requisicao("GET", `/pagamento_remessa?${new URLSearchParams(p)}`);
            if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) {
                callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                if (r.status === 422) toastr["warning"](r.mensagem || "Filtro avançado inválido.");
                else toastr["error"]("Não foi possível carregar as remessas. Tente novamente.");
                return;
            }
            const total = Number(r.dados.total) || 0;
            r.dados.data.forEach(lembrar);
            callback({
                draw: dt.draw, recordsTotal: total, recordsFiltered: total,
                data: r.dados.data.map((x) => [x.id, ...colunas.map((c) => desenharCelula(c, x)), colunaAcoes(x)]),
            });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay));
    return { tabela, ordenacao };
}

// ---------- Prévia ----------

export async function carregarRemessa(id) {
    const r = await api_requisicao("GET", `/pagamento_remessa/${encodeURIComponent(id)}`);
    if (!r.ok || !r.dados) throw { status: r.status, mensagem: r.mensagem || "Não foi possível abrir a remessa agora. Tente novamente." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const LIMITE_PREVIA = 30;

export function desenharRemessa(r) {
    lembrar(r);
    const itens = Array.isArray(r.itens) ? r.itens : [];
    const titulo = escapar(r.nome_arquivo || `Remessa ${r.id}`);
    const subtitulo = `${escapar(r.conta_nome || "")} · ${seloTipo(r.tipo)} ${seloRemessa(r.situacao, r.situacao_nome)}`;
    const quem = (data, nome) => (data ? `${dataHora(data)}${nome ? ` · ${escapar(nome)}` : ""}` : "");
    const conferir = itens.filter((i) => i.andamento === "CONFERIR").length;
    const assinatura = itens.filter((i) => i.andamento === "ASSINATURA").length;
    const naFila = itens.filter((i) => i.andamento === "AGUARDA_DIA").length;
    const passosApi = {
        G: "Confira os pagamentos e libere o lote: eles vão direto ao Sicoob.",
        L: "Lote liberado. O envio ao Sicoob é automático no dia de cada pagamento; use \"Enviar agora\" para não esperar.",
        E: "Enviada ao Sicoob. A situação é consultada sozinha a cada 10 minutos.",
        R: "Os pagos já foram baixados na conta do convênio; os recusados voltam para \"Títulos a enviar\".",
    };
    const proximo = (r.canal_api && passosApi[r.situacao]) || {
        G: "Confira os pagamentos e libere o lote para baixar o arquivo.",
        L: "Baixe o arquivo e envie pelo Internet Banking do Sicredi.",
        E: "Arquivo enviado: importe o retorno do banco quando ele estiver disponível.",
        R: "Retorno importado. Os pagos já foram baixados na conta do convênio; os recusados voltam para \"Títulos a enviar\".",
        D: `Remessa descartada: os títulos voltaram a "não enviado".${r.observacao && !/^descartada\.?$/i.test(r.observacao.trim()) ? ` Motivo: ${escapar(r.observacao)}` : ""}`,
    }[r.situacao] || "";
    const corpo = `
        ${proximo ? `<div class="alert alert-light border small mt-2 mb-0">${proximo}</div>` : ""}
        ${conferir ? `<div class="alert alert-light border border-danger small mt-2 mb-0"><strong class="text-danger">${plural(conferir, "pagamento sem resposta do banco", "pagamentos sem resposta do banco")}.</strong> Use "Consultar o banco"; se continuar, confira o extrato e clique em "Conferir".</div>` : ""}
        ${assinatura ? `<div class="alert alert-light border border-warning small mt-2 mb-0"><strong>${plural(assinatura, "pagamento espera", "pagamentos esperam")} a assinatura</strong> do responsável no aplicativo do Sicoob. Sem ela, o banco não paga.</div>` : ""}
        ${naFila && r.situacao !== "G" ? `<div class="alert alert-light border small mt-2 mb-0">${plural(naFila, "pagamento está", "pagamentos estão")} na fila: PIX e transferência entre contas do Sicoob saem só no dia do pagamento.</div>` : ""}
        <section class="pd-secao">
            <h3>Resumo</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Pagamentos</small><strong>${escapar(r.qtd)}</strong><small>${moeda(r.valor)}</small></div>
                <div class="pd-indicador"><small>Agendados</small><strong>${escapar(r.agendados)}</strong></div>
                <div class="pd-indicador"><small>Pagos</small><strong>${escapar(r.pagos)}</strong></div>
                <div class="pd-indicador${r.recusados ? " alerta" : ""}"><small>Recusados</small><strong>${escapar(r.recusados)}</strong></div>
                <div class="pd-indicador"><small>Cancelados</small><strong>${escapar(r.cancelados)}</strong></div>
            </div>
        </section>
        <section class="pd-secao">
            <h3>Remessa</h3>
            ${r.canal_api ? linha("Envio", "pela API do banco, sem arquivo") : linha("Arquivo", `${escapar(r.nome_arquivo || "")}${r.nsa ? ` · nº ${escapar(r.nsa)}` : ""}`)}
            ${linha(r.canal_api ? "Conta" : "Convênio", `${r.canal_api ? "" : `${escapar(r.convenio || "")} · `}${escapar(r.conta_nome || "")}`)}
            ${linha("Gerada", quem(r.gerada_em, r.gerada_por_nome))}
            ${linha("Liberada", quem(r.liberada_em, r.liberada_por_nome))}
            ${linha("Enviada", quem(r.enviada_em, r.enviada_por_nome))}
            ${r.situacao !== "D" ? linha("Observação", escapar(r.observacao || "")) : ""}
        </section>
        <section class="pd-secao">
            <h3>Pagamentos ${itens.length > LIMITE_PREVIA ? `<small class="text-muted">(${LIMITE_PREVIA} de ${itens.length})</small>` : ""}</h3>
            ${itens.slice(0, LIMITE_PREVIA).map(cartaoItem).join("") || '<p class="text-muted mb-0">Sem pagamentos.</p>'}
            ${itens.length > LIMITE_PREVIA ? `<button type="button" class="btn btn-sm btn-light border w-100" data-acao-remessa="pagamentos" data-codigo="${escapar(r.id)}">Ver todos os pagamentos</button>` : ""}
        </section>`;
    const rodape = `
        ${botoesRodape(r)}
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(r)}</div>
        </div>`;
    return { titulo, subtitulo, corpo, rodape };
}
