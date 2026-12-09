import { api_get } from "../../../helpers/api/get.js";
import { IDIOMA_DATATABLE } from "../../../helpers/datatable_idioma.js";
import { formatarValor, prioridadeColuna } from "../../../helpers/colunas_grid.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { botaoMaisAcoes, moeda, dataBr, escapar } from "../../../helpers/acoes_registro.js";

/*
 * Aba "Extrato do banco": grade (colunas escolhidas pelo usuário, GET /grid_preferencia/conciliacao_extrato) e, no celular,
 * cartões com o botão Confirmar grande. Cada linha mostra a sugestão gravada pela API (lançamento, título ou regra) ou o
 * vínculo das conciliadas. As ações ficam em utils/acoes.js (cliques com data-conc / data-conc-acao).
 */

export const ACOES = { L: "Lançamento já existente", J: "Já conciliado no Maestria ERP", T: "Baixa de título", N: "Título novo", D: "Lançamento direto (regra)", P: "Conta a pagar da regra", X: "Transferência" };
const NIVEL = { S: "Sugerida", V: "Revisar" };

/** Menu "Mais ações": [acao, ícone, texto, permissão (data-aviso-*)]; sem a permissão o item mostra o aviso. */
export function menu(grupos, codigo) {
    return grupos.filter(([, itens]) => itens.length).map(([titulo, itens], g) => `${g ? '<div class="dropdown-divider"></div>' : ""}<h6 class="dropdown-header">${titulo}</h6>${itens.map(([acao, icone, texto, perm]) => {
        const aviso = perm ? avisoPermissao(perm) : "";
        const atr = aviso ? `data-sem-permissao="${escapar(aviso)}"` : `data-conc="${acao}" data-codigo="${escapar(codigo)}"`;
        return `<a class="dropdown-item" href="#" ${atr}><i class="fas ${icone} fa-fw mr-2 text-muted"></i>${texto}</a>`;
    }).join("")}`).join("");
}

export function itensLinha(l) {
    if (l.situacao === "conciliada") {
        return [
            ["Conciliada", [["vinculo", "fa-link", "Ver vínculo"], ["desfazer", "fa-undo", "Desfazer a conciliação", "desconciliar"]]],
            ["Registro", [["historico", "fa-history", "Histórico da linha"]]],
        ];
    }
    if (l.situacao === "ignorada") {
        return [["Ignorada", [["reconsiderar", "fa-eye", "Voltar a considerar", "conciliar"]]], ["Registro", [["historico", "fa-history", "Histórico da linha"]]]];
    }
    const pr = l.tipo === "C" ? "a receber" : "a pagar";
    return [
        ["Par da linha", [
            ["buscar", "fa-search", `Buscar título ${pr} ou lançamento da conta`, "conciliar"],
            ["buscar_lancamento", "fa-list", "Escolher lançamento da conta", "conciliar"],
            ["dividir", "fa-columns", "Dividir em vários títulos", "conciliar"],
            ["novo", "fa-plus", `Novo título ${pr} e conciliar`, "conciliar"],
            ["transferencia", "fa-exchange-alt", "Transferência entre contas", "transferencia"],
            ...(l.sugestao ? [["rejeitar", "fa-times", "Rejeitar a sugestão", "conciliar"]] : []),
            ...(l.sugestao && l.sugestao.manual ? [["automatico", "fa-magic", "Voltar à sugestão automática", "conciliar"]] : []),
        ]],
        ["Regras", [["criar_regra", "fa-magic", "Criar regra a partir desta linha", "regras"]]],
        ["Linha", [["ignorar", "fa-eye-slash", "Ignorar (com motivo)", "conciliar"], ["historico", "fa-history", "Histórico da linha"]]],
    ];
}

/** Texto curto da sugestão / vínculo (célula da grade e cartão). */
export function sugestaoHtml(l) {
    if (l.situacao === "conciliada") {
        const v = l.vinculo || {};
        const tit = (v.titulos || []).map((t) => `${t.tipo === "R" ? "receber" : "pagar"} ${escapar(t.documento || t.codigo)}`).join(", ");
        return `<div class="conc-sug C"><i class="fas fa-link conc-ic"></i><div><div>${escapar(ACOES[l.acao] || "Conciliada")}${tit ? `: ${tit}` : ""}</div><div class="grid-subtitulo">${l.conciliada_em ? `em ${dataBr(l.conciliada_em)}` : "conciliada"}</div></div></div>`;
    }
    if (l.situacao === "ignorada") return `<div class="conc-sug I"><i class="fas fa-eye-slash conc-ic"></i><div><div>Ignorada</div><div class="grid-subtitulo">${escapar(l.ignorada_motivo || "")}</div></div></div>`;
    const s = l.sugestao;
    if (!s && l.aviso) return `<div class="conc-sug N"><i class="fas fa-exclamation-triangle conc-ic text-warning"></i><div><div>Sem par</div><div class="grid-subtitulo">${escapar(l.aviso)}. Confira e ignore a linha, ou busque o lançamento.</div></div></div>`;
    if (!s) return '<div class="conc-sug N"><span class="conc-ic">—</span><div><div>Sem par</div><div class="grid-subtitulo">Busque o título, crie um novo ou use uma regra</div></div></div>';
    let titulo = "";
    if (s.tipo === "T") titulo = `Título ${escapar(s.documento || s.codigo)}${s.pessoa ? ` · ${escapar(s.pessoa)}` : ""}`;
    else if (s.tipo === "L") titulo = `Lançamento ${escapar(s.id)}${s.historico ? ` · ${escapar(String(s.historico).slice(0, 60))}` : ""}`;
    else titulo = `Regra "${escapar(s.descricao || s.codigo)}"${s.plano_nome ? ` · ${escapar(s.plano_nome)}` : ""}${s.gera_pagar === "S" ? " · gera conta a pagar" : ""}`;
    const dif = Number(s.diferenca) || 0;
    const difTxt = dif ? ` <span class="${dif > 0 ? "text-success" : "text-danger"}">(${dif > 0 ? "+" : "−"}${moeda(Math.abs(dif))}: ${dif > 0 ? "juros, multa ou outros" : "desconto ou parcial"})</span>` : "";
    const icone = s.tipo === "R" ? "fa-cog" : s.nivel === "S" ? "fa-check" : "fa-not-equal";
    return `<div class="conc-sug ${s.nivel || "V"}"><i class="fas ${icone} conc-ic" title="${NIVEL[s.nivel] || ""}"></i><div><div>${titulo}${difTxt}</div><div class="grid-subtitulo">${escapar(s.motivo || "")}${s.manual ? " · escolhida" : ""}</div></div></div>`;
}

/** Botão principal da linha + menu. */
export function acoesLinha(l, { grande = false } = {}) {
    return `<div class="btn-group">${botaoPrincipal(l, { grande })}${botaoMaisAcoes(menu(itensLinha(l), l.codigo))}</div>`;
}

/** Botão principal da linha (Confirmar, Revisar, Lançar, Buscar/Novo, Considerar ou Ver), também no rodapé da prévia. */
export function botaoPrincipal(l, { grande = false } = {}) {
    const tam = grande ? "" : "btn-sm";
    let principal = "";
    const sem = avisoPermissao("conciliar");
    const atr = (acao) => (sem ? `data-sem-permissao="${escapar(sem)}"` : `data-conc-acao="${acao}" data-codigo="${l.codigo}"`);
    if (l.situacao === "conciliada") principal = `<button type="button" class="btn ${tam} btn-light border" data-conc="vinculo" data-codigo="${l.codigo}">Ver</button>`;
    else if (l.situacao === "ignorada") principal = `<button type="button" class="btn ${tam} btn-light border" ${atr("reconsiderar")}>Considerar</button>`;
    else if (!l.sugestao) principal = `<button type="button" class="btn ${tam} btn-outline-primary" ${atr("buscar")}>Buscar</button><button type="button" class="btn ${tam} btn-outline-primary" ${atr("novo")}>Novo</button>`;
    else if (l.sugestao.tipo === "R") principal = `<button type="button" class="btn ${tam} btn-success btn-confirmar" ${atr("confirmar")}>Lançar</button>`;
    else if (l.sugestao.nivel === "S" && !Number(l.sugestao.diferenca)) principal = `<button type="button" class="btn ${tam} btn-success btn-confirmar" ${atr("confirmar")}>Confirmar</button>`;
    else principal = `<button type="button" class="btn ${tam} btn-warning btn-confirmar" ${atr("confirmar")}>Revisar</button>`;
    return principal;
}

const valorHtml = (l) => `<span class="grid-numero font-weight-bold conc-valor ${l.tipo}">${l.tipo === "D" ? "−" : "+"}${moeda(l.valor)}</span>`;

const DESENHOS = {
    extrato_descricao: (l) => `<div class="grid-titulo">${escapar(l.descricao)}</div><div class="grid-subtitulo">${[l.documento ? `doc. ${escapar(l.documento)}` : "", l.cnpj_cpf ? escapar(l.cnpj_cpf) : "", l.origem === "F" ? "Open Finance" : ""].filter(Boolean).join(" · ")}${l.situacao_banco === "P" && l.conciliado !== "S" ? ' <span class="badge badge-light border" title="Transação marcada como pendente no banco pelo Open Finance; o de-para e a conciliação continuam liberados">Pendente no banco</span>' : ""}</div>`,
    extrato_valor: valorHtml,
    sugestao: sugestaoHtml,
    origem_extrato: (l) => (l.origem === "F" ? "Open Finance" : "Arquivo OFX"),
    acao_conciliacao: (l) => escapar(ACOES[l.acao] || ""),
};
const PRIORIDADE = { descricao: 1, valor: 2, sugestao: 3, data: 4 };
const DIREITA = new Set(["extrato_valor", "moeda", "numero"]);

function celula(c, l) {
    if (DESENHOS[c.tipo]) return DESENHOS[c.tipo](l);
    if (c.coluna === "conciliada_em") return l.conciliada_em ? dataBr(l.conciliada_em) : '<span class="grid-subtitulo">—</span>';
    return formatarValor(c, l[c.dado]);
}

export function criarGradeExtrato({ container, colunas, getFiltros, aoCarregar }) {
    $(container).html(`<table id="tabela_extrato" class="table grid-padrao"><thead><tr><th></th>${colunas.map((c) => `<th${DIREITA.has(c.tipo) ? ' class="text-right"' : ""}>${escapar(c.rotulo)}</th>`).join("")}<th></th></tr></thead><tbody></tbody></table>`);
    const ordenacao = {};
    colunas.forEach((c, i) => { if (c.ordem) ordenacao[i + 1] = c.ordem; });
    const inicial = colunas.findIndex((c) => c.coluna === "data") + 1 || 1;
    const tabela = $("#tabela_extrato").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, deferLoading: 0,
        pageLength: 50, lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]], order: [[inicial, "asc"]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 5 },
            ...colunas.map((c, i) => ({ targets: i + 1, orderable: !!c.ordem, responsivePriority: prioridadeColuna(PRIORIDADE, c, i), className: DIREITA.has(c.tipo) ? "text-right text-nowrap" : c.tipo === "data" ? "text-nowrap" : ["sugestao", "texto", "acao_conciliacao"].includes(c.tipo) ? "grid-quebra" : "" })),
            { targets: colunas.length + 1, orderable: false, responsivePriority: 2, className: "text-right text-nowrap" },
        ],
        select: { style: "multi", selector: "td:first-child" },
        ajax: (dt, callback) => {
            const f = getFiltros();
            const ordem = dt.order && dt.order[0] ? dt.order[0] : { column: inicial, dir: "asc" };
            const p = { offset: dt.start, limit: dt.length, ordem: JSON.stringify([{ campo: ordenacao[ordem.column] || "data", ordem: ordem.dir }]) };
            Object.entries(f).forEach(([k, v]) => { if (v !== "" && v !== undefined && v !== null) p[k] = v; });
            if (!p.conta) return callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
            api_get("/conciliacao_bancaria/extrato", p).then((r) => {
                const lista = (r && r.data) || [];
                aoCarregar(r || {});
                callback({ draw: dt.draw, recordsTotal: r.total || 0, recordsFiltered: r.total || 0, data: lista.map((l) => [l.codigo, ...colunas.map((c) => celula(c, l)), acoesLinha(l)]) });
            }).catch((e) => {
                callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                toastr.error(e && /403/.test(e.message) ? "Você não tem permissão para esta conta ou para a conciliação bancária." : "Não foi possível carregar o extrato. Tente novamente.");
            });
        },
    });
    return { tabela, ordenacao };
}

/** Cartões do celular (mesma página da grade), com marcar, valor, sugestão e o botão principal grande; tocar no cartão abre a prévia. */
export function desenharCards(container, linhas, tabela) {
    const $c = $(container);
    if (!linhas.length) { $c.html('<p class="text-muted text-center my-4">Nenhuma linha com esses filtros.</p>'); return; }
    const info = tabela ? tabela.page.info() : null;
    $c.html(linhas.map((l) => `
        <div class="conc-card ${l.situacao}">
            <div class="cc-topo">
                <div class="d-flex align-items-start" style="gap:.5rem">
                    <input type="checkbox" class="cc-marcar mt-1" data-codigo="${l.codigo}" aria-label="Marcar a linha">
                    <span><span class="grid-subtitulo">${dataBr(l.data)}</span><br><span class="grid-titulo">${escapar(l.descricao)}</span></span>
                </div>
                <span class="cc-valor conc-valor ${l.tipo}">${l.tipo === "D" ? "−" : "+"}${moeda(l.valor)}</span>
            </div>
            <div class="mt-2">${sugestaoHtml(l)}</div>
            <div class="cc-acoes">${acoesLinha(l, { grande: true })}</div>
        </div>`).join("") + (info && info.pages > 1 ? `
        <div class="d-flex justify-content-between align-items-center mt-2">
            <button type="button" class="btn btn-light border cc-pagina" data-pagina="previous" ${info.page === 0 ? "disabled" : ""}>Anterior</button>
            <span class="small text-muted">Página ${info.page + 1} de ${info.pages}</span>
            <button type="button" class="btn btn-light border cc-pagina" data-pagina="next" ${info.page + 1 >= info.pages ? "disabled" : ""}>Próxima</button>
        </div>` : ""));
    $c.find(".cc-acoes .btn-group").addClass("w-100");
}
