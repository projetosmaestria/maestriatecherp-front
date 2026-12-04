import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBaixaReceber, estornarBaixaReceber } from "./receber.js";

/*
 * Baixa de títulos pelo Maestria ERP (Recebimentos e Pagamentos), sobre o serviço único da API (POST /baixa_titulos e
 * /baixa_titulos/estorno). Recebimentos (tipo "R") usam a janela de receber.js, com todas as espécies (dinheiro, Pix,
 * cheque, cartão e crédito do cliente), troco, baixa parcial e a mais. Pagamentos (tipo "P"): só dinheiro e sem baixa
 * parcial (o valor pago é sempre o total: valor − desconto + juros + multa + acréscimo). Com o caixa do usuário aberto
 * (Movimento de caixa/balcão), a baixa entra no caixa; sem caixa aberto, na conta escolhida (GET /baixa_titulos/destino).
 *
 *   abrirBaixa({ tipo: "R" | "P", codigos: [..], aoConcluir })
 *   estornarBaixa({ tipo, codigo, documento, aoConcluir })
 */

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const dataBr = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || "")) && String(d) > "1900-01-01" ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const baixado = (t) => Number(t.valor_pago) > 0 || !!dataBr(t.data_pagamento);
const LIMITE = 100;

const NOMES = {
    R: { rota: "/contas_receber/", pessoa: "Cliente", titulo: "Receber títulos", verbo: "Receber", singular: "recebimento" },
    P: { rota: "/contas_pagar/", pessoa: "Fornecedor", titulo: "Pagar títulos", verbo: "Pagar", singular: "pagamento" },
};

function pessoa(tipo, t) {
    if (tipo === "R") return (t.cliente && (t.cliente.nome || t.cliente.codigo)) || t.cliente_nome || "";
    return t.fornecedor_nome || (t.fornecedor && (t.fornecedor.nome_fantasia || t.fornecedor.razao_social)) || t.fornecedor_razao_social || "";
}

let contasCache = null;
async function contas() {
    if (!contasCache) {
        const q = new URLSearchParams({ ativa: "S", tipo_conta__nin: "C,T", limit: -1, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) });
        const r = await api_requisicao("GET", `/contas_movimento/?${q}`);
        contasCache = r.ok && r.dados && Array.isArray(r.dados.data) ? r.dados.data.filter((c) => c.tipo_conta !== "C") : [];
    }
    return contasCache;
}

function linhaTitulo(tipo, t) {
    const temMulta = t.multa !== undefined;
    const campo = (nome, valor, rotulo) => `<input type="number" class="form-control form-control-sm text-right bx-ajuste" data-campo="${nome}" min="0" step="0.01" inputmode="decimal" value="${r2(valor).toFixed(2)}" aria-label="${rotulo} do título ${esc(t.codigo)}">`;
    return `<tr data-codigo="${esc(t.codigo)}" data-valor="${r2(t.valor)}" data-acrescimo="${r2(t.acrescimo)}" data-tem-multa="${temMulta ? 1 : 0}">
        <td><div class="grid-titulo">${esc(pessoa(tipo, t) || `${NOMES[tipo].pessoa} não informado`)}</div>
            <div class="grid-subtitulo">Título ${esc(t.codigo)}${t.documento ? ` · doc. ${esc(t.documento)}` : ""} · vence ${dataBr(t.vencimento) || "—"}</div></td>
        <td class="text-right grid-numero text-nowrap">${moeda(t.valor)}${Number(t.acrescimo) ? `<div class="grid-subtitulo">+ acréscimo ${moeda(t.acrescimo)}</div>` : ""}</td>
        <td style="min-width:96px">${campo("desconto", t.desconto, "Desconto")}</td>
        <td style="min-width:96px">${campo("juros", t.juros, "Juros")}</td>
        <td style="min-width:96px">${temMulta ? campo("multa", t.multa, "Multa") : '<span class="grid-subtitulo">—</span>'}</td>
        <td class="text-right grid-numero font-weight-bold text-nowrap bx-pago"></td>
    </tr>`;
}

function recalcular($m) {
    let total = 0;
    let invalido = false;
    $m.find("tbody tr[data-codigo]").each(function () {
        const $l = $(this);
        const v = (c) => Number($l.find(`[data-campo="${c}"]`).val()) || 0;
        const pago = r2(Number($l.data("valor")) - v("desconto") + v("juros") + v("multa") + Number($l.data("acrescimo")));
        $l.find(".bx-pago").text(moeda(pago)).toggleClass("text-danger", pago <= 0);
        if (pago <= 0) invalido = true;
        total += pago;
    });
    $m.find("#bx_total").text(moeda(total));
    return { total: r2(total), invalido };
}

/** Modal de baixa de um ou mais títulos (a receber "R" ou a pagar "P"). */
export async function abrirBaixa({ tipo, codigos, aoConcluir }) {
    if (tipo === "R") return abrirBaixaReceber({ codigos, aoConcluir });
    const n = NOMES[tipo];
    const lista = [...new Set((codigos || []).map(String))].filter(Boolean);
    if (!lista.length) return toastr["info"]("Selecione ao menos um título.");
    if (lista.length > LIMITE) return Swal.fire({ icon: "info", title: "Muitos títulos", text: `Baixe até ${LIMITE} títulos por vez.`, confirmButtonColor: "#3d5170" });

    Swal.fire({ title: "Preparando a baixa…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const [destino, ...titulos] = await Promise.all([
        api_requisicao("GET", "/baixa_titulos/destino"),
        ...lista.map((c) => api_requisicao("GET", `${n.rota}${encodeURIComponent(c)}`)),
    ]);
    Swal.close();
    if (!destino.ok) return avisarErroApi(destino, "Não foi possível verificar o seu caixa");
    const falha = titulos.find((r) => !r.ok);
    if (falha) return avisarErroApi(falha, "Não foi possível carregar os títulos");
    const dados = titulos.map((r) => r.dados);
    const jaBaixados = dados.filter(baixado);
    const abertos = dados.filter((t) => !baixado(t));
    if (!abertos.length) return Swal.fire({ icon: "info", title: "Nada a baixar", text: lista.length === 1 ? "Este título já está baixado." : "Os títulos escolhidos já estão baixados.", confirmButtonColor: "#3d5170" });

    const d = destino.dados;
    const noCaixa = d.tipo === "caixa";
    const listaContas = await contas();
    const opcoesContas = `<option value="">Escolha a conta</option>${listaContas.map((c) => `<option value="${esc(c.codigo)}">${esc(c.codigo)} - ${esc(c.nome)}</option>`).join("")}`;

    $("#modal-baixa-titulos").remove();
    $("body").append(`
        <div class="modal fade" id="modal-baixa-titulos" tabindex="-1" role="dialog" aria-labelledby="titulo_baixa" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
                <form class="modal-content" novalidate onsubmit="return false">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="titulo_baixa">${n.titulo}</h5>
                        <div class="grid-subtitulo">${abertos.length} ${abertos.length === 1 ? "título" : "títulos"} · baixa total, em dinheiro${tipo === "R" ? " ou Pix" : ""}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        ${noCaixa
                            ? `<div class="alert alert-success d-flex align-items-start" role="status"><i class="fas fa-cash-register fa-lg mr-2 mt-1"></i><div><b>Vai para o caixa ${esc(d.caixa_nome)} (aberto)</b><div class="small">${esc(d.mensagem)}</div></div></div>`
                            : `<div class="alert alert-info d-flex align-items-start" role="status"><i class="fas fa-university fa-lg mr-2 mt-1"></i><div><b>Você não tem caixa aberto: a baixa vai para a conta escolhida abaixo.</b><div class="small">Para receber ou pagar pelo caixa, abra-o antes em Financeiro &gt; Movimento de caixa/balcão.</div></div></div>`}
                        ${jaBaixados.length ? `<div class="alert alert-warning small">${jaBaixados.length === 1 ? "O título" : "Os títulos"} ${jaBaixados.map((t) => esc(t.codigo)).join(", ")} já ${jaBaixados.length === 1 ? "está baixado e ficou" : "estão baixados e ficaram"} de fora.</div>` : ""}
                        <div class="table-responsive">
                            <table class="table table-sm grid-padrao mb-2" style="min-width:640px">
                                <thead><tr><th>${n.pessoa} / título</th><th class="text-right">Valor</th><th>Desconto</th><th>Juros</th><th>Multa</th><th class="text-right">Valor pago</th></tr></thead>
                                <tbody>${abertos.map((t) => linhaTitulo(tipo, t)).join("")}</tbody>
                                <tfoot><tr><th colspan="5" class="text-right">Total a ${tipo === "R" ? "receber" : "pagar"}</th><th class="text-right grid-numero" id="bx_total"></th></tr></tfoot>
                            </table>
                        </div>
                        <p class="ajuda mt-0">Sem baixa parcial: o valor pago é sempre o total do título. Para baixar só uma parte, ou com cheque, cartão ou crédito, use o SAX desktop.</p>
                        <div class="form-row">
                            <div class="form-group col-sm-6 col-lg-3">
                                <label for="bx_data" class="obrigatorio">Data do ${n.singular}</label>
                                <input type="date" id="bx_data" class="form-control" value="${hoje()}">
                            </div>
                            <div class="form-group col-sm-6 col-lg-3">
                                <label for="bx_especie" class="obrigatorio">Espécie</label>
                                <select id="bx_especie" class="form-control">
                                    <option value="D" selected>Dinheiro</option>
                                    ${tipo === "R" ? '<option value="X">Pix</option>' : ""}
                                </select>
                            </div>
                            ${noCaixa ? "" : `<div class="form-group col-sm-6 col-lg-3 bx-conta">
                                <label for="bx_conta" class="obrigatorio">Conta da baixa</label>
                                <select id="bx_conta" class="form-control">${opcoesContas}</select>
                            </div>`}
                            ${tipo === "R" ? `<div class="form-group col-sm-6 col-lg-3 bx-pix d-none">
                                <label for="bx_conta_pix" class="obrigatorio">Conta que recebe o Pix</label>
                                <select id="bx_conta_pix" class="form-control">${opcoesContas}</select>
                            </div>` : ""}
                        </div>
                        ${tipo === "P" ? '<p class="ajuda mt-0">Pagamento por Pix ou transferência: sem caixa aberto, escolha a conta de onde o dinheiro sai. Com o caixa aberto, o pagamento sai do dinheiro do caixa.</p>' : ""}
                        <div class="form-group mb-0">
                            <label for="bx_historico">Histórico</label>
                            <textarea id="bx_historico" class="form-control" rows="2" maxlength="500" placeholder="Opcional: complementa o histórico padrão da baixa"></textarea>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Cancelar</button>
                        <button type="submit" class="btn btn-primary" id="bx_confirmar"><i class="fas fa-check mr-1"></i>${n.verbo}&nbsp;<span id="bx_total_botao"></span></button>
                    </div>
                </form>
            </div>
        </div>`);
    const $m = $("#modal-baixa-titulos");
    const atualizar = () => { const { total } = recalcular($m); $m.find("#bx_total_botao").text(moeda(total)); };
    atualizar();
    $m.on("input", ".bx-ajuste", atualizar);
    $m.on("change", "#bx_especie", () => {
        const pix = $m.find("#bx_especie").val() === "X";
        $m.find(".bx-pix").toggleClass("d-none", !pix);
        // Pix sem caixa aberto: a própria conta do Pix recebe a baixa
        $m.find(".bx-conta").toggleClass("d-none", pix);
    });
    $m.on("hidden.bs.modal", () => $m.remove());
    $m.on("shown.bs.modal", () => $m.find("#bx_data").trigger("focus"));

    $m.find("form").on("submit", async (e) => {
        e.preventDefault();
        const { total, invalido } = recalcular($m);
        const especie = $m.find("#bx_especie").val();
        const faltam = [];
        if (!$m.find("#bx_data").val()) faltam.push(["#bx_data", "Data"]);
        if (!noCaixa && especie === "D" && !$m.find("#bx_conta").val()) faltam.push(["#bx_conta", "Conta da baixa"]);
        if (especie === "X" && !$m.find("#bx_conta_pix").val()) faltam.push(["#bx_conta_pix", "Conta que recebe o Pix"]);
        $m.find(".is-invalid").removeClass("is-invalid");
        faltam.forEach(([sel]) => $m.find(sel).addClass("is-invalid"));
        if (faltam.length || invalido) {
            await Swal.fire({ icon: "warning", title: "Revise a baixa", html: [faltam.length ? `Faltam: <b>${faltam.map((f) => f[1]).join(", ")}</b>.` : "", invalido ? "Há título com valor pago zerado ou negativo (desconto maior que o valor)." : ""].filter(Boolean).join("<br>"), confirmButtonColor: "#3d5170" });
            if (faltam.length) $m.find(faltam[0][0]).trigger("focus");
            return;
        }
        const corpo = {
            tipo, data: $m.find("#bx_data").val(), especie, historico: String($m.find("#bx_historico").val() || "").trim(),
            titulos: $m.find("tbody tr[data-codigo]").map(function () {
                const $l = $(this);
                const v = (c) => r2($l.find(`[data-campo="${c}"]`).val());
                const t = { codigo: String($l.data("codigo")), desconto: v("desconto"), juros: v("juros") };
                if (String($l.data("tem-multa")) === "1") {
                    t.multa = v("multa");
                    t.valor_pago = r2(Number($l.data("valor")) - t.desconto + t.juros + t.multa + Number($l.data("acrescimo")));
                }
                return t;
            }).get(),
        };
        if (!noCaixa && especie === "D") corpo.conta = Number($m.find("#bx_conta").val());
        if (especie === "X") corpo.conta_pix = Number($m.find("#bx_conta_pix").val());
        const $b = $m.find("#bx_confirmar").prop("disabled", true);
        const r = await api_requisicao("POST", "/baixa_titulos", corpo);
        $b.prop("disabled", false);
        if (!r.ok) return avisarErroApi(r, "Não foi possível baixar");
        $m.modal("hide");
        Swal.fire({ icon: "success", title: "Baixa feita", html: `${esc(r.dados.message)}<br><small class="text-muted">Total: ${moeda(total)}</small>`, confirmButtonColor: "#3d5170" });
        if (aoConcluir) aoConcluir(r.dados);
    });
    $m.modal("show");
}

/** Estorno da baixa de um título: ele volta a ficar em aberto e o lançamento sai do caixa ou da conta. */
export async function estornarBaixa({ tipo, codigo, documento, aoConcluir }) {
    if (tipo === "R") return estornarBaixaReceber({ codigo, documento, aoConcluir });
    const c = await Swal.fire({
        icon: "warning", title: "Estornar a baixa?",
        html: `<p class="mb-2">Título ${esc(codigo)}${documento ? ` · doc. ${esc(documento)}` : ""}</p><p class="small text-muted mb-0">O título volta a ficar em aberto e o lançamento da baixa é excluído do caixa (ou da conta) em que entrou.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar baixa", cancelButtonText: "Cancelar", confirmButtonColor: "#b42318",
    });
    if (!c.isConfirmed) return;
    const r = await api_requisicao("POST", "/baixa_titulos/estorno", { tipo, codigo: String(codigo) });
    if (!r.ok) return avisarErroApi(r, "Não foi possível estornar a baixa");
    toastr["success"](r.dados.message);
    if (aoConcluir) aoConcluir(r.dados);
}

/**
 * Liga os botões/itens com data-baixar-titulo="R|P" (data-codigo) e data-estornar-baixa="R|P" (data-codigo,
 * data-documento). Sem a permissão, o item usa data-sem-permissao (aviso do template) e não chega aqui.
 */
export function ligarBaixaTitulos({ aoConcluir } = {}) {
    if (window.__baixaTitulosLigada) return;
    window.__baixaTitulosLigada = true;
    $(document).on("click", "[data-baixar-titulo]", function (e) {
        e.preventDefault();
        abrirBaixa({ tipo: String($(this).data("baixar-titulo")), codigos: [String($(this).data("codigo"))], aoConcluir });
    });
    $(document).on("click", "[data-estornar-baixa]", function (e) {
        e.preventDefault();
        estornarBaixa({ tipo: String($(this).data("estornar-baixa")), codigo: $(this).data("codigo"), documento: $(this).data("documento"), aoConcluir });
    });
}
