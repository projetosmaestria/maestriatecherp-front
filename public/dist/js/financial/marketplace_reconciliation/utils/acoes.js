import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { janela } from "../../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { blocoHistorico } from "../../../helpers/historico.js";
import { escapar, moeda, valor, dataBr, dataHoraBr, avisarErro, comissaoDifere, plataforma, temBusca, textoParcelas } from "./comum.js";

/*
 * Conciliação marketplace: importação do arquivo, baixa, conciliação da devolução, lançamento avulso, vínculo manual, diferença aceita, ignorar,
 * lotes e estorno (API /conciliacao_marketplace/contas/:id/...). Toda gravação confere a permissão de novo na API.
 */

const semPermissao = (acao) => {
    const aviso = avisoPermissao(acao);
    if (!aviso) return false;
    Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
    return true;
};
const contaOuAviso = (ctx) => {
    const c = ctx.conta();
    if (!c) Swal.fire({ icon: "info", title: "Escolha a conta", text: "Cadastre ou conecte a conta em \"Contas e parâmetros\" e escolha-a no filtro." });
    return c;
};
const url = (c, rota) => `/conciliacao_marketplace/contas/${c.id}${rota}`;
const nomeVenda = (v) => (v.numero ? `pedido ${v.numero}${v.parcelas ? ` (${textoParcelas(v.parcelas)})` : ""}` : `${v.tipo_texto}${v.referencia ? ` (${v.referencia})` : ""}`);

// ---------------------------------------------------------------- importação

function lerBase64(arquivo) {
    return new Promise((resolve, reject) => {
        const leitor = new FileReader();
        leitor.onload = () => resolve(String(leitor.result).split(",")[1] || "");
        leitor.onerror = reject;
        leitor.readAsDataURL(arquivo);
    });
}

export function importarArquivo(ctx) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta) return;
    const $m = janela("Importar relatório de liberações", `${escapar(conta.apelido || "")} · conta ${escapar(conta.usuario_externo_id)} · empresa ${conta.empresa_id}`, "modal-lg");
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label for="arquivo_liberacoes" class="obrigatorio">Arquivo (XLSX ou CSV)</label>
            <input type="file" id="arquivo_liberacoes" class="form-control" accept=".xlsx,.xls,.csv,.txt">
            <p class="ajuda mb-0 mt-1">No Mercado Pago: <strong>Seu dinheiro &gt; Relatórios &gt; Liberações</strong>, escolha o período e baixe em Excel ou CSV
            (o nome do arquivo começa com <code>reserve-release-${escapar(conta.usuario_externo_id)}</code>). Aceita o relatório em português do painel e o em inglês.</p>
        </div>
        <ul class="small text-muted mb-0 pl-3">
            <li>O saldo inicial + créditos − débitos é conferido com o saldo final do arquivo.</li>
            <li>Reimportar um arquivo com o mesmo nome substitui o registro anterior do arquivo e os movimentos pendentes do período (sem duplicar os já conciliados).</li>
            <li>Importar não baixa nada: depois você confere as vendas e baixa as conciliáveis.</li>
        </ul>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="btnEnviarArquivo"><i class="fas fa-file-upload mr-1"></i>Importar</button>');
    $m.on("click", "#btnEnviarArquivo", async () => {
        const arquivo = $m.find("#arquivo_liberacoes")[0].files[0];
        if (!arquivo) return Swal.fire({ icon: "warning", title: "Escolha o arquivo", text: "Selecione o relatório de liberações baixado do Mercado Pago." });
        const corpo = { nome: arquivo.name, conteudo: await lerBase64(arquivo) };
        let r = await api_requisicao("POST", url(conta, "/importar"), corpo);
        if (r.status === 409 && r.dados && r.dados.detalhes && r.dados.detalhes.codigo === "outra_conta") {
            const ok = await Swal.fire({ icon: "warning", title: "Arquivo de outra conta?", text: r.mensagem, showCancelButton: true, confirmButtonText: "Importar mesmo assim", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f" });
            if (!ok.isConfirmed) return;
            r = await api_requisicao("POST", url(conta, "/importar"), { ...corpo, confirmar_outra_conta: true });
        }
        if (!r.ok) return avisarErro(r, "Não foi possível importar");
        $m.modal("hide");
        const d = r.dados.data;
        const c = d.conferencia;
        const avisos = Array.isArray(d.avisos) && d.avisos.length ? d.avisos : (Array.isArray(r.dados.avisos) ? r.dados.avisos : []);
        const temAvisos = avisos.length > 0;
        const conf = c.confere === true ? '<span class="text-success"><i class="fas fa-check-circle mr-1"></i>confere</span>'
            : c.confere === false ? '<span class="text-danger"><i class="fas fa-times-circle mr-1"></i>não fecha</span>' : "sem saldo no arquivo";
        await Swal.fire({
            icon: d.arquivoRepetido ? "info" : (c.confere === false || temAvisos ? "warning" : "success"),
            title: d.arquivoRepetido ? "Arquivo já importado" : (temAvisos ? "Arquivo importado com avisos" : "Arquivo importado"),
            html: `<div class="text-left small">
                <p class="mb-2">${escapar(r.dados.message)}</p>
                <div>Relatório ${d.layout === "PT" ? "do painel em português" : d.layout === "PI" ? "do painel em inglês" : "da API (em inglês)"} · liberações de ${dataBr(d.periodo.inicio)} a ${dataBr(d.periodo.fim)}</div>
                <div>Saldo inicial ${c.saldoInicial === null ? "—" : moeda(c.saldoInicial)} + créditos ${moeda(c.creditos)} − débitos ${moeda(c.debitos)} = ${c.calculado === null ? "—" : moeda(c.calculado)}</div>
                <div>Saldo final do arquivo ${c.saldoFinal === null ? "—" : moeda(c.saldoFinal)}: ${conf}</div>
                ${temAvisos ? `<div class="alert alert-warning mt-2 mb-0 py-2"><strong><i class="fas fa-exclamation-triangle mr-1"></i>Avisos da importação:</strong><ul class="mt-1 mb-0 pl-3">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul></div>` : ""}</div>`,
            confirmButtonColor: "#1e1d3f", confirmButtonText: "Ver as vendas",
        });
        if (d.periodo.inicio) $("#filtro_data_inicial").val(d.periodo.inicio.slice(0, 10));
        if (d.periodo.fim) $("#filtro_data_final").val(d.periodo.fim.slice(0, 10));
        ctx.recarregar(false);
    });
}

// ---------------------------------------------------------------- busca pela API (Shopee, Pagar.me e Mercado Pago)

const O_QUE_VEM = {
    SHOPEE: "Repasses liberados na loja: pedidos com comissão, taxas, desconto Pix e devoluções, e os saques e ajustes da carteira.",
    "PAGAR.ME": "Recebimentos pagos na conta: cada parcela com a tarifa e a taxa de antecipação, e os estornos e chargebacks. Os saques do Pagar.me não vêm na busca.",
    MERCADO_PAGO: "Relatório de liberações da conta: vendas com as tarifas, devoluções, saques e outros movimentos. O Mercado Pago leva alguns minutos para gerar o relatório.",
};

/**
 * Busca no marketplace os recebimentos da conta no período (POST /contas/:id/sincronizar, 465.02). O mesmo período de
 * novo não duplica nada: só entra o que ainda não foi trazido. Padrão: o período dos filtros, até o limite da plataforma.
 * Pagar.me e Mercado Pago respondem em etapas (incompleto + continuar): a tela pede a próxima até terminar.
 */
export async function buscarNaApi(ctx) {
    if (semPermissao("processar")) return;
    const c = contaOuAviso(ctx);
    if (!c || !temBusca(c)) return;
    const p = plataforma(c);
    const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const ini = $("#filtro_data_inicial").val() || hoje;
    const fim = ($("#filtro_data_final").val() || hoje) > hoje ? hoje : ($("#filtro_data_final").val() || hoje);
    const r0 = await Swal.fire({
        title: `Buscar ${p.em}`,
        html: `<div class="text-left small mb-2"><strong>${escapar(c.apelido || c.nome_externo || c.usuario_externo_id)}</strong>. ${O_QUE_VEM[c.plataforma]} Buscar o mesmo período de novo não duplica nada.</div>
            <div class="form-row text-left">
                <div class="col"><label for="busca_ini" class="small mb-1">Liberação de</label><input type="date" id="busca_ini" class="form-control" value="${ini > fim ? fim : ini}" max="${hoje}"></div>
                <div class="col"><label for="busca_fim" class="small mb-1">até</label><input type="date" id="busca_fim" class="form-control" value="${fim}" max="${hoje}"></div>
            </div><p class="ajuda text-left mb-0 mt-1">No máximo ${p.dias} dias por vez.</p>`,
        showCancelButton: true, confirmButtonText: '<i class="fas fa-sync-alt mr-1"></i>Buscar', cancelButtonText: "Cancelar", confirmButtonColor: "#06afa8",
        preConfirm: () => {
            const de = $("#busca_ini").val();
            const ate = $("#busca_fim").val();
            if (!de || !ate) return Swal.showValidationMessage("Informe as duas datas.");
            if (ate < de) return Swal.showValidationMessage("A data final é anterior à inicial.");
            if ((Date.parse(ate) - Date.parse(de)) / 86400000 + 1 > p.dias) return Swal.showValidationMessage(`O período é de no máximo ${p.dias} dias.`);
            return { data_inicial: de, data_final: ate };
        },
    });
    if (!r0.isConfirmed) return;
    Swal.fire({ title: `Buscando ${p.em}...`, html: '<span id="busca_andamento">Pode levar alguns minutos em períodos longos.</span>', allowOutsideClick: false, allowEscapeKey: false, didOpen: () => Swal.showLoading() });
    const soma = { novos: 0, existentes: 0, avisos: [] };
    let r;
    let continuar = "";
    let etapas = 0;
    do {
        r = await api_requisicao("POST", url(c, "/sincronizar"), { ...r0.value, continuar });
        if (!r.ok) break;
        soma.novos += Number(r.dados.novos || 0);
        soma.existentes += Number(r.dados.existentes || 0);
        soma.avisos.push(...(r.dados.avisos || []));
        continuar = r.dados.incompleto ? String(r.dados.continuar || "") : "";
        etapas += 1;
        if (continuar) $("#busca_andamento").text(soma.novos || soma.existentes ? `${soma.novos + soma.existentes} movimento(s) até agora. Continuando...` : `Aguardando ${p.carteira} preparar os dados...`);
    } while (continuar && etapas < 60);
    if (!r.ok) {
        Swal.close();
        await avisarErro(r, `Não foi possível buscar ${p.em}`);
    } else {
        const avisos = [...new Set(soma.avisos)];
        if (continuar) avisos.unshift("A busca ainda não terminou. Busque o mesmo período de novo para completar: nada fica duplicado.");
        const mensagem = etapas > 1 ? `${soma.novos} movimento(s) novo(s), ${soma.existentes} já trazido(s) antes.` : r.dados.message;
        await Swal.fire({
            icon: avisos.length ? "warning" : "success", title: `Recebimentos ${p.do}`,
            html: `<div class="text-left small">${escapar(mensagem)}${avisos.length ? `<ul class="mb-0 mt-2">${avisos.slice(0, 20).map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : ""}</div>`,
            confirmButtonColor: "#06afa8", confirmButtonText: "Entendi",
        });
        $("#filtro_data_inicial").val(r0.value.data_inicial);
        $("#filtro_data_final").val(r0.value.data_final);
    }
    await ctx.recarregarContas();
    ctx.recarregar(false);
}

// ---------------------------------------------------------------- baixa

export async function baixar(ctx, chaves) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta || !chaves.length) return;
    const vendas = chaves.map((c) => ctx.venda(c)).filter(Boolean);
    const pend = vendas.filter((v) => (v.pendencias || []).length);
    if (pend.length) {
        return Swal.fire({ icon: "warning", title: "Complete os parâmetros", html: `Antes de baixar, preencha em <strong>Contas e parâmetros</strong>:<ul class="text-left small mt-2 mb-0">${[...new Set(pend.flatMap((v) => v.pendencias))].map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
    }
    const total = vendas.reduce((s, v) => s + v.valor_titulo, 0);
    const despesas = vendas.reduce((s, v) => s + v.total_despesas, 0);
    const liquido = vendas.reduce((s, v) => s + v.liquido, 0);
    const difere = vendas.filter(comissaoDifere);
    const ok = await Swal.fire({
        icon: "question", title: `Baixar ${vendas.length} venda(s)?`, confirmButtonText: "Baixar", cancelButtonText: "Cancelar", showCancelButton: true, confirmButtonColor: "#1e1d3f",
        html: `<div class="text-left small">
            <div class="d-flex justify-content-between"><span>Títulos a receber baixados</span><strong>${moeda(total)}</strong></div>
            <div class="d-flex justify-content-between"><span>Tarifas, frete, parcelamento e custo de desconto (títulos a pagar já pagos)</span><strong>−${moeda(despesas)}</strong></div>
            <div class="d-flex justify-content-between border-top mt-1 pt-1"><span>Líquido na conta ${escapar(conta.apelido || "")}</span><strong>${moeda(liquido)}</strong></div>
            <p class="text-muted mt-2 mb-0">Cada título é baixado na data de liberação do dinheiro. Tudo num lote só: se uma venda tiver problema, nenhuma é baixada.</p>
            ${difere.length ? `<div class="alert alert-warning py-2 mt-2 mb-0"><i class="fas fa-percentage mr-1"></i>${difere.length === 1 ? `A comissão do ${escapar(nomeVenda(difere[0]))} difere` : `Em ${difere.length} vendas a comissão difere`} da calculada para o pedido. A baixa usa os valores do relatório.</div>` : ""}</div>`,
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", url(conta, "/baixar"), { vendas: vendas.map((v) => v.chave) });
    if (!r.ok) return avisarErro(r, "Nenhuma venda foi baixada");
    toastr.success(r.dados.message);
    ctx.limparSelecao();
    ctx.recarregar();
}

// ---------------------------------------------------------------- devolução com líquido zero

/**
 * Conciliar devolução: lança na conta movimento as linhas do extrato da venda devolvida (venda, reembolso das
 * tarifas e devolução ao comprador, que se anulam) e liga os movimentos ao pedido do Maestria ERP, sem baixar título.
 */
export async function conciliarDevolucao(ctx, chaves) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta || !chaves.length) return;
    const vendas = chaves.map((c) => ctx.venda(c)).filter((v) => v && (v.acoes || []).includes("conciliar_devolucao"));
    if (!vendas.length) return Swal.fire({ icon: "info", title: "Nada a conciliar", text: "Escolha vendas devolvidas com a liberação da venda e líquido zero." });
    const pend = vendas.filter((v) => (v.pendencias || []).length);
    if (pend.length) {
        return Swal.fire({ icon: "warning", title: "Complete os parâmetros", html: `Antes de conciliar, preencha em <strong>Contas e parâmetros</strong>:<ul class="text-left small mt-2 mb-0">${[...new Set(pend.flatMap((v) => v.pendencias))].map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
    }
    const itens = vendas.flatMap((v) => v.lancamentos_devolucao || []);
    const creditos = itens.filter((x) => x.natureza === "C").reduce((s, x) => s + x.valor, 0);
    const debitos = itens.filter((x) => x.natureza === "D").reduce((s, x) => s + x.valor, 0);
    const linhas = vendas.length === 1
        ? vendas[0].lancamentos_devolucao.map((x) => `<div class="d-flex justify-content-between"><span>${escapar(x.texto)}</span><strong>${x.natureza === "D" ? "−" : ""}${moeda(x.valor)}</strong></div>`).join("")
        : `<div class="d-flex justify-content-between"><span>Créditos (vendas e reembolsos de tarifas)</span><strong>${moeda(creditos)}</strong></div>
           <div class="d-flex justify-content-between"><span>Débitos (devoluções aos compradores)</span><strong>−${moeda(debitos)}</strong></div>`;
    const avisos = vendas.map((v) => v.aviso).filter(Boolean);
    const ok = await Swal.fire({
        icon: "question", title: vendas.length === 1 ? `Conciliar a devolução do ${nomeVenda(vendas[0])}?` : `Conciliar ${vendas.length} devoluções?`,
        confirmButtonText: "Conciliar", cancelButtonText: "Cancelar", showCancelButton: true, confirmButtonColor: "#1e1d3f",
        html: `<div class="text-left small">${linhas}
            <div class="d-flex justify-content-between border-top mt-1 pt-1"><span>Efeito no saldo da conta ${escapar(conta.apelido || "")}</span><strong>${moeda(creditos - debitos)}</strong></div>
            <p class="text-muted mt-2 mb-0">Os lançamentos entram na data de liberação, como no extrato ${plataforma(conta).do === "do Mercado Livre" ? "do Mercado Pago" : plataforma(conta).do}, e a venda fica ligada ao pedido do Maestria ERP. Nenhum título é baixado.</p>
            ${avisos.length ? `<div class="alert alert-warning py-2 mt-2 mb-0">${avisos.map(escapar).join("<br>")}</div>` : ""}</div>`,
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", url(conta, "/devolucao"), { vendas: vendas.map((v) => v.chave) });
    if (!r.ok) return avisarErro(r, "Nenhuma devolução foi conciliada");
    toastr.success(r.dados.message);
    ctx.limparSelecao();
    ctx.recarregar();
}

// ---------------------------------------------------------------- lançamento avulso

export const campo = (id, rotulo, obrigatorio = false, texto = "", codigo = "", tipo = "") => `
    <div class="form-group">
        <label for="${id}_texto" class="${obrigatorio ? "obrigatorio" : ""}">${rotulo}</label>
        <div class="input-group">
            <input type="hidden" id="${id}" value="${escapar(codigo)}">
            <input type="text" id="${id}_texto" class="form-control" readonly value="${escapar(texto)}" placeholder="Escolha…">
            <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" data-buscar="${id}" ${tipo ? `data-tipo="${tipo}"` : ""} aria-label="Buscar ${rotulo.toLowerCase()}"><i class="fas fa-search"></i></button></div>
        </div>
    </div>`;

const BUSCAS = {
    plano: { ...configBuscaPlanoFinanceiro(), texto: textoPlanoFinanceiro },
    centro: { ...configBuscaCentroCusto(), texto: textoCentroCusto },
    fornecedor: { ...configBuscaFornecedor({ titulo: "Fornecedor" }), texto: textoFornecedor },
    conta: {
        titulo: "Conta movimento", endpoint: "/contas_movimento/", placeholder: "Nome, banco ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: [r.banco, r.agencia, r.conta].filter(Boolean).join(" · "), detalhes: [{ icone: "fa-building", texto: `empresa ${r.filial}` }] }),
        texto: (r) => `${r.codigo} - ${r.nome}`,
    },
    tipo_pagamento: {
        titulo: "Tipo de pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
        item: (r) => ({ codigo: r.codigo, titulo: r.nome }), texto: (r) => `${r.codigo} - ${r.nome}`,
    },
};

/** Liga os botões de busca ([data-buscar="<prefixo>_<busca>"]) dentro do modal. */
export function ligarBuscas($m) {
    $m.on("click", "[data-buscar]", function () {
        const id = String($(this).data("buscar"));
        const qual = $(this).data("tipo") || Object.keys(BUSCAS).find((k) => id === k || id.endsWith(`_${k}`));
        if (!qual) return;
        const b = BUSCAS[qual];
        abrirBusca({
            ...b,
            aoSelecionar: (r) => { $m.find(`#${id}`).val(r.codigo); $m.find(`#${id}_texto`).val(b.texto(r)); },
            aoLimpar: () => { $m.find(`#${id}`).val(""); $m.find(`#${id}_texto`).val(""); },
            temValor: () => !!$m.find(`#${id}`).val(),
        });
    });
}

// Texto do campo como no restante das telas ("código - nome"), com os nomes que a API manda junto dos parâmetros
let nomesAtuais = {};
export const usarNomes = (nomes) => { nomesAtuais = nomes || {}; };
export const textoCodigo = (qual, codigo) => (Number(codigo) ? `${codigo} - ${(nomesAtuais[qual] || {})[codigo] || ""}`.replace(/ - $/, "") : "");

export async function lancarAvulso(ctx, chaves) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta || !chaves.length) return;
    const vendas = chaves.map((c) => ctx.venda(c)).filter((v) => v && v.liquido);
    if (!vendas.length) {
        const devolucoes = chaves.filter((c) => ((ctx.venda(c) || {}).acoes || []).includes("conciliar_devolucao"));
        if (devolucoes.length) return conciliarDevolucao(ctx, devolucoes);
        return Swal.fire({ icon: "info", title: "Nada a lançar", text: "O líquido das vendas escolhidas é zero: marque como tratada." });
    }
    const creditos = vendas.filter((v) => v.liquido > 0);
    const debitos = vendas.filter((v) => v.liquido < 0);
    const saque = debitos.length && debitos.every((v) => v.tipo === "saque");
    const misto = creditos.length > 0 && debitos.length > 0;
    const params = (ctx.estado.dados && ctx.estado.dados.parametros) || {};
    nomesAtuais = (ctx.estado.dados && ctx.estado.dados.nomes) || {};
    const tipoParam = (v) => (params[v.tipo] ? v.tipo : (["devolucao", "reclamacao", "chargeback", "frete_devolucao"].includes(v.tipo) ? "devolucao" : "outro"));
    const p = params[tipoParam(vendas[0])] || {};
    const lista = vendas.map((v) => `<div class="pd-linha"><span>${escapar(nomeVenda(v))} · ${dataBr(v.data)}</span><span class="${v.liquido < 0 ? "mkt-negativo" : ""}">${moeda(v.liquido)}</span></div>`).join("");
    const $m = janela("Lançamento avulso", `${vendas.length} movimento(s) · conta ${escapar(conta.apelido || conta.usuario_externo_id)}`, "modal-lg");
    $m.find(".modal-body").html(`<form onsubmit="return false">
        <div class="mb-3">${lista}</div>
        <p class="ajuda">${creditos.length ? `<strong>Crédito</strong>: entra na conta movimento com o plano e o centro de custo escolhidos. ` : ""}${debitos.length ? `<strong>Débito</strong>: vira título a pagar já pago ao fornecedor${saque ? " (ou, no saque, transferência para a conta do banco)" : ""}. ` : ""}A data é a da liberação.</p>
        ${misto ? `<div class="alert alert-info small py-2">Créditos e débitos juntos: cada movimento usa o plano, o centro de custo, o fornecedor e o tipo de pagamento dos <strong>parâmetros do seu tipo</strong> (Contas e parâmetros). Para escolher à mão, lance os créditos e os débitos separados.</div>` : ""}
        <div class="row ${misto ? "d-none" : ""}">
            <div class="col-md-6">${campo("av_plano", "Plano financeiro", true, textoCodigo("plano", p.plano), p.plano || "")}</div>
            <div class="col-md-6">${campo("av_centro", "Centro de custo", false, textoCodigo("centro", p.centro), p.centro || "")}</div>
            ${debitos.length ? `<div class="col-md-6">${campo("av_fornecedor", "Fornecedor", true, textoCodigo("fornecedor", p.fornecedor), p.fornecedor || "")}</div>
            <div class="col-md-6">${campo("av_tipo_pagamento", "Tipo de pagamento", true, textoCodigo("tipo_pagamento", p.tipo_pagamento), p.tipo_pagamento || "")}</div>` : ""}
            <div class="col-12"><div class="form-group"><label for="av_historico">Histórico</label><input type="text" id="av_historico" class="form-control" maxlength="120" placeholder="Vazio: o tipo e o pedido/referência do relatório"></div></div>
            ${saque ? `<div class="col-12"><div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="av_transferir" ${conta.conta_saque_id ? "checked" : ""}>
                <label class="custom-control-label" for="av_transferir">Lançar como transferência para a conta do saque (${conta.conta_saque_id ? `conta ${conta.conta_saque_id}` : "informe no cadastro da conta"})</label></div></div>` : ""}
        </div></form>`);
    $m.find(".modal-footer").html('<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button><button type="button" class="btn btn-primary" id="btnConfirmarAvulso"><i class="fas fa-check mr-1"></i>Lançar</button>');
    ligarBuscas($m);
    $m.on("click", "#btnConfirmarAvulso", async () => {
        const transferir = $m.find("#av_transferir").is(":checked");
        const faltam = [];
        if (misto) {
            const r = await api_requisicao("POST", url(conta, "/avulso"), { vendas: vendas.map((v) => v.chave), historico: $m.find("#av_historico").val().trim() });
            if (!r.ok) return avisarErro(r, "Nada foi lançado");
            $m.modal("hide");
            toastr.success(r.dados.message);
            ctx.limparSelecao();
            ctx.recarregar();
            return null;
        }
        if (!transferir || creditos.length) { if (!$m.find("#av_plano").val()) faltam.push("plano financeiro"); }
        if (debitos.length && !transferir) {
            if (!$m.find("#av_fornecedor").val()) faltam.push("fornecedor");
            if (!$m.find("#av_tipo_pagamento").val()) faltam.push("tipo de pagamento");
        }
        if (faltam.length) return Swal.fire({ icon: "warning", title: "Preencha os campos", text: `Falta: ${faltam.join(", ")}.` });
        const r = await api_requisicao("POST", url(conta, "/avulso"), {
            vendas: vendas.map((v) => v.chave), plano: $m.find("#av_plano").val(), centro: $m.find("#av_centro").val(), fornecedor: $m.find("#av_fornecedor").val(),
            tipo_pagamento: $m.find("#av_tipo_pagamento").val(), historico: $m.find("#av_historico").val().trim(), transferir,
        });
        if (!r.ok) return avisarErro(r, "Nada foi lançado");
        $m.modal("hide");
        toastr.success(r.dados.message);
        ctx.limparSelecao();
        ctx.recarregar();
        return null;
    });
}

// ---------------------------------------------------------------- decisões

export async function ignorar(ctx, chaves) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta || !chaves.length) return;
    const vendas = chaves.map((c) => ctx.venda(c)).filter(Boolean);
    const tratada = vendas.every((v) => ["DEVOLVIDA", "JA_BAIXADA"].includes(v.situacao));
    const r1 = await Swal.fire({
        icon: "question", title: tratada ? "Marcar como tratada" : `Ignorar ${vendas.length} venda(s)/movimento(s)`,
        html: `<p class="small text-left mb-2">${vendas.slice(0, 8).map((v) => escapar(nomeVenda(v))).join("<br>")}${vendas.length > 8 ? `<br>… e mais ${vendas.length - 8}` : ""}</p><p class="small text-left mb-0">Nada é lançado. Fica fora das pendências até você voltar a considerar.</p>`,
        input: "text", inputLabel: "Motivo", inputValue: tratada ? "Devolução tratada no Maestria ERP" : "", inputPlaceholder: "Ex.: baixada no desktop, devolução tratada no Maestria ERP",
        showCancelButton: true, confirmButtonText: tratada ? "Marcar" : "Ignorar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (String(v || "").trim().length < 3 ? "Informe o motivo." : undefined),
    });
    if (!r1.isConfirmed) return;
    const r = await api_requisicao("POST", url(conta, "/ignorar"), { vendas: vendas.map((v) => v.chave), motivo: r1.value });
    if (!r.ok) return avisarErro(r, "Não foi possível gravar");
    toastr.success(r.dados.message);
    ctx.limparSelecao();
    ctx.recarregar();
}

export async function voltar(ctx, chaves) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta) return;
    const r = await api_requisicao("POST", url(conta, "/ignorar"), { vendas: chaves, voltar: true });
    if (!r.ok) return avisarErro(r, "Não foi possível gravar");
    toastr.success("A venda voltou para as pendências.");
    ctx.recarregar();
}

export async function aceitarDiferenca(ctx, v, aceitar) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta) return;
    if (aceitar) {
        const ok = await Swal.fire({
            icon: "question", title: "Aceitar a diferença?", showCancelButton: true, confirmButtonText: "Aceitar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
            html: `<p class="small text-left mb-0">O título do ${escapar(nomeVenda(v))} será baixado pelo valor ${plataforma(conta).do} (${moeda(v.valor_titulo)}): a diferença de <strong>${moeda(Math.abs(v.diferenca))}</strong> entra como <strong>${v.diferenca > 0 ? "acréscimo" : "desconto"}</strong> no título. Depois, baixe a venda.</p>`,
        });
        if (!ok.isConfirmed) return;
    }
    const r = await api_requisicao("PUT", url(conta, "/diferenca"), { venda: v.chave, aceitar });
    if (!r.ok) return avisarErro(r, "Não foi possível gravar");
    toastr.success(r.dados.message);
    ctx.recarregar();
}

export async function vincular(ctx, v, remover = false) {
    if (semPermissao("processar")) return;
    const conta = contaOuAviso(ctx);
    if (!conta) return;
    const gravar = async (titulos) => {
        const r = await api_requisicao("PUT", url(conta, "/vinculo"), { venda: v.chave, titulos });
        if (!r.ok) { avisarErro(r, "Não foi possível vincular"); return false; }
        toastr.success(r.dados.message);
        ctx.recarregar();
        return true;
    };
    if (remover) return gravar([]);
    abrirBusca({
        titulo: `Títulos em aberto para o ${nomeVenda(v)} (${moeda(v.valor_titulo)})`,
        endpoint: url(conta, "/titulos"),
        placeholder: "Documento, cliente, valor ou código",
        item: (r) => ({
            codigo: r.codigo,
            titulo: `${r.documento || r.codigo} · ${moeda(r.valor)}`,
            subtitulo: r.cliente || "",
            detalhes: [{ icone: "fa-calendar", texto: `vence ${dataBr(r.vencimento)}` }, { icone: "fa-hashtag", texto: `parcela ${r.parcela || 1}` },
                ...(r.filial ? [{ icone: "fa-building", texto: `empresa ${r.filial}${r.empresa_nome ? ` - ${r.empresa_nome}` : ""}` }] : [])],
            selo: Math.abs(r.valor - v.valor_titulo) < 0.005 ? { texto: "mesmo valor", cor: "success" } : null,
        }),
        aoSelecionar: (r) => gravar([r.codigo]),
        multiplo: {
            rotulo: "Vincular os marcados",
            resumo: (marcados) => `${marcados.length} título(s) · ${moeda(marcados.reduce((s, x) => s + Number(x.valor || 0), 0))} de ${moeda(v.valor_titulo)}`,
            aoConfirmar: (marcados) => gravar(marcados.map((x) => x.codigo)),
        },
    });
    return null;
}

// ---------------------------------------------------------------- lotes e estorno

async function confirmarEstorno(ctx, conta, lote, venda = null) {
    if (semPermissao("estornar")) return false;
    const ok = await Swal.fire({
        icon: "warning", title: venda ? `Estornar o ${escapar(nomeVenda(venda))}?` : `Estornar o lote ${lote}?`,
        html: `<p class="small text-left mb-0">${venda ? "A baixa desta venda" : "Todas as baixas do lote"} serão desfeitas: os títulos voltam a ficar em aberto (com o desconto/acréscimo de antes), os títulos a pagar das tarifas e os lançamentos avulsos são excluídos e os movimentos voltam para as pendências. Tudo ou nada.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", url(conta, `/lotes/${lote}/estornar`), venda ? { venda: venda.chave } : {});
    if (!r.ok) { avisarErro(r, "Não foi possível estornar"); return false; }
    toastr.success(r.dados.message);
    ctx.recarregar();
    return true;
}

export async function estornarVenda(ctx, lote, v) {
    const conta = contaOuAviso(ctx);
    if (!conta) return;
    await confirmarEstorno(ctx, conta, lote, v);
}

const TIPOS_LANC = { BAIXA: "Baixa do título", TITULO_GERADO: "Título gerado (Full)", DESPESA: "Título a pagar já pago", RECEITA: "Crédito na conta", TRANSFERENCIA: "Transferência (saque)" };

export async function abrirLotes(ctx) {
    const conta = contaOuAviso(ctx);
    if (!conta) return;
    const $m = janela("Lotes da conciliação marketplace", `${escapar(conta.apelido || "")} · conta ${escapar(conta.usuario_externo_id)}`, "modal-xl");
    const carregarLista = async () => {
        const r = await api_requisicao("GET", url(conta, "/lotes"));
        if (!r.ok) return $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar.")}</div>`);
        const lotes = r.dados.data;
        if (!lotes.length) return $m.find(".modal-body").html('<p class="text-muted mb-0">Nenhum lote gravado pela web para esta conta.</p>');
        const aviso = avisoPermissao("estornar");
        $m.find(".modal-body").html(`<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr>
            <th>Lote</th><th>Processado</th><th class="text-right">Vendas</th><th class="text-right">Créditos</th><th class="text-right">Débitos</th><th class="text-right">Líquido</th><th>Situação</th><th></th></tr></thead><tbody>
            ${lotes.map((l) => `<tr><td class="grid-numero">${l.id}</td><td>${dataHoraBr(l.processado_em)}<div class="grid-subtitulo">${escapar(l.usuario || `usuário ${l.usuario_id}`)}</div></td>
                <td class="text-right">${l.vendas}</td><td class="text-right grid-numero">${valor(l.creditos)}</td><td class="text-right grid-numero">${valor(l.debitos)}</td><td class="text-right grid-numero"><strong>${valor(l.liquido)}</strong></td>
                <td>${l.estornado_em ? `<span class="badge badge-secondary">Estornado ${dataBr(l.estornado_em)}</span>` : Number(l.estornados) ? '<span class="badge badge-warning">Estornado em parte</span>' : '<span class="badge badge-success">Processado</span>'}</td>
                <td class="text-right text-nowrap"><button type="button" class="btn btn-sm btn-outline-secondary btn-lote-ver" data-lote="${l.id}">Ver</button>
                ${l.estornado_em ? "" : ` <button type="button" class="btn btn-sm btn-outline-danger btn-lote-estornar" data-lote="${l.id}" ${aviso ? `data-sem-permissao="${escapar(aviso)}"` : ""}>Estornar</button>`}</td></tr>`).join("")}
            </tbody></table></div><div id="detalhe_lote" class="mt-3"></div>`);
        return null;
    };
    $m.on("click", ".btn-lote-estornar", async function () {
        if (await confirmarEstorno(ctx, conta, Number($(this).data("lote")))) carregarLista();
    });
    $m.on("click", ".btn-lote-ver", async function () {
        const lote = Number($(this).data("lote"));
        const r = await api_requisicao("GET", url(conta, `/lotes/${lote}`));
        if (!r.ok) return avisarErro(r, "Não foi possível abrir o lote");
        const itens = r.dados.data.lancamentos;
        $m.find("#detalhe_lote").html(`<h6 class="mb-2">Lançamentos do lote ${lote}</h6><div class="table-responsive"><table class="table table-sm mb-0"><thead><tr>
            <th>Venda / movimento</th><th>Lançamento</th><th>Título</th><th>Lançamento na conta</th><th class="text-right">Valor</th><th>Situação</th></tr></thead><tbody>
            ${itens.map((x) => `<tr><td class="grid-numero">${escapar(/^M\d+$/.test(x.grupo) ? `movimento ${x.grupo.slice(1)}` : x.grupo)}</td><td>${TIPOS_LANC[x.tipo] || x.tipo}${x.despesa_tipo ? ` <small class="text-muted">(${escapar(x.despesa_tipo)})</small>` : ""}</td>
                <td>${x.receber ? `a receber ${x.receber}` : x.pagar ? `a pagar ${x.pagar}` : "—"}</td><td>${x.mv || "—"}</td><td class="text-right grid-numero">${valor(x.valor)}</td>
                <td>${x.estornado_em ? `estornado ${dataBr(x.estornado_em)}` : "ativo"}</td></tr>`).join("")}</tbody></table></div>${blocoHistorico({ endpoint: url(conta, `/lotes/${lote}/historico`) })}`);
        return null;
    });
    await carregarLista();
}
