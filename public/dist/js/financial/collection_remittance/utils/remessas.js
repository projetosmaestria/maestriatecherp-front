import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { botaoMaisAcoes } from "../../../helpers/acoes_registro.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { escapar, moeda, dataHora, seloRemessa, seloTeste, plural } from "./comum.js";
import { itensMenu, botoesRodape, cartaoItem, lembrar } from "./acoes.js";

/*
 * Listagem das remessas de cobrança (GET /cobranca_remessas, colunas escolhidas pelo usuário em
 * GET /grid_preferencia/cobranca_remessa) e a prévia lateral (GET /cobranca_remessas/:id) com os movimentos, o retorno
 * do banco, os títulos e as ações da situação.
 */

function seloMovimentos(r) {
    const partes = [[r.entradas, "entrada", "entradas", "primary"], [r.alteracoes, "alteração", "alterações", "info"], [r.baixas, "baixa", "baixas", "secondary"]]
        .filter(([n]) => Number(n) > 0);
    if (!partes.length) return '<span class="grid-subtitulo">—</span>';
    return `<div class="cr-selos">${partes.map(([n, um, varios, cor]) => `<span class="badge badge-${cor}">${plural(n, um, varios)}</span>`).join("")}</div>`;
}

function seloRetorno(r) {
    if (r.situacao === "DESCARTADA") return '<span class="grid-subtitulo">—</span>';
    const partes = [[r.aguardando, "aguardando", "aguardando", "warning"], [r.confirmados, "confirmado", "confirmados", "success"], [r.rejeitados, "rejeitado", "rejeitados", "danger"]]
        .filter(([n]) => Number(n) > 0);
    if (!partes.length) return `<span class="grid-subtitulo">${Number(r.entradas) ? "aguardando o retorno" : "sem entradas"}</span>`;
    return `<div class="cr-selos">${partes.map(([n, um, varios, cor]) => `<span class="badge badge-${cor}">${plural(n, um, varios)}</span>`).join("")}</div>`;
}

// Desenho das colunas próprias da tela (pelo tipo do catálogo); as demais usam formatarValor()
const DESENHOS = {
    data_hora: (r, c) => {
        const texto = dataHora(r[c.dado]);
        if (c.coluna !== "gerada_em") return texto ? `<span class="grid-numero">${texto}</span>` : '<span class="grid-subtitulo">—</span>';
        return `<div class="grid-numero text-nowrap">${texto}</div><div class="grid-subtitulo">${escapar(r.gerada_por_nome || "")}</div>`;
    },
    arquivo: (r) => `<div class="grid-titulo">${escapar(r.nome_arquivo || `Remessa ${r.id}`)}${seloTeste(r)}</div><div class="grid-subtitulo">nº ${escapar(r.nsa)}</div>`,
    tipo_banco: (r) => `<div>${escapar(r.tipo_nome || "")}</div><div class="grid-subtitulo">${escapar(r.banco_nome || r.banco || "")}</div>`,
    movimentos: (r) => seloMovimentos(r),
    retorno: (r) => seloRetorno(r),
    situacao_remessa: (r) => seloRemessa(r.situacao),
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
 * aoCarregar(total, resposta). Devolve { tabela, ordenacao } — ordenacao: índice da coluna -> campo de ordenação da API.
 */
export function criarGradeRemessas({ getParams, aoCarregar, colunas }) {
    $("#datatable-list-remessas").html(htmlTabela(colunas));
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "gerada_em") + 1 || 1;
    let ultima = null;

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
            const r = await api_requisicao("GET", `/cobranca_remessas?${new URLSearchParams(p)}`);
            if (!r.ok || !r.dados || !Array.isArray(r.dados.data)) {
                callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                if (r.status === 422) toastr["warning"](r.mensagem || "Filtro avançado inválido.");
                else if (r.status === 403) $("#datatable-list-remessas .dataTables_empty").html(r.mensagem);
                else toastr["error"]("Não foi possível carregar as remessas. Tente novamente.");
                ultima = r.dados;
                return;
            }
            ultima = r.dados;
            const total = Number(r.dados.total) || 0;
            r.dados.data.forEach(lembrar);
            callback({
                draw: dt.draw, recordsTotal: total, recordsFiltered: total,
                data: r.dados.data.map((x) => [x.id, ...colunas.map((c) => desenharCelula(c, x)), colunaAcoes(x)]),
            });
        },
    });
    if (aoCarregar) tabela.on("draw", () => aoCarregar(tabela.page.info().recordsDisplay, ultima));
    return { tabela, ordenacao };
}

// ---------- Prévia ----------

export async function carregarRemessa(id) {
    const r = await api_requisicao("GET", `/cobranca_remessas/${encodeURIComponent(id)}`);
    if (!r.ok || !r.dados) throw { status: r.status, mensagem: r.mensagem || "Não foi possível abrir a remessa agora. Tente novamente." };
    return r.dados;
}

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const LIMITE_PREVIA = 30;

export function desenharRemessa(r) {
    lembrar(r);
    const itens = Array.isArray(r.itens) ? r.itens : [];
    const titulo = `${escapar(r.nome_arquivo || `Remessa ${r.id}`)}`;
    const subtitulo = `${escapar(r.tipo_nome || "")} · ${escapar(r.banco_nome || "")} ${seloRemessa(r.situacao)}${seloTeste(r)}`;
    const quem = (data, nome) => (data ? `${dataHora(data)}${nome ? ` · ${escapar(nome)}` : ""}` : "");
    const proximo = {
        GERADA: "Baixe o arquivo e envie pelo Internet Banking (ou pelo aplicativo de transferência de arquivos) do banco. Depois, importe o retorno que o banco devolver.",
        BAIXADA: Number(r.aguardando)
            ? `Arquivo baixado: envie-o ao banco, se ainda não enviou. ${plural(r.aguardando, "boleto aguarda", "boletos aguardam")} a confirmação no retorno do banco.`
            : "Arquivo baixado. O banco já respondeu às entradas desta remessa (veja os títulos).",
        DESCARTADA: `Remessa descartada: os comandos voltaram para a fila e vão na próxima remessa.${r.observacao ? ` Motivo: ${escapar(r.observacao)}` : ""}`,
    }[r.situacao] || "";
    const corpo = `
        ${proximo ? `<div class="alert alert-light border small mt-2 mb-0">${proximo}</div>` : ""}
        <section class="pd-secao">
            <h3>Resumo</h3>
            <div class="pd-indicadores">
                <div class="pd-indicador"><small>Títulos</small><strong>${escapar(r.titulos)}</strong><small>${moeda(r.valor)}</small></div>
                <div class="pd-indicador"><small>Entradas</small><strong>${escapar(r.entradas)}</strong></div>
                <div class="pd-indicador"><small>Alterações</small><strong>${escapar(r.alteracoes)}</strong></div>
                <div class="pd-indicador"><small>Baixas</small><strong>${escapar(r.baixas)}</strong></div>
            </div>
            ${r.situacao !== "DESCARTADA" && Number(r.entradas) ? `<div class="pd-indicadores mt-2">
                <div class="pd-indicador"><small>Aguardando</small><strong>${escapar(r.aguardando)}</strong></div>
                <div class="pd-indicador"><small>Confirmados</small><strong>${escapar(r.confirmados)}</strong></div>
                <div class="pd-indicador${Number(r.rejeitados) ? " alerta" : ""}"><small>Rejeitados</small><strong>${escapar(r.rejeitados)}</strong></div>
            </div>` : ""}
        </section>
        <section class="pd-secao">
            <h3>Remessa</h3>
            ${linha("Arquivo", `${escapar(r.nome_arquivo || "")} · nº ${escapar(r.nsa)}`)}
            ${linha("Tipo de recebimento", escapar(r.tipo_nome || ""))}
            ${linha("Conta", escapar(r.conta_nome || ""))}
            ${linha("Gerada", quem(r.gerada_em, r.gerada_por_nome))}
            ${linha("Arquivo baixado", quem(r.baixada_em, r.baixada_por_nome))}
            ${linha("Descartada", quem(r.descartada_em, r.descartada_por_nome))}
            ${linha("Linhas do arquivo", r.registros ? escapar(r.registros) : "")}
        </section>
        <section class="pd-secao">
            <h3>Títulos ${itens.length > LIMITE_PREVIA ? `<small class="text-muted">(${LIMITE_PREVIA} de ${itens.length})</small>` : ""}</h3>
            ${itens.slice(0, LIMITE_PREVIA).map(cartaoItem).join("") || '<p class="text-muted mb-0">Sem títulos.</p>'}
            ${itens.length > LIMITE_PREVIA ? `<button type="button" class="btn btn-sm btn-light border w-100" data-acao-remessa="titulos" data-codigo="${escapar(r.id)}">Ver todos os títulos</button>` : ""}
        </section>`;
    const rodape = `
        ${botoesRodape(r)}
        <div class="btn-group dropup w-100">
            <button type="button" class="btn btn-light border dropdown-toggle w-100" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
            <div class="dropdown-menu w-100 menu-acoes-registro">${itensMenu(r)}</div>
        </div>`;
    return { titulo, subtitulo, corpo, rodape };
}
