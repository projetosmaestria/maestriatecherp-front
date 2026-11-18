import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Financeiro > Movimentação > Conciliação de cartões (Conciliadora).
 * A API consulta a Conciliadora e localiza cada pagamento nos lançamentos de cartão (GET /conciliacao_cartao/previa);
 * a grid filtra por grupo e busca na própria tela, sem nova consulta. Fase 3: no detalhe do pagamento, o vínculo
 * manual a um lançamento (candidato ou buscado) e a remoção do vínculo (POST/DELETE /conciliacao_cartao/vinculo).
 * Fase 4: "Conciliar selecionados" (só os prontos sem pendência; POST /conciliacao_cartao/conciliar) e
 * "Conciliações feitas" (lotes, itens e estorno: /conciliacao_cartao/conciliacoes).
 */

const CHAVE_FILTROS = "conciliacao_cartoes_filtros";
const GRUPOS = {
    prontos: { rotulo: "Pronto para conciliar", cor: "#16a34a" },
    atencao: { rotulo: "Atenção", cor: "#d97706" },
    nao_localizados: { rotulo: "Não localizado", cor: "#dc2626" },
    baixados: { rotulo: "Já baixado", cor: "#6b7280" },
};
const PENDENCIAS = {
    sem_plano_titulo: "o título do cartão está sem plano financeiro",
    conta_sem_taxa: "a conta movimento está sem o fornecedor, o plano financeiro ou o tipo de pagamento da taxa",
    conta_sem_antecipacao: "a conta movimento está sem o plano financeiro da antecipação",
    base_sem_campos: "a base ainda não tem os campos da Conciliadora (atualize o SAX desktop)",
};
const REGRAS = {
    pix: "PIX: data, autorização e valor",
    pix_venda: "PIX: data da venda e valor",
    pix_venda_valor: "PIX: data da venda e valor",
    pix_pagamento: "PIX: data do pagamento e valor",
    pix_pagamento_valor: "PIX: data do pagamento e valor",
    nsu_autorizacao: "NSU, autorização e parcela",
    nsu_autorizacao_valor: "NSU, autorização, parcela e valor",
    nsu_ou_autorizacao: "NSU (ou autorização, sem NSU no lançamento) e parcela",
    nsu_ou_autorizacao_valor: "NSU (ou autorização), parcela e valor",
    pix_valor: "PIX: data, autorização e valor",
    manual: "vínculo manual",
};

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const reais = (v) => `R$ ${moeda(v)}`;
const data = (v) => (v ? v.slice(0, 10).split("-").reverse().join("/") : "");
const hojeISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const inicioDoMesISO = () => hojeISO().slice(0, 8) + "01";
const base = () => window.base_url || "";

let previa = null;
let grupoAtual = "prontos";
let tabela = null;

function lerFiltros() {
    return {
        empresa: $("#filtro_empresa").val() || "",
        data_inicial: $("#filtro_data_inicial").val(),
        data_final: $("#filtro_data_final").val(),
        texto: $("#filtro_texto").val().trim(),
        grupo: grupoAtual,
    };
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    try {
        return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) {
        return null;
    }
}

const parcela = (i) => (i.total_parcelas ? `${i.parcela}/${i.total_parcelas}` : String(i.parcela || ""));
const documento = (l) => (l.documento ? l.documento : `Lançamento ${l.id}`);

function textoBusca(i) {
    const l = i.lancamento || (i.candidatos && i.candidatos[0]) || {};
    return [i.nsu, i.autorizacao, i.produto, i.modalidade, i.adquirente, i.id, l.documento, l.conta, l.cartao, l.id].join(" ").toLowerCase();
}

function seloSituacao(i) {
    const g = GRUPOS[i.grupo] || GRUPOS.nao_localizados;
    let detalhe = "";
    if (i.vinculo_manual && i.lancamento) {
        detalhe = `<div class="grid-subtitulo"><i class="fas fa-link mr-1"></i>Vínculo manual${i.diferenca_aceita ? ` · diferença aceita de ${reais(Math.abs(i.diferenca))}` : ""}</div>`;
        if (i.pendencias) detalhe += '<div class="grid-subtitulo text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>Com pendência para a baixa</div>';
    } else if (i.grupo === "prontos" && i.pendencias) detalhe = '<div class="grid-subtitulo text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>Com pendência para a baixa</div>';
    else if (i.motivo === "varios_lancamentos") detalhe = `<div class="grid-subtitulo">${i.ocorrencias} lançamentos possíveis</div>`;
    else if (i.motivo === "diferenca_valor") detalhe = `<div class="grid-subtitulo">Diferença de ${reais(Math.abs(i.diferenca))}</div>`;
    else if (i.motivo === "sem_lancamento") detalhe = `<div class="grid-subtitulo">${i.pix ? "Sem lançamento com este valor e data" : "Sem lançamento com este NSU"}</div>`;
    else if (i.grupo === "baixados" && i.conciliacao_id) detalhe = `<div class="grid-subtitulo">Lote ${i.conciliacao_id}</div>`;
    return `<span class="conc-selo" style="background:${g.cor}">${g.rotulo}</span>${detalhe}`;
}

function colunaLancamento(i) {
    const l = i.lancamento || (i.candidatos && i.candidatos.length === 1 ? i.candidatos[0] : null);
    if (!l) return '<span class="text-muted">—</span>';
    const candidato = i.lancamento ? "" : '<span class="text-muted">candidato: </span>';
    const valor = Math.round(l.valor_bruto * 100) !== Math.round(i.valor_bruto * 100) ? ` · <span class="conc-difere">${reais(l.valor_bruto)}</span>` : "";
    return `<div class="grid-titulo">${candidato}${escapar(documento(l))}</div><div class="grid-subtitulo">${escapar(l.conta)} · ${escapar(l.cartao)}${valor}</div>`;
}

function htmlTabela() {
    return `
        <table id="tabela-conciliacao" class="table grid-padrao">
            <thead>
                <tr>
                    <th></th>
                    <th>Pagamento</th>
                    <th>Cartão (Conciliadora)</th>
                    <th>NSU / Autorização</th>
                    <th class="text-right">Bruto</th>
                    <th class="text-right">Taxa</th>
                    <th class="text-right">Líquido</th>
                    <th>Lançamento no SAX</th>
                    <th>Situação</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`;
}

function criarTabela() {
    $("#grid-conciliacao").html(htmlTabela());
    tabela = $("#tabela-conciliacao").DataTable({
        data: [],
        responsive: true,
        autoWidth: false,
        searching: true,
        dom: "rtip",
        pageLength: 50,
        order: [[1, "asc"]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum pagamento nesta situação", zeroRecords: "Nenhum pagamento encontrado" },
        // Seleção múltipla: a conciliação dos selecionados chega na próxima etapa
        columnDefs: [{ targets: 0, checkboxes: { selectRow: true }, orderable: false, width: "1%" }],
        select: { style: "multi", selector: "td:first-child" },
        columns: [
            { data: "id" },
            {
                data: (i) => `${i.data_pagamento || ""}|${i.nsu}`,
                render: (v, tipo, i) => (tipo !== "display" ? v
                    : `<div class="grid-titulo grid-numero">${data(i.data_pagamento)}</div><div class="grid-subtitulo">Venda ${data(i.data_venda)} · parcela ${parcela(i)}</div>`),
                responsivePriority: 1,
            },
            {
                data: (i) => i.produto || i.modalidade,
                render: (v, tipo, i) => (tipo !== "display" ? v
                    : `<div class="grid-titulo">${escapar(i.produto || i.modalidade)}</div><div class="grid-subtitulo">${escapar(i.adquirente)}${i.produto && i.modalidade ? ` · ${escapar(i.modalidade)}` : ""}</div>`),
                responsivePriority: 4,
            },
            {
                data: "nsu",
                render: (v, tipo, i) => (tipo !== "display" ? v
                    : `<div class="grid-numero">${escapar(i.nsu || "—")}</div><div class="grid-subtitulo grid-numero">${escapar(i.autorizacao)}</div>`),
                responsivePriority: 5,
            },
            { data: "valor_bruto", className: "text-right grid-numero", render: (v, tipo) => (tipo === "display" ? moeda(v) : v), responsivePriority: 2 },
            {
                data: "valor_taxa", className: "text-right",
                render: (v, tipo, i) => (tipo !== "display" ? v : `<div class="grid-numero">${moeda(v)}</div><div class="grid-subtitulo grid-numero">${moeda(i.taxa)}%</div>`),
                responsivePriority: 7,
            },
            { data: "valor_liquido", className: "text-right grid-numero", render: (v, tipo) => (tipo === "display" ? moeda(v) : v), responsivePriority: 6 },
            { data: (i) => (i.lancamento ? documento(i.lancamento) : ""), render: (v, tipo, i) => (tipo !== "display" ? v : colunaLancamento(i)), responsivePriority: 8 },
            { data: "grupo", render: (v, tipo, i) => (tipo !== "display" ? v : seloSituacao(i)), responsivePriority: 3 },
        ],
    });

    // Clique na linha mostra a comparação; a caixa de seleção mantém o próprio comportamento
    $("#tabela-conciliacao tbody").on("click", "tr", function (e) {
        if ($(e.target).closest("td:first-child, a, button, input, .dtr-control").length) return;
        const item = tabela.row(this).data();
        if (item) mostrarDetalhe(item);
    });
}

function linhaComparacao(rotulo, conciliadora, sax, difere = false) {
    return `<tr><th>${rotulo}</th><td>${conciliadora}</td><td class="${difere ? "conc-difere" : ""}">${sax}</td></tr>`;
}

function tabelaComparacao(i, l) {
    const igual = (a, b) => String(a ?? "").replace(/^0+(?=\d)/, "").toLowerCase() === String(b ?? "").replace(/^0+(?=\d)/, "").toLowerCase();
    return `
        <table class="table table-sm conc-comparacao mb-2">
            <thead><tr><th></th><th>Conciliadora</th><th>SAX (lançamento ${l ? l.id : "—"})</th></tr></thead>
            <tbody>
                ${linhaComparacao("NSU", escapar(i.nsu || "—"), l ? escapar(l.nsu || "—") : "—", l && !igual(i.nsu, l.nsu))}
                ${linhaComparacao("Autorização", escapar(i.autorizacao || "—"), l ? escapar(l.autorizacao || "—") : "—", l && !igual(i.autorizacao, l.autorizacao))}
                ${linhaComparacao("Parcela", parcela(i), l ? String(l.parcela) : "—", l && Number(l.parcela) !== (i.parcela || 1))}
                ${linhaComparacao("Valor bruto", reais(i.valor_bruto), l ? reais(l.valor_bruto) : "—", l && Math.round(l.valor_bruto * 100) !== Math.round(i.valor_bruto * 100))}
                ${linhaComparacao("Data", `Venda ${data(i.data_venda)}<br>Pagamento ${data(i.data_pagamento)}`, l ? `Lançamento ${data(l.data_lancamento)}<br>Crédito ${data(l.data_credito)}` : "—")}
                ${linhaComparacao("Cartão", `${escapar(i.produto || i.modalidade)}<br><small>${escapar(i.adquirente)}</small>`, l ? `${escapar(l.cartao)}<br><small>Conta ${l.conta_id} - ${escapar(l.conta)}</small>` : "—")}
                ${l ? linhaComparacao("Título", "", `${escapar(documento(l))}${l.conta_receber_id ? ` <small class="text-muted">(conta a receber ${l.conta_receber_id})</small>` : ""}${l.baixado ? '<br><span class="badge badge-secondary">baixado</span>' : ""}`) : ""}
            </tbody>
        </table>`;
}

const botaoVincular = (l) => (l.baixado ? "" : `<button type="button" class="btn btn-sm btn-outline-primary ml-2 conc-vincular" data-mov="${l.id}"><i class="fas fa-link mr-1"></i>Vincular a este lançamento</button>`);

function mostrarDetalhe(i) {
    const g = GRUPOS[i.grupo];
    const partes = [];
    const totais = `<p class="small text-left mb-2">Taxa ${moeda(i.taxa)}% = <b>${reais(i.valor_taxa)}</b>${i.outras_despesas ? ` · outras despesas ${reais(i.outras_despesas)}` : ""}${i.valor_antecipacao ? ` · antecipação ${reais(i.valor_antecipacao)}` : ""} · líquido <b>${reais(i.valor_liquido)}</b></p>`;
    const acoes = [];
    if (i.lancamento) {
        partes.push(`<p class="text-left small mb-2">Localizado por ${escapar(REGRAS[i.regra] || i.regra || "vínculo já gravado")}${i.conciliacao_id ? ` (conciliado no lote ${i.conciliacao_id})` : ""}.</p>`);
        if (i.diferenca_aceita) {
            partes.push(`<div class="alert alert-info small text-left py-2">A diferença de <b>${reais(Math.abs(i.diferenca))}</b> no valor bruto, acima da margem da integração, foi aceita ao fazer o vínculo manual.</div>`);
        }
        partes.push(tabelaComparacao(i, i.lancamento));
        if (i.pendencias) {
            const conta = i.lancamento.conta_id;
            const itens = i.pendencias.map((p) => `<li>${escapar(PENDENCIAS[p] || p)}${p.startsWith("conta_") ? ` — <a href="${base()}/financial/movement_accounts/edit/${conta}#conciliadora" target="_blank">configurar a conta ${conta}</a>` : ""}</li>`);
            partes.push(`<div class="alert alert-warning small text-left py-2"><b>Para conciliar este pagamento:</b><ul class="mb-0 pl-3">${itens.join("")}</ul></div>`);
        }
        if (i.vinculo_manual && !i.ja_baixado) {
            acoes.push('<button type="button" class="btn btn-sm btn-outline-secondary conc-buscar"><i class="fas fa-search mr-1"></i>Trocar lançamento</button>');
            acoes.push('<button type="button" class="btn btn-sm btn-outline-danger conc-desvincular"><i class="fas fa-unlink mr-1"></i>Remover vínculo manual</button>');
        }
    } else {
        if (i.motivo === "sem_lancamento" && i.pix) {
            partes.push('<p class="text-left small">Nenhum lançamento de cartão desta empresa tem este valor bruto na data da venda nem na do pagamento do PIX (quando a Conciliadora informa o terminal, ele também precisa ser igual à autorização do lançamento; lançamentos já conciliados com outro pagamento não entram). Confira se a venda foi lançada no SAX, ou busque o lançamento e faça o vínculo.</p>');
            partes.push(tabelaComparacao(i, null));
        } else if (i.motivo === "sem_lancamento") {
            partes.push('<p class="text-left small">Nenhum lançamento de cartão desta empresa tem este NSU (ou, nos lançamentos sem NSU, esta autorização) com a mesma parcela. Confira se a venda foi lançada no SAX e se o NSU e a autorização foram digitados como no comprovante, ou busque o lançamento e faça o vínculo.</p>');
            partes.push(tabelaComparacao(i, null));
        } else if (i.motivo === "diferenca_valor") {
            const l = i.candidatos[0];
            partes.push(`<p class="text-left small">Há um lançamento com o mesmo NSU e parcela, mas o valor bruto difere em <b>${reais(Math.abs(i.diferenca))}</b>, acima da margem aceita na integração. Confira o valor lançado no SAX. Se ele estiver certo, vincule para aceitar a diferença.</p>`);
            partes.push(tabelaComparacao(i, l));
            if (!l.baixado) acoes.push(`<button type="button" class="btn btn-sm btn-primary conc-vincular" data-mov="${l.id}"><i class="fas fa-check mr-1"></i>Aceitar a diferença e vincular</button>`);
            else partes.push('<p class="text-left small">Esse lançamento já está baixado e não pode receber este pagamento. Se a venda foi lançada com outro NSU, use "Buscar outro lançamento".</p>');
        } else if (i.motivo === "varios_lancamentos") {
            const todosBaixados = (i.candidatos || []).every((l) => l.baixado);
            partes.push(`<p class="text-left small">${i.ocorrencias} lançamentos têm ${i.pix ? "este valor na mesma data" : "este NSU (ou autorização) e parcela"}, e o valor não decide entre eles. ${todosBaixados ? "Todos já estão baixados, então nenhum pode receber este pagamento: se a venda foi lançada com outro NSU, use \"Buscar outro lançamento\"." : "Escolha o certo:"}</p>`);
            partes.push(`<ul class="list-unstyled text-left small mb-2">${(i.candidatos || []).map((l) => `<li class="d-flex flex-wrap align-items-center justify-content-between border-bottom py-1"><span>${escapar(documento(l))} · ${escapar(l.conta)} · ${escapar(l.cartao)} · aut. ${escapar(l.autorizacao || "—")} · parcela ${l.parcela} · <b>${reais(l.valor_bruto)}</b> · lançado em ${data(l.data_lancamento)}${l.baixado ? " · baixado" : ""}</span>${botaoVincular(l)}</li>`).join("")}</ul>`);
        }
        acoes.push('<button type="button" class="btn btn-sm btn-outline-secondary conc-buscar"><i class="fas fa-search mr-1"></i>Buscar outro lançamento</button>');
    }
    const blocoAcoes = acoes.length ? `<div class="d-flex flex-wrap justify-content-end mb-2" style="gap:.5rem">${acoes.join("")}</div>` : "";
    Swal.fire({
        title: `<span class="conc-selo" style="background:${g.cor};font-size:.9rem">${g.rotulo}</span>`,
        html: totais + partes.join("") + blocoAcoes + `<p class="text-muted small text-left mb-0">ID na Conciliadora: ${escapar(i.id)}${i.id_pagamento ? ` · pagamento ${escapar(i.id_pagamento)}` : ""}</p>`,
        width: 760,
        confirmButtonColor: "#758da6",
        confirmButtonText: "Fechar",
        didOpen: (janela) => {
            $(janela).on("click", ".conc-vincular", function () { vincular(i, Number($(this).data("mov"))); });
            $(janela).on("click", ".conc-buscar", () => buscarLancamento(i));
            $(janela).on("click", ".conc-desvincular", () => desvincular(i));
        },
    });
}

/** Troca o item na prévia da tela pelo devolvido pela API, atualiza grupos e grid e reabre o detalhe. */
function aplicarItem(r, mensagem) {
    const pos = previa.itens.findIndex((x) => x.id === r.dados.item.id);
    if (pos >= 0) previa.itens[pos] = r.dados.item;
    previa.resumo = r.dados.resumo;
    mostrarGrupos();
    filtrarGrid();
    toastr.success(mensagem);
    mostrarDetalhe(r.dados.item);
}

async function vincular(i, movimento) {
    const r = await api_requisicao("POST", "/conciliacao_cartao/vinculo", { empresa: previa.empresa, id: i.id, movimento_cartao_id: movimento });
    if (!r.ok) return avisarErroApi(r, "Não foi possível vincular");
    aplicarItem(r, "Vínculo gravado.");
}

async function desvincular(i) {
    const ok = await Swal.fire({
        icon: "question", title: "Remover o vínculo manual?",
        text: "O pagamento volta a ser localizado pelas regras automáticas (NSU, autorização, parcela e valor).",
        showCancelButton: true, confirmButtonText: "Remover vínculo", cancelButtonText: "Voltar", confirmButtonColor: "#dc3545",
    });
    if (!ok.isConfirmed) return mostrarDetalhe(i);
    const r = await api_requisicao("DELETE", `/conciliacao_cartao/vinculo?${new URLSearchParams({ empresa: previa.empresa, id: i.id })}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível remover o vínculo");
    aplicarItem(r, "Vínculo removido.");
}

function buscarLancamento(i) {
    Swal.close();
    abrirBusca({
        titulo: `Lançamento do pagamento de ${reais(i.valor_bruto)} (NSU ${i.nsu || "—"}, parcela ${parcela(i)})`,
        endpoint: "/conciliacao_cartao/candidatos",
        params: { empresa: previa.empresa, id: i.id },
        placeholder: "NSU, autorização, documento ou valor (ex.: 150,00)",
        filtros: [{
            nome: "escopo", rotulo: "Empresas", padrao: "empresa",
            opcoes: [{ valor: "empresa", texto: "Desta empresa" }, { valor: "todas", texto: "Todas as minhas" }],
        }],
        item: (l) => ({
            codigo: l.id,
            titulo: `${documento(l)} · ${reais(l.valor_bruto)}`,
            subtitulo: `${l.conta} · ${l.cartao}`,
            detalhes: [
                { icone: "fa-hashtag", texto: `NSU ${l.nsu || "—"} · aut. ${l.autorizacao || "—"} · parcela ${l.parcela}` },
                { icone: "fa-calendar", texto: `Lançado em ${data(l.data_lancamento)} · crédito ${data(l.data_credito)}` },
            ],
            selo: l.em_uso ? { texto: l.em_uso === "vinculo_manual" ? "Vinculado a outro pagamento" : "Localizado para outro pagamento", cor: "warning" }
                : Math.round(l.valor_bruto * 100) === Math.round(i.valor_bruto * 100) ? { texto: "Mesmo valor", cor: "success" } : null,
        }),
        aoSelecionar: (l) => vincular(i, l.id),
    });
}

// ---------- Fase 4: conciliar e estornar ----------

const podeConciliar = (i) => i && i.grupo === "prontos" && !i.pendencias;

function selecionados() {
    if (!previa || !tabela) return [];
    const ids = new Set(tabela.column(0).checkboxes.selected().toArray().map(String));
    return previa.itens.filter((i) => ids.has(String(i.id)));
}

function atualizarBotaoConciliar() {
    const aptos = selecionados().filter(podeConciliar).length;
    $("#btnConciliar").prop("disabled", aptos === 0)
        .html(`<i class="fas fa-check-double mr-1"></i> Conciliar${aptos ? ` (${aptos})` : " selecionados"}`);
}

async function conciliarSelecionados() {
    const marcados = selecionados();
    const aptos = marcados.filter(podeConciliar);
    if (!aptos.length) return;
    const soma = (campo) => aptos.reduce((t, i) => t + (Number(i[campo]) || 0), 0);
    const ignorados = marcados.length - aptos.length;
    const ok = await Swal.fire({
        icon: "question",
        title: `Conciliar ${aptos.length} pagamento(s)?`,
        html: `<p class="text-left small mb-2">Para cada pagamento: crédito do valor bruto na conta movimento (já conciliado na data do pagamento), contas a pagar da taxa e da antecipação já baixadas, e a baixa do lançamento de cartão — como a conciliação do SAX desktop.</p>
            <table class="table table-sm small mb-2"><tbody>
                <tr><th class="text-left">Valor bruto</th><td class="text-right">${reais(soma("valor_bruto"))}</td></tr>
                <tr><th class="text-left">Taxas</th><td class="text-right">${reais(soma("valor_taxa"))}</td></tr>
                <tr><th class="text-left">Antecipação</th><td class="text-right">${reais(soma("valor_antecipacao"))}</td></tr>
                <tr><th class="text-left">Valor líquido</th><td class="text-right"><b>${reais(soma("valor_liquido"))}</b></td></tr>
            </tbody></table>
            ${ignorados ? `<p class="text-left small text-warning mb-0"><i class="fas fa-exclamation-triangle mr-1"></i>${ignorados} selecionado(s) não estão prontos ou têm pendência e ficam de fora.</p>` : ""}`,
        showCancelButton: true,
        confirmButtonText: "Conciliar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#16a34a",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", "/conciliacao_cartao/conciliar", {
        empresa: previa.empresa, data_inicial: previa.data_inicial, data_final: previa.data_final, ids: aptos.map((i) => i.id),
    });
    if (!r.ok) {
        if (r.status === 409 || r.status === 422) {
            await Swal.fire({ icon: "warning", title: "Nada foi conciliado", text: r.mensagem });
            return consultar(true);
        }
        return avisarErroApi(r, "Não foi possível conciliar");
    }
    await Swal.fire({ icon: "success", title: "Conciliação gravada", text: r.mensagem, confirmButtonColor: "#758da6" });
    consultar(true);
}

const SITUACAO_LOTE = { PROCESSADO: ["Processado", "success"], ESTORNADO: ["Estornado", "secondary"] };

async function abrirConciliacoes() {
    const empresa = $("#filtro_empresa").val();
    if (!empresa) return;
    const r = await api_requisicao("GET", `/conciliacao_cartao/conciliacoes?empresa=${encodeURIComponent(empresa)}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar as conciliações");
    const lotes = r.dados.data || [];
    const linhas = lotes.map((l) => {
        const [rotulo, cor] = SITUACAO_LOTE[l.status] || [l.status, "secondary"];
        return `<li class="d-flex flex-wrap align-items-center justify-content-between border-bottom py-2" style="gap:.5rem">
            <span class="text-left"><b>Lote ${l.id}</b> <span class="badge badge-${cor}">${rotulo}</span><br>
                <small class="text-muted">Pagamentos de ${data(l.data_inicial)} a ${data(l.data_final)} · gravado em ${escapar(l.processado_em.split(" ")[0].split("-").reverse().join("/"))} ${escapar(l.processado_em.split(" ")[1] || "")} · ${l.itens} item(ns) · ${reais(l.valor_bruto)}</small></span>
            <span><button type="button" class="btn btn-sm btn-outline-secondary conc-lote-itens" data-lote="${l.id}">Ver itens</button>
            ${l.status === "PROCESSADO" ? `<button type="button" class="btn btn-sm btn-outline-danger conc-lote-estornar" data-lote="${l.id}"><i class="fas fa-undo mr-1"></i>Estornar</button>` : ""}</span>
        </li>`;
    });
    Swal.fire({
        title: "Conciliações feitas",
        html: lotes.length
            ? `<p class="small text-left text-muted mb-2">Lotes gravados nesta empresa (na web ou no SAX desktop), dos mais recentes para os mais antigos.</p><ul class="list-unstyled mb-0" style="max-height:60vh;overflow:auto">${linhas.join("")}</ul>`
            : '<p class="text-muted mb-0">Nenhuma conciliação gravada para esta empresa.</p>',
        width: 760,
        confirmButtonColor: "#758da6",
        confirmButtonText: "Fechar",
        didOpen: (janela) => {
            $(janela).on("click", ".conc-lote-itens", function () { verItensLote(Number($(this).data("lote"))); });
            $(janela).on("click", ".conc-lote-estornar", function () { estornarLote(Number($(this).data("lote"))); });
        },
    });
}

async function verItensLote(lote) {
    const r = await api_requisicao("GET", `/conciliacao_cartao/conciliacoes/${lote}`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível listar os itens");
    const itens = r.dados.data || [];
    await Swal.fire({
        title: `Lote ${lote}`,
        html: `<ul class="list-unstyled text-left small mb-0" style="max-height:60vh;overflow:auto">${itens.map((i) => `<li class="border-bottom py-1">
            <b>${escapar(i.documento || `Lançamento ${i.movimento_cartao_id}`)}</b> · ${escapar(i.conta)} · ${escapar(i.cartao)} · parcela ${i.parcela}<br>
            Bruto ${reais(i.valor_bruto)} · líquido ${reais(i.valor_liquido)} · taxa ${moeda(i.taxa)}%${i.valor_antecipacao ? ` · antecipação ${reais(i.valor_antecipacao)}` : ""}
            ${i.baixado ? "" : ' <span class="badge badge-secondary">não baixado</span>'} <span class="text-muted">· Conciliadora ${escapar(i.registro)}</span></li>`).join("")}</ul>`,
        width: 760,
        confirmButtonColor: "#758da6",
        confirmButtonText: "Voltar",
    });
    abrirConciliacoes();
}

async function estornarLote(lote) {
    const aviso = $(".tela").attr("data-aviso-estornar");
    if (aviso) {
        return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    }
    const ok = await Swal.fire({
        icon: "warning",
        title: `Estornar o lote ${lote}?`,
        html: `<p class="text-left small mb-0">Apaga os lançamentos do valor bruto, da taxa e da antecipação na conta movimento (acertando os saldos), as contas a pagar da taxa e da antecipação, e desfaz a baixa dos lançamentos de cartão. O lote fica como estornado.</p>`,
        showCancelButton: true,
        confirmButtonText: "Estornar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#dc3545",
    });
    if (!ok.isConfirmed) return abrirConciliacoes();
    const r = await api_requisicao("POST", `/conciliacao_cartao/conciliacoes/${lote}/estornar`);
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar");
    await Swal.fire({ icon: "success", title: "Estorno gravado", text: r.mensagem, confirmButtonColor: "#758da6" });
    if (previa) consultar(true);
}

function filtrarGrid() {
    const texto = $("#filtro_texto").val().trim().toLowerCase();
    const itens = (previa ? previa.itens : []).filter((i) => (!grupoAtual || i.grupo === grupoAtual) && (!texto || textoBusca(i).includes(texto)));
    tabela.column(0).checkboxes.deselectAll();
    tabela.clear().rows.add(itens).draw();
    $(".conc-grupo").removeClass("ativo").filter(`[data-grupo="${grupoAtual}"]`).addClass("ativo");
    descreverFiltros(itens);
    guardarFiltros();
}

function descreverFiltros(itens) {
    if (!previa) return;
    const f = lerFiltros();
    const partes = [`${itens.length.toLocaleString("pt-BR")} ${itens.length === 1 ? "pagamento" : "pagamentos"}`];
    partes.push(reais(itens.reduce((t, i) => t + i.valor_bruto, 0)) + " bruto");
    if (f.texto) partes.push(`"${f.texto}"`);
    const hora = new Date(previa.consultado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    partes.push(`pagamentos de ${data(previa.data_inicial)} a ${data(previa.data_final)}, consultados às ${hora}`);
    $("#resumo_filtros").text(partes.join(" · "));
}

function mostrarGrupos() {
    const r = previa.resumo;
    $(".conc-grupo").each(function () {
        const g = $(this).data("grupo");
        const dados = g ? r[g] : r.total;
        $(this).find(".conc-grupo-qtd").text(dados.quantidade.toLocaleString("pt-BR"));
        $(this).find(".conc-grupo-valor").text(reais(dados.valor_bruto) + (g === "prontos" && dados.com_pendencia ? ` · ${dados.com_pendencia} com pendência` : ""));
    });
    const avisos = [];
    if (r.prontos.com_pendencia) {
        avisos.push(`<i class="fas fa-exclamation-triangle mr-1"></i><b>${r.prontos.com_pendencia}</b> pagamento(s) pronto(s) têm pendência que impedirá a baixa (título sem plano financeiro ou conta movimento sem as contas da taxa/antecipação). Clique no pagamento para ver o que falta.`);
    }
    if (r.atencao.quantidade) {
        avisos.push(`<i class="fas fa-info-circle mr-1"></i><b>${r.atencao.quantidade}</b> pagamento(s) com lançamento parecido no SAX (valor diferente ou mais de um possível) estão em "Atenção".`);
    }
    $("#aviso_previa").toggleClass("d-none", !avisos.length).html(avisos.join("<br>"));
}

function limparPrevia(mensagem) {
    previa = null;
    tabela.clear().draw();
    $(".conc-grupo-qtd").text("–");
    $(".conc-grupo-valor").html("&nbsp;");
    $("#btnExportar").prop("disabled", true);
    atualizarBotaoConciliar();
    $("#resumo_filtros").text(mensagem || "");
    $("#aviso_previa").addClass("d-none");
}

/** Mesmas regras da API, numa só mensagem. */
function validar(f) {
    const problemas = [];
    if (!f.empresa) problemas.push("Escolha a empresa.");
    if (!f.data_inicial || !f.data_final) problemas.push("Informe as datas de pagamento.");
    else if (f.data_final < f.data_inicial) problemas.push("A data final é anterior à inicial.");
    else if ((new Date(f.data_final) - new Date(f.data_inicial)) / 86400000 + 1 > 31) problemas.push("Consulte no máximo 31 dias por vez.");
    return problemas;
}

let consultaAtual = 0;
async function consultar(atualizar = false) {
    const f = lerFiltros();
    const problemas = validar(f);
    if (problemas.length) {
        limparPrevia(problemas.join(" "));
        return;
    }
    guardarFiltros();
    const minha = ++consultaAtual;
    $("#resumo_filtros").html('<i class="fas fa-spinner fa-spin mr-1"></i> Consultando a Conciliadora e localizando os lançamentos...');
    $("#btnAtualizar").prop("disabled", true);
    const params = new URLSearchParams({ empresa: f.empresa, data_inicial: f.data_inicial, data_final: f.data_final, ...(atualizar ? { atualizar: 1 } : {}) });
    const r = await api_requisicao("GET", `/conciliacao_cartao/previa?${params}`);
    $("#btnAtualizar").prop("disabled", false);
    if (minha !== consultaAtual) return;
    if (!r.ok) {
        limparPrevia("Não foi possível montar a prévia.");
        if (r.status === 502) return Swal.fire({ icon: "error", title: "Conciliadora indisponível", text: r.mensagem });
        if (r.status === 422) return Swal.fire({ icon: "warning", title: "Revise o período", html: r.mensagem });
        return avisarErroApi(r, "Não foi possível montar a prévia");
    }
    previa = r.dados;
    $("#btnExportar").prop("disabled", false);
    atualizarBotaoConciliar();
    mostrarGrupos();
    filtrarGrid();
}

async function carregarEmpresas(salvos) {
    const r = await api_requisicao("GET", "/conciliacao_cartao/empresas");
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível carregar as empresas");
        return false;
    }
    const lista = r.dados.data || [];
    if (!lista.length) {
        $("#filtro_empresa").html('<option value="">Nenhuma empresa com a integração ativa</option>');
        $("#aviso_previa").removeClass("d-none").html(
            `<i class="fas fa-info-circle mr-1"></i>Nenhuma empresa sua tem a integração com a Conciliadora ativa. Ative-a em <a href="${base()}/param/integracoes/loja">Parâmetros e Configurações &gt; Parâmetros &gt; Loja de integrações</a> e configure em Integrações &gt; Conciliadora.`);
        return false;
    }
    $("#filtro_empresa").html(lista.map((e) => `<option value="${e.codigo}">${e.codigo} - ${escapar(e.nome)}</option>`).join(""));
    if (salvos && lista.some((e) => String(e.codigo) === String(salvos.empresa))) $("#filtro_empresa").val(salvos.empresa);
    return true;
}

$(async function () {
    criarTabela();
    const salvos = restaurarFiltros();
    $("#filtro_data_inicial").val((salvos && salvos.data_inicial) || inicioDoMesISO());
    $("#filtro_data_final").val((salvos && salvos.data_final) || hojeISO());
    $("#filtro_texto").val((salvos && salvos.texto) || "");
    if (salvos && salvos.grupo !== undefined) grupoAtual = salvos.grupo;

    // Empresa e período consultam a Conciliadora (com espera); grupo e busca só filtram a grid
    let espera = null;
    $("#filtro_empresa, #filtro_data_inicial, #filtro_data_final").on("change", () => {
        clearTimeout(espera);
        espera = setTimeout(() => consultar(false), 500);
    });
    let esperaTexto = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(esperaTexto);
        esperaTexto = setTimeout(filtrarGrid, 300);
    });
    $("#grupos").on("click", ".conc-grupo", function () {
        grupoAtual = String($(this).data("grupo") || "");
        filtrarGrid();
    });
    $("#btnAtualizar").on("click", () => consultar(true));
    $("#btnConciliar").on("click", conciliarSelecionados);
    $("#btnConciliacoes").on("click", abrirConciliacoes);
    tabela.on("select deselect draw", atualizarBotaoConciliar);
    $("#tabela-conciliacao").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotaoConciliar));
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto").val("");
        $("#filtro_data_inicial").val(inicioDoMesISO());
        $("#filtro_data_final").val(hojeISO());
        grupoAtual = "prontos";
        consultar(false);
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (!previa) return;
        const formato = $(this).data("formato");
        const f = lerFiltros();
        const params = new URLSearchParams({ empresa: previa.empresa, data_inicial: previa.data_inicial, data_final: previa.data_final, grupo: f.grupo, texto: f.texto });
        const url = `${base()}/financial/card_reconciliation/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    if (await carregarEmpresas(salvos)) consultar(false);
});
