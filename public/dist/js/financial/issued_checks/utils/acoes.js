import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, janela, tabela as tabelaHtml, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { campoBusca, ligarBuscas, valorCampo, BUSCAS } from "./campos.js";

/*
 * Menu "Mais ações" dos cheques emitidos (linha da grid, prévia e tela do cheque) com o menu de botão direito do
 * desktop: Descontar, Cancelar, Imprimir, Destino, Devolução e Reapresentação, mais Preencher/Alterar/Excluir.
 * Antes de abrir uma ação, o cheque é lido de novo (GET /cheque_emitido/:id): se a situação não permitir, aparece o
 * motivo (o mesmo que a API devolveria). Sem a permissão (data-aviso-<ação> na .tela) o item mostra o aviso.
 */

const ALINEAS_DEFINITIVAS = [12, 13, 14, 21, 22, 23, 24];
const hoje = () => new Date().toLocaleDateString("sv-SE");
let alineas = [];

/** Lista de alíneas (catálogo da API), carregada uma vez. */
async function carregarAlineas() {
    if (alineas.length) return alineas;
    const r = await api_requisicao("GET", "/cheque_emitido/filtros");
    alineas = r.ok ? r.dados.alineas || [] : [];
    return alineas;
}
const opcoesAlinea = (selecionada) => alineas.map((a) => `<option value="${a.codigo}"${Number(selecionada) === a.codigo ? " selected" : ""}>${String(a.codigo).padStart(2, "0")} - ${escapar(a.descricao)}</option>`).join("");

/** HTML dos itens do menu para um cheque (linha da API). */
export function menuAcoes(r) {
    const cheque = r.em_branco
        ? [["preencher", "fa-pen-alt", "Preencher este cheque"], ["ver", "fa-eye", "Ver folha"]]
        : [["ver", "fa-eye", "Ver cheque"], ["alterar", "fa-pen", "Alterar"]];
    const grupos = [
        ["Cheque", [...cheque, ["destino", "fa-route", "Destino (títulos pagos)"]]],
        ["Ocorrências", [
            ["descontar", "fa-hand-holding-usd", "Descontar..."],
            ["devolver", "fa-undo-alt", "Devolução..."],
            ["reapresentar", "fa-redo-alt", "Reapresentação..."],
            ["cancelar", "fa-ban", "Cancelar..."],
            ["imprimir", "fa-print", "Imprimir..."],
            ["excluir", "fa-trash-alt", "Excluir"],
        ]],
    ];
    if (r.fornecedor) grupos.push(["Fornecedor", [["fornecedor", "fa-truck", "Abrir cadastro do fornecedor"]]]);
    return itensMenu(grupos, { atributo: "acao-cheque", codigo: r.codigo });
}

async function lerCheque(codigo) {
    const r = await api_requisicao("GET", `/cheque_emitido/${codigo}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível consultar o cheque"); return null; }
    return r.dados;
}

/** Cheque com a ação permitida; senão mostra o motivo e devolve null. */
async function chequePara(codigo, acao, titulo) {
    const c = await lerCheque(codigo);
    if (!c) return null;
    const a = c.acoes && c.acoes[acao];
    if (a && !a.pode) {
        await Swal.fire({ icon: "info", title, text: a.motivo, confirmButtonColor: "#3d5170", confirmButtonText: "Entendi" });
        return null;
    }
    return c;
}

const cabecalhoCheque = (c) => `
    <div class="border rounded p-2 mb-3 bg-light">
        <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
            <div><b>Cheque nº ${escapar(c.numero)}</b> · ${escapar(c.conta_nome || `Conta ${c.conta}`)}</div>
            <div class="grid-numero">${c.valor ? moeda(c.valor) : "folha em branco"}</div>
        </div>
        <div class="grid-subtitulo">${escapar(c.favorecido || "")}${c.vencimento ? ` · vencimento ${dataBr(c.vencimento)}` : ""}${c.alinea ? ` · última alínea ${escapar(c.alinea_texto)}` : ""}</div>
    </div>`;

/** Janela de uma ação com o botão de confirmar no rodapé. Devolve o $modal. */
function janelaAcao(titulo, c, corpo, rotulo, classe = "btn-primary", aoMudar = () => {}) {
    const $m = janela(titulo, `Cheque nº ${escapar(c.numero)}`, "modal-lg");
    $m.find(".modal-body").html(cabecalhoCheque(c) + corpo);
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Cancelar</button>
        <button type="button" class="btn ${classe}" id="ac_confirmar">${rotulo}</button>`);
    ligarBuscas($m, aoMudar);
    return $m;
}

/** Campos obrigatórios vazios (data-obrigatorio="Rótulo", visíveis): marca e avisa. */
function pendentes($m) {
    $m.find(".is-invalid").removeClass("is-invalid");
    const faltam = [];
    $m.find("[data-obrigatorio]:visible").each(function () {
        const valor = $(this).val();
        if (!String(valor || "").trim() || ($(this).attr("type") === "number" && !(Number(valor) > 0))) { $(this).addClass("is-invalid"); faltam.push($(this).data("obrigatorio")); }
    });
    const lista = [...new Set(faltam)];
    if (lista.length) toastr["warning"](`Preencha: ${lista.join(", ")}.`);
    return lista.length > 0;
}

async function enviar($m, metodo, url, dados, rotulo) {
    const $b = $m.find("#ac_confirmar");
    const original = $b.html();
    $b.prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = await api_requisicao(metodo, url, dados);
    $b.prop("disabled", false).html(original);
    if (!r.ok) { avisarErroApi(r, `Não foi possível ${rotulo}`); return null; }
    $m.modal("hide");
    toastr["success"](r.dados.message || r.mensagem || "Gravado.", "Sucesso");
    return r.dados;
}

// ---------------------------------------------------------------- desconto

async function descontar(codigo, aoConcluir) {
    const c = await chequePara(codigo, "descontar", "Descontar cheque");
    if (!c) return;
    const $m = janelaAcao("Descontar cheque", c, `
        <p class="ajuda mt-0">A folha em branco foi usada para sacar ou transferir o valor: ele sai da conta do cheque e entra na conta de destino (ou em dinheiro no caixa aberto, se o destino for uma conta caixa).</p>
        ${campoBusca("ac_destino", "Conta de destino", { tipo: "conta", obrigatorio: true, params: { caixa: 1 }, ajuda: "Só as contas liberadas para você (Colaboradores &gt; Contas do colaborador)." })}
        <div class="form-row">
            <div class="form-group col-sm-4">
                <label class="obrigatorio" for="ac_valor">Valor (R$)</label>
                <input type="number" id="ac_valor" class="form-control text-right" min="0.01" step="0.01" inputmode="decimal" data-obrigatorio="Valor">
            </div>
            <div class="col-sm-8">${campoBusca("ac_centro", "Centro de custo", { tipo: "centro" })}</div>
        </div>
        <div class="form-group mb-0">
            <label for="ac_historico">Histórico</label>
            <input type="text" id="ac_historico" class="form-control" maxlength="250" value="Desconto Cta.Origem: ${escapar(c.conta)}">
        </div>`, '<i class="fas fa-hand-holding-usd mr-1"></i> Descontar', "btn-primary", (id, r) => {
        if (id === "ac_destino") $m.find("#ac_historico").val(`Desconto Cta.Origem: ${c.conta}${r ? `, Cta.Destino: ${r.codigo}` : ""}`);
    });
    $m.on("click", "#ac_confirmar", async () => {
        if (pendentes($m) || buscasPendentes($m, [["ac_destino", "Conta de destino"]])) return;
        const ok = await Swal.fire({ icon: "question", title: "Descontar este cheque?", html: `Saem <b>${moeda($m.find("#ac_valor").val())}</b> da conta ${escapar(c.conta_nome)} e entram em <b>${escapar($m.find("#ac_destino_texto").val())}</b>.`, showCancelButton: true, confirmButtonText: "Descontar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
        if (!ok.isConfirmed) return;
        const feito = await enviar($m, "POST", `/cheque_emitido/${c.codigo}/descontar`, {
            conta: valorCampo($m, "ac_destino"), valor: Number($m.find("#ac_valor").val()), centro: valorCampo($m, "ac_centro"), historico: $m.find("#ac_historico").val(),
        }, "descontar o cheque");
        if (feito) aoConcluir(feito);
    });
}

// ---------------------------------------------------------------- devolução / reapresentação

/**
 * Blocos da devolução: tarifa, pagamento substituto ao fornecedor e crédito ao cliente, conforme a origem do
 * cheque (opcoes_devolucao da API) e a alínea (as definitivas tornam o substituto obrigatório).
 */
function blocosSubstitutos(c) {
    const op = c.opcoes_devolucao || { pagamento: true, credito: true };
    const fornecedorFixo = Number(c.fornecedor) > 0;
    const clienteFixo = Number(c.cliente) > 0;
    return `
        <div class="custom-control custom-checkbox mb-2">
            <input type="checkbox" class="custom-control-input" id="ac_tem_tarifa"><label class="custom-control-label" for="ac_tem_tarifa">Lançar tarifa de devolução na conta</label>
        </div>
        <div class="border rounded p-2 mb-3 d-none" id="ac_bloco_tarifa">
            <div class="form-row">
                <div class="form-group col-sm-3"><label class="obrigatorio" for="ac_tarifa_valor">Tarifa (R$)</label><input type="number" id="ac_tarifa_valor" class="form-control text-right" min="0.01" step="0.01" data-obrigatorio="Valor da tarifa"></div>
                <div class="col-sm-5">${campoBusca("ac_tarifa_plano", "Plano financeiro da tarifa", { tipo: "plano", obrigatorio: true })}</div>
                <div class="col-sm-4">${campoBusca("ac_tarifa_centro", "Centro de custo", { tipo: "centro" })}</div>
            </div>
        </div>
        ${op.pagamento ? `
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="ac_tem_pagamento"><label class="custom-control-label" for="ac_tem_pagamento">Gerar pagamento substituto ao fornecedor (conta a pagar em aberto)</label>
            </div>
            <div class="border rounded p-2 mb-3 d-none" id="ac_bloco_pagamento">
                <div class="form-row">
                    <div class="col-sm-6">${campoBusca("ac_pg_fornecedor", "Fornecedor", { tipo: "fornecedor", obrigatorio: true, fixo: fornecedorFixo, valor: fornecedorFixo ? c.fornecedor : "", texto: fornecedorFixo ? `${c.fornecedor} - ${c.favorecido || ""}` : "" })}</div>
                    <div class="col-sm-6">${campoBusca("ac_pg_empresa", "Empresa", { tipo: "empresa", obrigatorio: true, valor: c.filial || "", texto: c.filial ? `${c.filial} - empresa da conta` : "" })}</div>
                    <div class="col-sm-4">${campoBusca("ac_pg_tipo", "Tipo de pagamento", { tipo: "tipo", obrigatorio: true })}</div>
                    <div class="col-sm-4">${campoBusca("ac_pg_plano", "Plano financeiro", { tipo: "plano", obrigatorio: true })}</div>
                    <div class="col-sm-4">${campoBusca("ac_pg_centro", "Centro de custo", { tipo: "centro" })}</div>
                </div>
                <div class="ajuda">O pagamento tem o valor do cheque, vence na data da devolução e leva o número do cheque como documento.</div>
            </div>` : ""}
        ${op.credito ? `
            <div class="custom-control custom-checkbox mb-2">
                <input type="checkbox" class="custom-control-input" id="ac_tem_credito"><label class="custom-control-label" for="ac_tem_credito">Gerar crédito ao cliente</label>
            </div>
            <div class="border rounded p-2 mb-2 d-none" id="ac_bloco_credito">
                ${campoBusca("ac_cr_cliente", "Cliente", { tipo: "cliente", obrigatorio: true, fixo: clienteFixo, valor: clienteFixo ? c.cliente : "", texto: clienteFixo ? `${c.cliente} - ${c.favorecido || ""}` : "" })}
                <div class="ajuda">O crédito tem o valor do cheque e entra no saldo de crédito do cliente.</div>
            </div>` : ""}
        <div class="alert alert-warning py-1 px-2 small d-none" id="ac_aviso_alinea"></div>`;
}

/** Liga os blocos (mostrar/esconder) e a regra da alínea definitiva. */
function ligarSubstitutos($m, c) {
    const op = c.opcoes_devolucao || {};
    const alternar = (id) => $m.find(`#ac_bloco_${id}`).toggleClass("d-none", !$m.find(`#ac_tem_${id}`).is(":checked"));
    $m.on("change", "#ac_tem_tarifa, #ac_tem_pagamento, #ac_tem_credito", function () { alternar(this.id.replace("ac_tem_", "")); });
    const aplicarAlinea = () => {
        const alinea = Number($m.find("#ac_alinea").val());
        const definitiva = ALINEAS_DEFINITIVAS.includes(alinea);
        const obrigatorio = definitiva && c.origem === "P" ? "pagamento" : definitiva && c.origem === "R" ? "credito" : "";
        ["pagamento", "credito"].forEach((k) => {
            const $chk = $m.find(`#ac_tem_${k}`);
            if (!$chk.length) return;
            if (k === obrigatorio) $chk.prop("checked", true).prop("disabled", true);
            else $chk.prop("disabled", false);
            alternar(k);
        });
        $m.find("#ac_aviso_alinea").toggleClass("d-none", !obrigatorio)
            .text(obrigatorio ? `Com a alínea ${alinea} o cheque não pode mais ser reapresentado: ${obrigatorio === "pagamento" ? "o pagamento substituto ao fornecedor é obrigatório" : "o crédito ao cliente é obrigatório"}.` : "");
    };
    $m.on("change", "#ac_alinea", aplicarAlinea);
    aplicarAlinea();
    return op;
}

function coletarSubstitutos($m) {
    const marcado = (k) => $m.find(`#ac_tem_${k}`).is(":checked");
    return {
        tarifa: marcado("tarifa") ? { valor: Number($m.find("#ac_tarifa_valor").val()), plano: valorCampo($m, "ac_tarifa_plano"), centro: valorCampo($m, "ac_tarifa_centro") } : null,
        pagamento: marcado("pagamento") ? { fornecedor: valorCampo($m, "ac_pg_fornecedor"), filial: valorCampo($m, "ac_pg_empresa"), tipo: valorCampo($m, "ac_pg_tipo"), plano: valorCampo($m, "ac_pg_plano"), centro: valorCampo($m, "ac_pg_centro") } : null,
        credito: marcado("credito") ? { cliente: valorCampo($m, "ac_cr_cliente") } : null,
    };
}

/** Campos de busca obrigatórios vazios dentro dos blocos visíveis. */
function buscasPendentes($m, ids) {
    const faltam = ids.filter(([id]) => $m.find(`#${id}_texto`).is(":visible") && !$m.find(`#${id}`).val());
    faltam.forEach(([id]) => $m.find(`#${id}_texto`).addClass("is-invalid"));
    if (faltam.length) toastr["warning"](`Preencha: ${faltam.map(([, r]) => r).join(", ")}.`);
    return faltam.length > 0;
}
const BUSCAS_SUBSTITUTOS = [["ac_tarifa_plano", "Plano da tarifa"], ["ac_pg_fornecedor", "Fornecedor"], ["ac_pg_empresa", "Empresa"], ["ac_pg_tipo", "Tipo de pagamento"], ["ac_pg_plano", "Plano do pagamento"], ["ac_cr_cliente", "Cliente"]];

async function devolver(codigo, aoConcluir) {
    const c = await chequePara(codigo, "devolver", "Devolução de cheque");
    if (!c) return;
    await carregarAlineas();
    const temLancamento = !!c.lancamento;
    const $m = janelaAcao("Devolução de cheque", c, `
        <div class="form-row">
            <div class="form-group col-sm-4"><label class="obrigatorio" for="ac_data">Data da devolução</label><input type="date" id="ac_data" class="form-control" value="${hoje()}" data-obrigatorio="Data da devolução"></div>
            <div class="form-group col-sm-8"><label class="obrigatorio" for="ac_alinea">Alínea</label><select id="ac_alinea" class="form-control">${opcoesAlinea(11)}</select></div>
        </div>
        ${c.conta ? `
            <div class="form-group mb-1"><label>O valor do cheque volta para a conta</label>
                <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="ac_lanc" id="ac_lanc_estornar" value="estornar" checked><label class="custom-control-label" for="ac_lanc_estornar">Lançar um estorno (crédito) na conta, com plano financeiro</label></div>
                <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="ac_lanc" id="ac_lanc_excluir" value="excluir" ${temLancamento ? "" : "disabled"}><label class="custom-control-label" for="ac_lanc_excluir">Excluir o lançamento de débito do cheque${temLancamento ? ` (nº ${escapar(c.lancamento.id)} de ${dataBr(c.lancamento.data)})` : " (o cheque não tem lançamento)"}</label></div>
            </div>
            <div id="ac_bloco_estorno">${campoBusca("ac_plano", "Plano financeiro do estorno", { tipo: "plano", obrigatorio: true, valor: temLancamento ? c.lancamento.plano || "" : "", texto: temLancamento && c.lancamento.plano ? `${c.lancamento.plano} - ${c.lancamento.plano_nome || ""}` : "" })}</div>` : ""}
        <hr class="my-2">
        ${blocosSubstitutos(c)}`, '<i class="fas fa-undo-alt mr-1"></i> Registrar devolução', "btn-danger");
    $m.on("change", "input[name=ac_lanc]", () => $m.find("#ac_bloco_estorno").toggleClass("d-none", $m.find("#ac_lanc_excluir").is(":checked")));
    ligarSubstitutos($m, c);
    $m.on("click", "#ac_confirmar", async () => {
        if (pendentes($m) || buscasPendentes($m, [["ac_plano", "Plano do estorno"], ...BUSCAS_SUBSTITUTOS])) return;
        const ok = await Swal.fire({ icon: "warning", title: "Registrar a devolução?", text: `O cheque nº ${c.numero} de ${moeda(c.valor)} fica como devolvido (ou substituído, com pagamento ou crédito).`, showCancelButton: true, confirmButtonText: "Registrar", cancelButtonText: "Voltar", confirmButtonColor: "#d33" });
        if (!ok.isConfirmed) return;
        const feito = await enviar($m, "POST", `/cheque_emitido/${c.codigo}/devolver`, {
            data: $m.find("#ac_data").val(), alinea: Number($m.find("#ac_alinea").val()),
            lancamento: $m.find("#ac_lanc_excluir").is(":checked") ? "excluir" : "estornar", plano: valorCampo($m, "ac_plano"),
            ...coletarSubstitutos($m),
        }, "registrar a devolução");
        if (feito) aoConcluir(feito);
    });
}

async function reapresentar(codigo, aoConcluir) {
    const c = await chequePara(codigo, "reapresentar", "Reapresentação de cheque");
    if (!c) return;
    await carregarAlineas();
    const $m = janelaAcao("Reapresentação de cheque", c, `
        <div class="form-row">
            <div class="form-group col-sm-4"><label class="obrigatorio" for="ac_data">Data</label><input type="date" id="ac_data" class="form-control" value="${hoje()}" data-obrigatorio="Data"></div>
            <div class="form-group col-sm-8"><label>O cheque reapresentado foi</label>
                <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="ac_acao" id="ac_acao_compensar" value="compensar" checked><label class="custom-control-label" for="ac_acao_compensar">Compensado: o valor é debitado de novo na conta e o cheque fica baixado</label></div>
                <div class="custom-control custom-radio"><input type="radio" class="custom-control-input" name="ac_acao" id="ac_acao_devolver" value="devolver"><label class="custom-control-label" for="ac_acao_devolver">Devolvido de novo</label></div>
            </div>
        </div>
        <div id="ac_bloco_compensar" class="form-row">
            <div class="col-sm-7">${campoBusca("ac_plano", "Plano financeiro do débito", { tipo: "plano", obrigatorio: true, valor: c.lancamento ? c.lancamento.plano || "" : "", texto: c.lancamento && c.lancamento.plano ? `${c.lancamento.plano} - ${c.lancamento.plano_nome || ""}` : "" })}</div>
            <div class="col-sm-5">${campoBusca("ac_centro", "Centro de custo", { tipo: "centro", valor: c.lancamento ? c.lancamento.centro || "" : "", texto: c.lancamento && c.lancamento.centro ? `${c.lancamento.centro} - ${c.lancamento.centro_nome || ""}` : "" })}</div>
        </div>
        <div id="ac_bloco_devolver" class="d-none">
            <div class="form-group"><label class="obrigatorio" for="ac_alinea">Alínea</label><select id="ac_alinea" class="form-control">${opcoesAlinea(12)}</select></div>
            ${blocosSubstitutos(c)}
        </div>`, '<i class="fas fa-redo-alt mr-1"></i> Registrar reapresentação');
    const devolvendo = () => $m.find("#ac_acao_devolver").is(":checked");
    $m.on("change", "input[name=ac_acao]", () => { $m.find("#ac_bloco_compensar").toggleClass("d-none", devolvendo()); $m.find("#ac_bloco_devolver").toggleClass("d-none", !devolvendo()); });
    ligarSubstitutos($m, c);
    $m.on("click", "#ac_confirmar", async () => {
        if (pendentes($m) || buscasPendentes($m, devolvendo() ? BUSCAS_SUBSTITUTOS : [["ac_plano", "Plano do débito"]])) return;
        const dados = devolvendo()
            ? { acao: "devolver", data: $m.find("#ac_data").val(), alinea: Number($m.find("#ac_alinea").val()), ...coletarSubstitutos($m) }
            : { acao: "compensar", data: $m.find("#ac_data").val(), plano: valorCampo($m, "ac_plano"), centro: valorCampo($m, "ac_centro") };
        const feito = await enviar($m, "POST", `/cheque_emitido/${c.codigo}/reapresentar`, dados, "registrar a reapresentação");
        if (feito) aoConcluir(feito);
    });
}

// ---------------------------------------------------------------- destino, cancelar, excluir, imprimir

async function destino(codigo) {
    const $m = janela("Destino do cheque", `Cheque ${escapar(codigo)}`, "modal-xl");
    const r = await api_requisicao("GET", `/cheque_emitido/${codigo}/destino`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o destino.")}</div>`);
        return;
    }
    const { cheque: c, data } = r.dados;
    $m.find("#titulo_acao_registro").next().text(`Cheque nº ${c.numero} · ${moeda(c.valor)}${c.favorecido ? ` · ${c.favorecido}` : ""}`);
    $m.find(".modal-body").html(tabelaHtml(
        [["Tipo"], ["Documento"], ["Fornecedor / cliente"], ["Vencimento"], ["Pago em"], ["Valor", true], [""]],
        data.map((d) => `<tr><td>${d.tipo === "P" ? "Pagamento" : "Recebimento"}</td><td>${escapar(d.documento || d.titulo)}</td><td>${escapar(d.pessoa)}</td>`
            + `<td>${dataBr(d.vencimento)}</td><td>${dataBr(d.data_pgto)}</td><td class="text-right">${moeda(d.valor_pago || d.valor)}</td>`
            + `<td class="text-right"><a class="btn btn-sm btn-light border" href="${base()}/financial/${d.tipo === "P" ? "payments" : "receipts"}/view/${escapar(d.titulo)}">Abrir</a></td></tr>`),
        "Este cheque não foi usado na baixa de nenhum título (cadastrado pelo Novo ou ainda em branco).",
    ));
}

/** Cancela os cheques (um ou vários, tudo ou nada). Devolve true quando gravou. */
export async function cancelar(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Cancelar cheque(s)",
        html: `Cancelar ${escapar(descricao)}? O cheque com valor tem o lançamento de débito excluído da conta (o saldo volta). Se algum não puder ser cancelado, nenhum é.`,
        showCancelButton: true, confirmButtonText: "Cancelar cheque(s)", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("POST", "/cheque_emitido/cancelar", { codigos: codigos.join(",") });
    if (!r.ok) { avisarBloqueados(r, "Nenhum cheque foi cancelado"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

/** Exclui os cheques (tudo ou nada). Devolve true quando gravou. */
export async function excluir(codigos, descricao) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir cheque(s)",
        html: `Excluir definitivamente ${escapar(descricao)}? O lançamento de débito do cheque com valor também é excluído da conta. Para guardar o registro, use Cancelar.`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#d33",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/cheque_emitido/${codigos.join(",")}`);
    if (!r.ok) { avisarBloqueados(r, "Nenhum cheque foi excluído"); return false; }
    toastr["success"](r.dados.message, "Sucesso");
    return true;
}

function avisarBloqueados(r, titulo) {
    if (r.status !== 409) return avisarErroApi(r, titulo);
    const itens = (r.dados && r.dados.erros) || [];
    return Swal.fire({
        icon: "warning", title: itens.length > 1 ? titulo : "Não foi possível",
        html: itens.length > 1 ? `<ul class="text-left small">${itens.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` : escapar(r.mensagem),
        confirmButtonColor: "#758da6", confirmButtonText: "Entendi",
    });
}

/**
 * Liga os cliques do menu. registro(codigo) devolve a linha da API (ou undefined fora da página); aoConcluir()
 * roda depois de gravar (recarregar a grid ou a tela).
 */
export function ligarAcoes({ registro = () => null, aoConcluir }) {
    $(document).on("click", "[data-acao-cheque]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-cheque");
        const codigo = String($(this).data("codigo"));
        const r = registro(codigo) || {};
        const url = (caminho) => { location.href = `${base()}/${caminho}`; };
        const rotulo = `o cheque nº ${r.numero || codigo}`;
        switch (acao) {
            case "ver": return url(`financial/issued_checks/view/${codigo}`);
            case "alterar": {
                const c = await chequePara(codigo, "alterar", "Alterar cheque");
                return c && url(`financial/issued_checks/edit/${codigo}`);
            }
            case "preencher": return url(`financial/issued_checks/create?folha=${codigo}`);
            case "fornecedor": return url(`general/providers/view/${r.fornecedor}`);
            case "destino": return destino(codigo);
            case "descontar": return descontar(codigo, aoConcluir);
            case "devolver": return devolver(codigo, aoConcluir);
            case "reapresentar": return reapresentar(codigo, aoConcluir);
            case "imprimir":
                return Swal.fire({ icon: "info", title: "Imprimir cheque", text: "A impressão de cheques usa o formulário e a impressora matricial configurados na conta (Contas movimento no SAX desktop). Imprima pelo SAX desktop.", confirmButtonColor: "#3d5170" });
            case "cancelar": {
                const c = await chequePara(codigo, "cancelar", "Cancelar cheque");
                if (c && (await cancelar([codigo], rotulo))) aoConcluir();
                return;
            }
            case "excluir": {
                const c = await chequePara(codigo, "excluir", "Excluir cheque");
                if (c && (await excluir([codigo], rotulo))) aoConcluir({ excluido: true });
                return;
            }
            default:
        }
    });
}

export { BUSCAS };
