import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarFornecedor } from "../../helpers/buscas/fornecedor.js";
import { perguntarLoteContabil } from "./lote_contabil.js";

/*
 * Baixa de títulos a pagar (Financeiro > Pagamentos), como a janela "Baixar pagamento" do SAX desktop (BAIXAR_PAGAR.pas),
 * sobre o serviço único da API (GET /baixa_titulos/preparar?tipo=P, POST /baixa_titulos e /baixa_titulos/estorno):
 *   - data do pagamento: com o caixa do usuário aberto, a data de abertura do caixa (travada); sem caixa, hoje, e outra data
 *     só com 115.14 - Alterar data na Baixa de Pagamento (sem ela o campo fica travado com o cadeado);
 *   - juros e multa sugeridos pelo tipo de pagamento (atraso até a data do pagamento), recalculados ao trocar a data;
 *     quando o tipo de pagamento tem plano próprio de juros, multa ou desconto, a API lança cada um à parte na conta;
 *   - "Já conciliar na conta" (padrão do parâmetro Conciliação na baixa), histórico padrão "… Tip.Pag: <tipo>" (com o
 *     parâmetro "Histórico original na baixa múltipla", cada título fica com o próprio histórico);
 *   - com o caixa aberto, o pagamento sai do dinheiro do caixa e é recusado quando passa do que há nele;
 *   - título gerado por agrupamento/desmembramento baixa junto, em proporção, os títulos originais (aviso na linha);
 *   - recibo ao concluir quando a empresa pede (Empresa > Parâmetros: recibo na baixa), com 115.12;
 *   - valor pago: menor que o total = baixa parcial (um título só; o restante vai para um título novo, com o rateio
 *     refeito, vencendo na data do pagamento ou no vencimento original, parâmetro ATUAL_DATA_PAGAR); maior = troco
 *     (devolvido pelo fornecedor) e/ou crédito do fornecedor; "Antecipar" (padrão do tipo de pagamento ou do título)
 *     lança o valor pago como crédito do fornecedor. A janela confirma antes, como o desktop ("baixa PARCIAL/SUPERIOR");
 *   - formas de pagamento, juntas na mesma baixa: dinheiro (do caixa ou da conta), crédito do fornecedor (o dos títulos
 *     ou, com o parâmetro "Usar crédito de outro cliente/fornecedor na baixa", outro), cheques emitidos (folha em branco
 *     do talão, que recebe valor e vencimento; sem caixa, o débito entra na conta do cheque no vencimento) e cheques
 *     recebidos em carteira repassados ao fornecedor. O dinheiro começa com o que falta para o total;
 *   - título ainda não aprovado para pagamento: sem 115.15, ao confirmar a janela pede o usuário e a senha de um supervisor,
 *     que libera a baixa (fica no log), como a tela "Informe o supervisor responsável" do desktop;
 *   - com a integração contábil ativa, depois da baixa pergunta se faz o lote contábil agora (lote_contabil.js).
 *
 *   abrirBaixaPagar({ codigos, aoConcluir })
 *   estornarBaixaPagar({ codigo, documento, aoConcluir })
 *
 * Sem permissão, nada some: o campo fica travado e o cadeado mostra o caminho da liberação (data-sem-permissao).
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const num = (v) => {
    if (typeof v === "number") return v;
    const t = String(v ?? "").trim();
    if (!t) return 0;
    return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0;
};
// Campos de valor em texto no formato brasileiro (1.441.883,52): o type="number" do navegador não mostra o separador de milhar.
const valorCampo = (v) => r2(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
$(document).off("blur.bxMoeda").on("blur.bxMoeda", "input[data-moeda]", function () {
    const t = String($(this).val()).trim();
    if (!t) return;
    const f = valorCampo(num(t));
    if (f !== t) $(this).val(f).trigger("input");
});
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900-01-01" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const TOL = 0.004;
const cadeado = (aviso) => (aviso ? `<button type="button" class="btn btn-link btn-sm p-0 ml-1 text-muted" data-sem-permissao="${esc(aviso)}" title="Sem permissão: clique para ver como liberar"><i class="fas fa-lock"></i></button>` : "");
const lista = (itens) => itens.join(", ").replace(/, ([^,]*)$/, " e $1");

const preparar = (codigos, data) => api_requisicao("GET", `/baixa_titulos/preparar?tipo=P&codigos=${encodeURIComponent(codigos.join(","))}${data ? `&data=${data}` : ""}`);

/** Janela de baixa de títulos a pagar. */
export async function abrirBaixaPagar({ codigos, aoConcluir }) {
    const codigosPedidos = [...new Set((codigos || []).map(String))].filter(Boolean);
    if (!codigosPedidos.length) return toastr["info"]("Selecione ao menos um título.");
    if (codigosPedidos.length > 100) return Swal.fire({ icon: "info", title: "Muitos títulos", text: "Baixe até 100 títulos por vez.", confirmButtonColor: "#3d5170" });
    Swal.fire({ title: "Preparando a baixa…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await preparar(codigosPedidos);
    Swal.close();
    if (!r.ok) return avisarErroApi(r, "Não foi possível preparar a baixa");
    const p = r.dados;
    const bloqueados = p.titulos.filter((t) => t.bloqueio);
    const titulos = p.titulos.filter((t) => !t.bloqueio);
    if (!titulos.length) return Swal.fire({ icon: "info", title: "Nada a baixar", html: bloqueados.map((t) => esc(t.bloqueio)).join("<br>"), confirmButtonColor: "#3d5170" });

    const perm = (c) => !!(p.permissoes[c] && p.permissoes[c].liberado);
    const aviso = (c) => (p.permissoes[c] && p.permissoes[c].aviso) || "";
    const noCaixa = p.destino.tipo === "caixa";
    const podeData = !noCaixa && perm("115.14");
    const historicoTravado = p.parametros.historico_original && titulos.length > 1;
    const fornecedores = [...new Set(titulos.map((t) => String(t.fornecedor)))];
    const estado = {
        titulos: titulos.map((t) => ({ ...t, ajusteJuros: false })), valorEditado: false, emitidos: [], recebidos: [],
        credito: p.fornecedor_unico ? { fornecedor: p.fornecedor_unico.codigo, nome: p.fornecedor_unico.nome, saldo: Number(p.fornecedor_unico.credito) || 0 } : null,
    };
    const creditoOutro = !!p.parametros.credito_outro_fornecedor;
    const antecipadoPadrao = titulos.some((t) => t.antecipado);
    const credForn = p.fornecedor_unico;
    const codigosAbertos = estado.titulos.map((t) => String(t.codigo));

    const separados = (t) => {
        const s = ["juros", "multa", "desconto"].filter((k) => t.separados && t.separados[k]);
        return s.length ? `<div class="small text-muted mt-1"><i class="fas fa-stream mr-1"></i>${lista(s.map((k) => k[0].toUpperCase() + k.slice(1)))} em lançamento à parte na conta (plano do tipo de pagamento).</div>` : "";
    };
    const linhaTitulo = (t, i) => {
        const campo = (nome, valor) => `<input type="text" data-moeda class="form-control form-control-sm text-right bx-ajuste" data-i="${i}" data-campo="${nome}" inputmode="decimal"
            value="${valorCampo(valor)}" aria-label="${nome} do título ${esc(t.codigo)}">`;
        return `<tr data-i="${i}">
            <td><div class="grid-titulo">${esc(t.fornecedor_nome || `Fornecedor ${t.fornecedor}`)}</div>
                <div class="grid-subtitulo">Título ${esc(t.codigo)}${t.documento ? ` · doc. ${esc(t.documento)}` : ""} · vence ${dataBr(t.vencimento) || "—"}<span class="bx-atraso">${t.dias_atraso > 0 ? ` · <span class="text-danger">${t.dias_atraso} dia(s) de atraso</span>` : ""}</span>${t.tipo_pagamento_nome ? ` · ${esc(t.tipo_pagamento_nome)}` : ""}</div>
                ${t.originadores && t.originadores.length ? `<div class="small text-info mt-1"><i class="fas fa-object-group mr-1"></i>Gerado por agrupamento/desmembramento: baixa também, proporcionalmente, ${t.originadores.length === 1 ? "o título original" : `os ${t.originadores.length} títulos originais`} ${t.originadores.map((o) => `${esc(o.documento || o.codigo)} (${moeda(o.valor)})`).join(", ")}.</div>` : ""}
                ${t.liberacao_supervisor ? '<div class="small text-warning mt-1"><i class="fas fa-user-shield mr-1"></i>Ainda não aprovado para pagamento: ao confirmar, um supervisor libera com usuário e senha (115.15 - Baixar pagamento sem aprovação).</div>' : ""}
                ${separados(t)}</td>
            <td class="text-right grid-numero text-nowrap">${moeda(t.valor)}</td>
            <td style="min-width:110px">${campo("desconto", t.desconto)}</td>
            <td style="min-width:110px">${campo("juros", t.juros)}</td>
            <td style="min-width:110px">${campo("multa", t.multa)}</td>
            <td class="text-right grid-numero font-weight-bold text-nowrap bx-devido"></td>
        </tr>`;
    };
    const opcoesContas = `<option value="">Escolha a conta</option>${(p.contas || []).map((c) => `<option value="${esc(c.codigo)}">${esc(c.codigo)} - ${esc(c.nome)}</option>`).join("")}`;
    const ajudaData = noCaixa
        ? '<p class="ajuda mt-1 mb-0">Com o caixa aberto, vale a data de abertura do caixa.</p>'
        : "";

    $("#modal-baixa-pagar").remove();
    $("body").append(`
    <div class="modal fade" id="modal-baixa-pagar" tabindex="-1" role="dialog" aria-labelledby="titulo_baixa_p" aria-hidden="true">
      <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <form class="modal-content" novalidate onsubmit="return false">
          <div class="modal-header">
            <div><h5 class="modal-title" id="titulo_baixa_p">Pagar títulos</h5>
              <div class="grid-subtitulo">${titulos.length} ${titulos.length === 1 ? "título" : "títulos"}${fornecedores.length === 1 ? ` · ${esc(titulos[0].fornecedor_nome)}` : " · vários fornecedores"}</div></div>
            <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
          </div>
          <div class="modal-body">
            ${noCaixa
                ? `<div class="alert alert-success d-flex align-items-start py-2" role="status"><i class="fas fa-cash-register fa-lg mr-2 mt-1"></i><div><b>Sai do caixa ${esc(p.destino.caixa_nome)} (aberto em ${dataBr(p.destino.data_abertura)})</b><div class="small">Dinheiro no caixa agora: <b>${moeda(p.destino.saldo_dinheiro)}</b>. O pagamento em dinheiro não pode passar desse valor.</div></div></div>`
                : '<div class="alert alert-info d-flex align-items-start py-2" role="status"><i class="fas fa-university fa-lg mr-2 mt-1"></i><div><b>Você não tem caixa aberto: o pagamento sai da conta escolhida.</b><div class="small">Pagamento por Pix ou transferência: escolha a conta de onde o dinheiro sai. Para pagar com o dinheiro do caixa, abra-o antes em Financeiro &gt; Movimento de caixa/balcão.</div></div></div>'}
            ${bloqueados.length ? `<div class="alert alert-warning small py-2">Ficaram de fora: ${bloqueados.map((t) => esc(t.bloqueio)).join(" ")}</div>` : ""}
            <div class="form-row">
              <div class="form-group col-6 col-lg-3">
                <label for="bxp_data" class="obrigatorio">Data do pagamento</label>
                <div class="d-flex align-items-center"><input type="date" id="bxp_data" class="form-control" value="${esc(p.data)}" ${podeData ? "" : "readonly"}>${noCaixa || podeData ? "" : cadeado(aviso("115.14"))}</div>
                ${ajudaData}
              </div>
              ${noCaixa ? "" : `<div class="form-group col-6 col-lg-4">
                <label for="bxp_conta" class="obrigatorio">Conta da baixa</label>
                <select id="bxp_conta" class="form-control">${opcoesContas}</select>
              </div>
              <div class="form-group col-12 col-lg-5 d-flex align-items-end">
                <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="bxp_conciliar" ${p.parametros.conciliacao_baixa ? "checked" : ""}>
                  <label class="custom-control-label" for="bxp_conciliar">Já conciliar na conta <span class="text-muted small">(na data do pagamento)</span></label></div>
              </div>`}
            </div>
            <div class="table-responsive">
              <table class="table table-sm grid-padrao mb-1" style="min-width:680px">
                <thead><tr><th>Fornecedor / título</th><th class="text-right">Valor</th><th>Desconto</th><th>Juros</th><th>Multa</th><th class="text-right">A pagar</th></tr></thead>
                <tbody>${estado.titulos.map(linhaTitulo).join("")}</tbody>
                <tfoot><tr><th colspan="5" class="text-right">Total a pagar</th><th class="text-right grid-numero" id="bxp_total"></th></tr></tfoot>
              </table>
            </div>
            <p class="ajuda mt-0">Juros e multa vêm do tipo de pagamento de cada título, pelo atraso até a data do pagamento.</p>
            <h6 class="mt-3 mb-2">Formas de pagamento</h6>
            <div class="form-row">
              <div class="form-group col-6 col-lg-3">
                <label for="bxp_valor">${noCaixa ? "Dinheiro" : "Dinheiro / transferência"}</label>
                <input type="text" data-moeda id="bxp_valor" class="form-control text-right" inputmode="decimal">
                <p class="ajuda mt-1 mb-0">${noCaixa ? "Sai do dinheiro do caixa." : "Sai da conta da baixa."} Começa com o que falta.</p>
              </div>
              <div class="form-group col-6 col-lg-3">
                <label for="bxp_troco">Troco</label>
                <input type="text" data-moeda id="bxp_troco" class="form-control text-right" inputmode="decimal" value="0,00">
                <p class="ajuda mt-1 mb-0">Devolvido pelo fornecedor, do dinheiro.</p>
              </div>
              <div class="form-group col-12 col-lg-6">
                <label for="bxp_credito">Crédito do fornecedor</label>
                <div class="input-group">
                  <input type="text" data-moeda id="bxp_credito" class="form-control text-right" inputmode="decimal" value="0,00">
                  <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary" id="bxp_credito_tudo" title="Usar o que falta, até o saldo">Usar</button>
                    ${creditoOutro ? '<button type="button" class="btn btn-outline-secondary" id="bxp_credito_outro" title="Usar o crédito de outro fornecedor"><i class="fas fa-exchange-alt"></i><span class="d-none d-md-inline ml-1">Outro fornecedor</span></button>' : ""}
                  </div>
                </div>
                <p class="ajuda mt-1 mb-0" id="bxp_credito_info"></p>
              </div>
            </div>
            <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
              <button type="button" class="btn btn-outline-secondary btn-sm" id="bxp_add_emitido"><i class="fas fa-money-check mr-1"></i>Cheque emitido</button>
              <button type="button" class="btn btn-outline-secondary btn-sm" id="bxp_add_recebido"><i class="fas fa-money-check-alt mr-1"></i>Cheques recebidos</button>
            </div>
            <ul id="bxp_cheques" class="list-group mb-2"></ul>
            <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="bxp_antecipar" ${antecipadoPadrao ? "checked" : ""}>
              <label class="custom-control-label" for="bxp_antecipar">Antecipar <span class="text-muted small">(o valor pago vira crédito do fornecedor)</span></label></div>
            <div id="bxp_resumo" class="small mb-1" role="status"></div>
            <div id="bxp_aviso_caixa" class="campo-alerta d-none" role="alert"></div>
            <div class="form-group mb-0 mt-2">
              <label for="bxp_historico">Histórico</label>
              <textarea id="bxp_historico" class="form-control" rows="2" maxlength="500" ${historicoTravado ? "readonly" : ""}>${esc(historicoTravado ? "" : p.historico)}</textarea>
              ${historicoTravado ? '<p class="ajuda mt-1 mb-0">Cada título fica com o próprio histórico (parâmetro "Histórico original na baixa de vários títulos").</p>' : '<p class="ajuda mt-1 mb-0">Já vem com o histórico do título e o tipo de pagamento; altere se precisar.</p>'}
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
            <button type="submit" class="btn btn-primary" id="bxp_confirmar"><i class="fas fa-check mr-1"></i>Pagar&nbsp;<span id="bxp_total_botao"></span></button>
          </div>
        </form>
      </div>
    </div>`);
    const $m = $("#modal-baixa-pagar");

    const devido = (t) => r2(Number(t.valor) - num(t.desconto) + num(t.juros) + num(t.multa));
    const fornecedorTexto = credForn ? `${credForn.nome || "do fornecedor"} (saldo atual ${moeda(credForn.credito)})` : "do fornecedor";
    // Valores da baixa (Totaliza do desktop): pago = valor entregue − troco; diferença para o total
    const soma = (l) => r2(l.reduce((s, x) => s + Number(x.valor || 0), 0));
    const calcular = () => {
        let total = 0;
        estado.titulos.forEach((t) => { total = r2(total + devido(t)); });
        const credito = r2(num($m.find("#bxp_credito").val()));
        const emitidos = soma(estado.emitidos);
        const recebidos = soma(estado.recebidos);
        const outras = r2(credito + emitidos + recebidos);
        if (!estado.valorEditado) $m.find("#bxp_valor").val(valorCampo(Math.max(0, r2(total - outras))));
        const dinheiro = r2(num($m.find("#bxp_valor").val()));
        const entregue = r2(dinheiro + outras);
        const troco = r2(num($m.find("#bxp_troco").val()));
        const pago = r2(entregue - troco);
        const sobra = r2(pago - total);
        // Valor a mais: primeiro deixa de usar o crédito do fornecedor (como o desktop); o que passar vira crédito novo
        const sobraPos = sobra > TOL ? sobra : 0;
        const creditoUsado = r2(Math.max(0, credito - sobraPos));
        const gerado = r2(Math.max(0, sobraPos - credito));
        return {
            total, dinheiro, credito, creditoUsado, emitidos, recebidos, entregue, troco, pago, sobra, parcial: sobra < -TOL, credito_gerado: gerado,
            antecipar: $m.find("#bxp_antecipar").is(":checked"),
        };
    };
    const desenharCheques = () => {
        const linhas = [
            ...estado.emitidos.map((c, i) => `<li class="list-group-item d-flex align-items-center py-2"><i class="fas fa-money-check text-muted mr-2"></i>
                <div class="flex-grow-1"><div class="grid-titulo">Cheque emitido ${esc(c.numero)} · ${moeda(c.valor)}</div>
                <div class="grid-subtitulo">${esc(c.conta_nome)} · vence ${dataBr(c.vencimento)}</div></div>
                <button type="button" class="btn btn-link text-danger p-1 bxp-tirar" data-lista="emitidos" data-i="${i}" aria-label="Tirar o cheque ${esc(c.numero)}"><i class="fas fa-times"></i></button></li>`),
            ...estado.recebidos.map((c, i) => `<li class="list-group-item d-flex align-items-center py-2"><i class="fas fa-money-check-alt text-muted mr-2"></i>
                <div class="flex-grow-1"><div class="grid-titulo">Cheque recebido ${esc(c.numero)} · ${moeda(c.valor)}</div>
                <div class="grid-subtitulo">${esc(c.emitente || c.cliente_nome || "")}${c.banco ? ` · banco ${esc(c.banco)}` : ""} · vence ${dataBr(c.vencimento)}</div></div>
                <button type="button" class="btn btn-link text-danger p-1 bxp-tirar" data-lista="recebidos" data-i="${i}" aria-label="Tirar o cheque ${esc(c.numero)}"><i class="fas fa-times"></i></button></li>`),
        ];
        $m.find("#bxp_cheques").html(linhas.join(""));
    };
    const infoCredito = () => {
        const cr = estado.credito;
        const $i = $m.find("#bxp_credito_info");
        if (!cr) {
            $m.find("#bxp_credito, #bxp_credito_tudo").prop("disabled", true);
            $i.html(creditoOutro ? "Títulos de vários fornecedores: escolha de qual fornecedor é o crédito." : "Com títulos de vários fornecedores, o crédito não é usado (parâmetro \"Usar crédito de outro cliente/fornecedor na baixa\").");
            return;
        }
        $m.find("#bxp_credito, #bxp_credito_tudo").prop("disabled", !(cr.saldo > 0));
        $i.html(`Saldo de ${esc(cr.nome || `fornecedor ${cr.fornecedor}`)}: <b>${moeda(cr.saldo)}</b>`);
    };
    const atualizar = () => {
        estado.titulos.forEach((t, i) => {
            const v = devido(t);
            $m.find(`tr[data-i="${i}"] .bx-devido`).text(moeda(v)).toggleClass("text-danger", v <= 0);
        });
        const c = calcular();
        $m.find("#bxp_total").text(moeda(c.total));
        $m.find("#bxp_total_botao").text(moeda(c.pago > 0 ? c.pago : c.total));
        const resumo = [];
        if (c.troco > 0 && c.pago < c.total - TOL) resumo.push('<span class="text-danger">O troco só existe quando o valor pago passa do total: zere o troco ou corrija o valor.</span>');
        else if (c.parcial) {
            resumo.push(estado.titulos.length > 1
                ? '<span class="text-danger">Baixa parcial só com um título: pague o total ou deixe um título só.</span>'
                : `<i class="fas fa-cut mr-1 text-info"></i><b>Baixa parcial:</b> o restante de <b>${moeda(-c.sobra)}</b> vai para um título novo, com vencimento ${p.parametros.atual_data_pagar ? "na data do pagamento" : "igual ao deste título"}.`);
        } else if (c.credito_gerado > 0) {
            resumo.push(c.antecipar
                ? '<span class="text-danger">Com "Antecipar", o valor pago já vira crédito do fornecedor: informe o valor a mais como troco.</span>'
                : fornecedores.length > 1
                    ? '<span class="text-danger">Pagamento a mais só com títulos de um fornecedor: informe o valor a mais como troco.</span>'
                    : `<i class="fas fa-hand-holding-usd mr-1 text-info"></i>O valor a mais, <b>${moeda(c.credito_gerado)}</b>, vira crédito ${esc(fornecedorTexto)}.`);
        }
        if (c.credito > 0 && c.creditoUsado < c.credito - TOL) resumo.push(`<i class="fas fa-info-circle mr-1 text-info"></i>Do crédito informado, só <b>${moeda(c.creditoUsado)}</b> é usado: o resto passaria do total.`);
        if (estado.credito && c.credito > estado.credito.saldo + TOL) resumo.push(`<span class="text-danger">O crédito informado passa do saldo do fornecedor (${moeda(estado.credito.saldo)}).</span>`);
        if (c.troco > c.dinheiro + TOL) resumo.push('<span class="text-danger">O troco sai do dinheiro: ele não pode passar do valor em dinheiro.</span>');
        const formas = [["dinheiro", c.dinheiro], ["crédito", c.credito], ["cheques emitidos", c.emitidos], ["cheques recebidos", c.recebidos]].filter((x) => x[1] > 0);
        resumo.unshift(`Total pago: <b>${moeda(c.pago)}</b>${formas.length > 1 ? ` <span class="text-muted">(${formas.map((x) => `${x[0]} ${moeda(x[1])}`).join(" + ")}${c.troco > 0 ? ` − troco ${moeda(c.troco)}` : ""})</span>` : ""} · ${Math.abs(c.sobra) <= TOL ? "sem diferença" : c.sobra < 0 ? `<span class="text-danger">falta ${moeda(-c.sobra)}</span>` : `sobra ${moeda(c.sobra)}`}`);
        if (c.antecipar && c.credito_gerado <= 0) resumo.push(`<i class="fas fa-forward mr-1 text-info"></i>Antecipar: <b>${moeda(c.pago)}</b> entra como crédito ${esc(fornecedorTexto)}.`);
        $m.find("#bxp_resumo").html(resumo.join("<br>"));
        const emDinheiro = r2(c.dinheiro - c.troco);
        const semSaldo = noCaixa && emDinheiro > r2(p.destino.saldo_dinheiro) + TOL;
        $m.find("#bxp_aviso_caixa").toggleClass("d-none", !semSaldo)
            .text(semSaldo ? `O caixa tem ${moeda(p.destino.saldo_dinheiro)} em dinheiro e o pagamento em dinheiro é de ${moeda(emDinheiro)}.` : "");
        return c;
    };
    $m.on("input", "#bxp_valor", () => { estado.valorEditado = true; atualizar(); });
    $m.on("input change", "#bxp_troco, #bxp_antecipar, #bxp_credito", () => atualizar());
    $m.on("click", ".bxp-tirar", function () {
        estado[$(this).data("lista")].splice(Number($(this).data("i")), 1);
        desenharCheques();
        atualizar();
    });
    // O que ainda falta pagar pelas outras formas (o dinheiro só conta quando o usuário o digitou)
    const falta = (semCredito = false) => {
        const c = calcular();
        return Math.max(0, r2(c.total - (semCredito ? 0 : c.credito) - c.emitidos - c.recebidos - (estado.valorEditado ? c.dinheiro : 0)));
    };
    $m.on("click", "#bxp_credito_tudo", () => {
        if (!estado.credito) return;
        $m.find("#bxp_credito").val(valorCampo(Math.min(estado.credito.saldo, falta(true))));
        atualizar();
    });
    $m.on("click", "#bxp_credito_outro", () => buscarFornecedor({
        titulo: "Crédito de qual fornecedor?",
        extras: (r) => [{ icone: "fa-hand-holding-usd", texto: r.credito !== undefined ? `Crédito ${moeda(r.credito)}` : "" }],
        aoSelecionar: async (r) => {
            const resp = await api_requisicao("GET", `/baixa_titulos/pagar/credito?fornecedor=${encodeURIComponent(r.codigo)}`);
            if (!resp.ok) return avisarErroApi(resp, "Não foi possível consultar o crédito");
            estado.credito = { fornecedor: resp.dados.codigo, nome: resp.dados.nome, saldo: Number(resp.dados.credito) || 0 };
            $m.find("#bxp_credito").val("0,00");
            infoCredito();
            atualizar();
        },
    }));
    // Cheque emitido: folha em branco do talão de uma conta (SaiCheques.pas), com valor e vencimento
    $m.on("click", "#bxp_add_emitido", async () => {
        const contas = await api_requisicao("GET", "/baixa_titulos/pagar/cheques?tipo=contas&limit=200");
        if (!contas.ok) return avisarErroApi(contas, "Não foi possível carregar as contas com talão");
        if (!(contas.dados.data || []).length) return Swal.fire({ icon: "info", title: "Sem talão", html: "Nenhuma conta liberada para você tem talão de cheques. Cadastre o talão em Financeiro &gt; Talões de cheques.", confirmButtonColor: "#3d5170" });
        const ultima = estado.emitidos.length ? estado.emitidos[estado.emitidos.length - 1].conta : "";
        const usadas = estado.emitidos.map((c) => String(c.folha));
        const r = await Swal.fire({
            title: "Cheque emitido",
            html: `<div class="text-left">
                <div class="form-group"><label for="bxe_conta" class="obrigatorio">Conta do talão</label>
                  <select id="bxe_conta" class="form-control"><option value="">Escolha a conta</option>${contas.dados.data.map((c) => `<option value="${esc(c.codigo)}" ${String(c.codigo) === String(ultima) ? "selected" : ""}>${esc(c.codigo)} - ${esc(c.nome)}</option>`).join("")}</select></div>
                <div class="form-group"><label for="bxe_folha" class="obrigatorio">Número do cheque (folha em branco)</label><select id="bxe_folha" class="form-control"><option value="">Escolha a conta antes</option></select></div>
                <div class="form-row"><div class="form-group col-6"><label for="bxe_valor" class="obrigatorio">Valor</label><input type="text" data-moeda inputmode="decimal" id="bxe_valor" class="form-control text-right" value="${valorCampo(falta())}"></div>
                <div class="form-group col-6"><label for="bxe_venc" class="obrigatorio">Vencimento</label><input type="date" id="bxe_venc" class="form-control" value="${esc($m.find("#bxp_data").val())}"></div></div>
                <p class="ajuda mb-0">${noCaixa ? "O cheque sai do caixa como cheque emitido." : "O débito entra na conta do cheque na data do vencimento, sem conciliar."}</p></div>`,
            showCancelButton: true, confirmButtonText: "Incluir", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170", focusConfirm: false,
            didOpen: () => {
                const carregar = async () => {
                    const conta = $("#bxe_conta").val();
                    $("#bxe_folha").html('<option value="">Carregando…</option>');
                    if (!conta) return $("#bxe_folha").html('<option value="">Escolha a conta antes</option>');
                    const f = await api_requisicao("GET", `/baixa_titulos/pagar/cheques?tipo=folhas&conta=${encodeURIComponent(conta)}`);
                    const livres = f.ok ? (f.dados.data || []).filter((x) => !usadas.includes(String(x.codigo))) : [];
                    $("#bxe_folha").html(livres.length ? livres.map((x) => `<option value="${esc(x.codigo)}" data-numero="${esc(x.numero)}">${esc(x.numero)}</option>`).join("") : '<option value="">Nenhuma folha em branco nesta conta</option>');
                };
                $("#bxe_conta").on("change", carregar);
                carregar();
            },
            preConfirm: () => {
                const x = { conta: $("#bxe_conta").val(), conta_nome: $("#bxe_conta option:selected").text(), folha: $("#bxe_folha").val(), numero: $("#bxe_folha option:selected").data("numero"), valor: r2(num($("#bxe_valor").val())), vencimento: $("#bxe_venc").val() };
                const faltam = [!x.conta && "conta", !x.folha && "número do cheque", !(x.valor > 0) && "valor", !x.vencimento && "vencimento"].filter(Boolean);
                if (faltam.length) { Swal.showValidationMessage(`Informe: ${faltam.join(", ")}.`); return false; }
                return x;
            },
        });
        if (!r.isConfirmed) return;
        estado.emitidos.push({ ...r.value, numero: String(r.value.numero || "") });
        desenharCheques();
        atualizar();
    });
    // Cheques recebidos em carteira repassados ao fornecedor (CHEQUESDEP.pas)
    $m.on("click", "#bxp_add_recebido", () => abrirBusca({
        titulo: "Cheques recebidos em carteira",
        endpoint: "/baixa_titulos/pagar/cheques",
        params: { tipo: "recebidos" },
        placeholder: "Número, emitente, banco ou cliente",
        item: (c) => ({
            codigo: c.codigo, titulo: `Cheque ${c.numero} · ${moeda(c.valor)}`, subtitulo: c.emitente || c.cliente_nome || "",
            detalhes: [{ icone: "fa-calendar", texto: `vence ${dataBr(c.vencimento)}` }, { icone: "fa-university", texto: c.banco ? `banco ${c.banco} ag. ${c.agencia}` : "" }, { icone: "fa-user", texto: c.cliente_nome || "" }],
            selo: estado.recebidos.some((x) => String(x.codigo) === String(c.codigo)) ? { texto: "Já incluído", cor: "info" } : null,
        }),
        aoSelecionar: (c) => {
            if (!estado.recebidos.some((x) => String(x.codigo) === String(c.codigo))) estado.recebidos.push(c);
            desenharCheques();
            atualizar();
        },
        multiplo: {
            resumo: (marcados) => `${marcados.length} marcado(s) · ${moeda(soma(marcados))}`,
            rotulo: "Usar os marcados",
            aoConfirmar: (marcados) => {
                for (const c of marcados) if (!estado.recebidos.some((x) => String(x.codigo) === String(c.codigo))) estado.recebidos.push(c);
                desenharCheques();
                atualizar();
                return true;
            },
        },
    }));

    $m.on("input", ".bx-ajuste", function () {
        const t = estado.titulos[Number($(this).data("i"))];
        t[$(this).data("campo")] = r2(num($(this).val()));
        if ($(this).data("campo") !== "desconto") t.ajusteJuros = true;
        atualizar();
    });
    // Nova data: juros e multa sugeridos de novo (menos nos títulos em que o usuário mudou os valores)
    $m.on("change", "#bxp_data", async () => {
        const data = $m.find("#bxp_data").val();
        if (!data) return;
        const novo = await preparar(codigosAbertos, data);
        if (!novo.ok) return;
        estado.titulos.forEach((t, i) => {
            const n = novo.dados.titulos.find((x) => String(x.codigo) === String(t.codigo));
            if (!n || t.ajusteJuros) return;
            t.juros = n.juros; t.multa = n.multa; t.dias_atraso = n.dias_atraso;
            const $l = $m.find(`tr[data-i="${i}"]`);
            $l.find('[data-campo="juros"]').val(valorCampo(n.juros));
            $l.find('[data-campo="multa"]').val(valorCampo(n.multa));
            $l.find(".bx-atraso").html(n.dias_atraso > 0 ? ` · <span class="text-danger">${n.dias_atraso} dia(s) de atraso</span>` : "");
        });
        atualizar();
    });

    $m.find("form").on("submit", async (e) => {
        e.preventDefault();
        const c = atualizar();
        const total = c.total;
        const faltam = [];
        if (!$m.find("#bxp_data").val()) faltam.push(["#bxp_data", "data do pagamento"]);
        if (!noCaixa && !$m.find("#bxp_conta").val()) faltam.push(["#bxp_conta", "conta da baixa"]);
        $m.find(".is-invalid").removeClass("is-invalid");
        faltam.forEach(([sel]) => $m.find(sel).addClass("is-invalid"));
        const problemas = [];
        if (faltam.length) problemas.push(`Faltam: <b>${faltam.map((f) => f[1]).join(", ")}</b>.`);
        if (estado.titulos.some((t) => devido(t) <= 0)) problemas.push("Há título com valor a pagar zerado ou negativo (desconto maior que o valor).");
        if (!(c.entregue > 0)) { problemas.push("Informe o valor pago em alguma forma (dinheiro, crédito ou cheques)."); faltam.push(["#bxp_valor", "valor pago"]); }
        else if (!(c.pago > 0)) problemas.push("O troco não pode ser igual ou maior que o valor pago.");
        if (c.troco > 0 && c.pago < total - TOL) problemas.push(`O troco só existe quando o valor pago passa do total (${moeda(total)}): zere o troco ou corrija o valor.`);
        else if (c.parcial && estado.titulos.length > 1) problemas.push("Baixa parcial só com um título: pague o total ou deixe um título só.");
        if (c.credito_gerado > 0 && c.antecipar) problemas.push('Com "Antecipar", o valor pago já vira crédito do fornecedor: informe o valor a mais como troco.');
        else if (c.credito_gerado > 0 && fornecedores.length > 1) problemas.push("Pagamento a mais só com títulos de um fornecedor: informe o valor a mais como troco.");
        if (c.troco > c.dinheiro + TOL) problemas.push("O troco sai do dinheiro: ele não pode passar do valor em dinheiro.");
        if (c.credito > 0 && !estado.credito) problemas.push("Escolha de qual fornecedor é o crédito.");
        else if (c.credito > 0 && c.credito > estado.credito.saldo + TOL) problemas.push(`O crédito informado passa do saldo do fornecedor (${moeda(estado.credito.saldo)}).`);
        if (noCaixa && r2(c.dinheiro - c.troco) > r2(p.destino.saldo_dinheiro) + TOL) problemas.push(`Saldo em dinheiro insuficiente no caixa: há ${moeda(p.destino.saldo_dinheiro)} e o pagamento em dinheiro é de ${moeda(r2(c.dinheiro - c.troco))}.`);
        if (problemas.length) {
            await Swal.fire({ icon: "warning", title: "Revise a baixa", html: problemas.join("<br>"), confirmButtonColor: "#3d5170" });
            if (faltam.length) $m.find(faltam[0][0]).trigger("focus");
            return;
        }
        // Como o desktop: "Você confirma a baixa PARCIAL/SUPERIOR deste documento?"
        if (c.parcial || c.credito_gerado > 0) {
            const q = await Swal.fire({
                icon: "question", title: c.parcial ? "Confirmar baixa parcial?" : "Confirmar pagamento a mais?",
                html: c.parcial
                    ? `Paga <b>${moeda(c.pago)}</b> de ${moeda(total)}. O restante de <b>${moeda(-c.sobra)}</b> vai para um título novo${p.parametros.atual_data_pagar ? ", vencendo na data do pagamento" : ", com o vencimento deste título"}.`
                    : `Paga <b>${moeda(c.pago)}</b> por ${moeda(total)}. A diferença de <b>${moeda(c.credito_gerado)}</b> vira crédito ${esc(fornecedorTexto)}.`,
                showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Voltar", confirmButtonColor: "#3d5170",
            });
            if (!q.isConfirmed) return;
        }
        const corpo = {
            tipo: "P", data: $m.find("#bxp_data").val(), especie: "D",
            historico: historicoTravado ? "" : String($m.find("#bxp_historico").val() || "").trim(),
            titulos: estado.titulos.map((t) => ({ codigo: String(t.codigo), desconto: r2(t.desconto), juros: r2(t.juros), multa: r2(t.multa) })),
            troco: c.troco, antecipar: c.antecipar, parcial: c.parcial, superior: c.credito_gerado > 0,
            formas: {
                dinheiro: c.dinheiro,
                credito: { valor: c.credito, fornecedor: c.credito > 0 && estado.credito ? String(estado.credito.fornecedor) : "" },
                cheques_emitidos: estado.emitidos.map((x) => ({ folha: Number(x.folha), valor: x.valor, vencimento: x.vencimento })),
                cheques_recebidos: estado.recebidos.map((x) => Number(x.codigo)),
            },
        };
        if (!noCaixa) { corpo.conta = Number($m.find("#bxp_conta").val()); corpo.conciliar = $m.find("#bxp_conciliar").is(":checked"); }
        // Sem 115.15: um supervisor libera os títulos ainda não aprovados (PAGAR.pas + Responsavel.pas)
        const naoAprovados = estado.titulos.filter((t) => t.liberacao_supervisor);
        if (naoAprovados.length) {
            const lib = await pedirLiberacao(naoAprovados);
            if (!lib) return;
            corpo.liberacao = lib;
        }
        const $b = $m.find("#bxp_confirmar").prop("disabled", true);
        const resp = await api_requisicao("POST", "/baixa_titulos", corpo);
        $b.prop("disabled", false);
        if (!resp.ok) return avisarErroApi(resp, "Não foi possível baixar");
        $m.modal("hide");
        const d = resp.dados;
        const detalhes = [];
        const originais = (d.titulos || []).reduce((s, t) => s + ((t.originadores || []).length), 0);
        if (originais) detalhes.push(`${originais} título(s) original(is) do agrupamento baixado(s)`);
        const separadosFeitos = (d.titulos || []).reduce((s, t) => s + ((t.lancamentos_separados || []).length), 0);
        if (separadosFeitos) detalhes.push(`${separadosFeitos} lançamento(s) de juros, multa ou desconto à parte`);
        const restante = (d.titulos || []).find((t) => t.restante);
        if (restante) detalhes.push(`título novo ${esc(restante.restante.codigo)} com o restante de ${moeda(restante.restante.valor)}, vence em ${dataBr(restante.restante.vencimento)}`);
        if (d.troco > 0) detalhes.push(`troco de ${moeda(d.troco)}`);
        if (d.credito_usado > 0) detalhes.push(`crédito do fornecedor usado: ${moeda(d.credito_usado)}`);
        if ((d.cheques_emitidos || []).length) detalhes.push(`cheque(s) emitido(s) ${d.cheques_emitidos.map((x) => esc(x.numero)).join(", ")}`);
        if ((d.cheques_recebidos || []).length) detalhes.push(`${d.cheques_recebidos.length} cheque(s) recebido(s) repassado(s)`);
        if (d.liberado_por) detalhes.push(`liberado pelo supervisor ${esc(d.liberado_por.nome)}`);
        const html = `${esc(d.message)}<br><small class="text-muted">Total: ${moeda(total)} · pago: ${moeda(d.pago ?? c.pago)}${detalhes.length ? ` · ${detalhes.join(" · ")}` : ""}</small>`;
        if (aoConcluir) aoConcluir(d);
        // Integração contábil: "Deseja fazer o lançamento na contabilidade neste momento?" (BAIXAR_PAGAR.pas)
        if (d.contabil && d.contabil.integrar) await perguntarLoteContabil(d.contabil);
        if (!p.parametros.recibo_baixa) return Swal.fire({ icon: "success", title: "Baixa feita", html, confirmButtonColor: "#3d5170" });
        // Empresa com "recibo na baixa": pergunta, como o desktop (Deseja emitir um recibo agora?)
        const q = await Swal.fire({
            icon: "success", title: "Baixa feita", html: `${html}<p class="mt-3 mb-0">Deseja emitir ${d.titulos.length > 1 ? "os recibos" : "um recibo"} agora?</p>`,
            showCancelButton: true, confirmButtonText: "Emitir recibo", cancelButtonText: "Agora não", confirmButtonColor: "#3d5170",
        });
        if (!q.isConfirmed) return;
        if (!perm("115.12")) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso("115.12"), confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        const { recibo } = await import("../payments/utils/acoes.js");
        for (const t of d.titulos) await recibo({ codigo: t.codigo, valor_pago: t.valor_pago });
    });

    $m.on("hidden.bs.modal", () => $m.remove());
    $m.on("shown.bs.modal", () => $m.find(noCaixa ? ".bx-ajuste:first" : "#bxp_conta").trigger("focus"));
    infoCredito();
    atualizar();
    $m.modal("show");
}

/** Estorno da baixa de um título a pagar: mostra antes os títulos originais do agrupamento e o crédito que são desfeitos. */
export async function estornarBaixaPagar({ codigo, documento, aoConcluir }) {
    const previa = await api_requisicao("POST", "/baixa_titulos/estorno", { tipo: "P", codigo: String(codigo), simular: true });
    if (!previa.ok) return avisarErroApi(previa, "Não é possível estornar esta baixa");
    const o = previa.dados.originadores || [];
    const creditos = previa.dados.creditos || [];
    const antecipado = Number(previa.dados.antecipado) || 0;
    const itens = [];
    if (o.length) itens.push(`${o.length === 1 ? "O título original" : `Os ${o.length} títulos originais`} do agrupamento/desmembramento também voltam a ficar em aberto: ${o.map((x) => `${esc(x.documento || x.codigo)} (${moeda(x.valor)})`).join(", ")}`);
    if (creditos.length) itens.push(`O crédito do fornecedor gerado pelo valor pago a mais (${moeda(creditos.reduce((s, x) => s + Number(x.valor || 0), 0))}) é desfeito.`);
    if (antecipado > 0) itens.push(`Pagamento antecipado: entra no crédito do fornecedor um débito "Estorno de crédito" de ${moeda(antecipado)}.`);
    const usados = previa.dados.creditos_usados || [];
    if (usados.length) itens.push(`O crédito do fornecedor usado no pagamento (${moeda(usados.reduce((s, x) => s + Number(x.valor || 0), 0))}) volta para o saldo dele.`);
    const cheques = previa.dados.cheques || [];
    const emit = cheques.filter((x) => x.tipo === "emitido");
    const receb = cheques.filter((x) => x.tipo === "recebido");
    if (emit.length) itens.push(`${emit.length === 1 ? "A folha do cheque emitido" : "As folhas dos cheques emitidos"} ${emit.map((x) => `${esc(x.numero)} (${moeda(x.valor)})`).join(", ")} ${emit.length === 1 ? "volta" : "voltam"} a ficar em branco no talão.`);
    if (receb.length) itens.push(`${receb.length === 1 ? "O cheque recebido" : "Os cheques recebidos"} ${receb.map((x) => `${esc(x.numero)} (${moeda(x.valor)})`).join(", ")} ${receb.length === 1 ? "volta" : "voltam"} para a carteira.`);
    if (cheques.length) itens.push("Numa baixa de vários títulos, os cheques e o crédito só são desfeitos quando o último título da baixa é estornado.");
    const lotes = previa.dados.lotes_contabeis || [];
    const encerrado = lotes.find((l) => l.encerrado);
    if (encerrado) return Swal.fire({ icon: "error", title: "Estorno bloqueado", html: `A baixa tem o lote contábil ${esc(encerrado.id)} encerrado (ou numa competência encerrada): ela não pode ser estornada.`, confirmButtonColor: "#3d5170" });
    if (lotes.length) itens.push(`${lotes.length === 1 ? "O lote contábil" : "Os lotes contábeis"} ${lotes.map((l) => `${esc(l.id)} (${moeda(l.total)})`).join(", ")} da baixa ${lotes.length === 1 ? "é excluído" : "são excluídos"}.`);
    const c = await Swal.fire({
        icon: "warning", title: "Estornar a baixa?",
        html: `<p class="mb-2">Título ${esc(codigo)}${documento ? ` · doc. ${esc(documento)}` : ""}</p>
            <p class="small text-muted mb-1">O título volta a ficar em aberto e os lançamentos da baixa são excluídos do caixa ou da conta em que entraram.</p>
            ${itens.length ? `<ul class="small text-left mb-0">${itens.map((x) => `<li>${x}</li>`).join("")}</ul>` : ""}
            <p class="small text-muted mt-2 mb-0">Numa baixa parcial, o título com o restante continua em aberto, como no SAX desktop.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar baixa", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", "/baixa_titulos/estorno", { tipo: "P", codigo: String(codigo) });
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar a baixa");
    toastr["success"](r.dados.message);
    if (aoConcluir) aoConcluir(r.dados);
}

/** Usuário e senha do supervisor que libera títulos ainda não aprovados (Responsavel.pas). Devolve { usuario, senha } ou null. */
async function pedirLiberacao(titulos) {
    const r = await Swal.fire({
        title: "Liberação do supervisor",
        html: `<p class="small text-left">Você não tem a permissão para baixar pagamentos sem aprovação (115.15). ${titulos.length === 1 ? `O título ${esc(titulos[0].documento || titulos[0].codigo)} ainda não foi aprovado` : `${titulos.length} títulos ainda não foram aprovados`}: um supervisor pode liberar a baixa agora. A liberação fica registrada no log.</p>
            <div class="text-left"><div class="form-group"><label for="lib_usuario" class="obrigatorio">Usuário do supervisor</label><input type="text" id="lib_usuario" class="form-control" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
            <div class="form-group mb-0"><label for="lib_senha" class="obrigatorio">Senha</label><input type="password" id="lib_senha" class="form-control" autocomplete="new-password"></div></div>`,
        showCancelButton: true, confirmButtonText: "Liberar e pagar", cancelButtonText: "Cancelar", confirmButtonColor: "#3d5170", focusConfirm: false,
        didOpen: () => $("#lib_usuario").trigger("focus"),
        preConfirm: () => {
            const usuario = String($("#lib_usuario").val() || "").trim();
            const senha = String($("#lib_senha").val() || "");
            if (!usuario || !senha) { Swal.showValidationMessage("Informe o usuário e a senha do supervisor."); return false; }
            return { usuario, senha };
        },
    });
    return r.isConfirmed ? r.value : null;
}
