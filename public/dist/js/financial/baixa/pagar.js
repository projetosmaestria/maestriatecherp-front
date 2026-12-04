import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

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
 *     lança o valor pago como crédito do fornecedor. A janela confirma antes, como o desktop ("baixa PARCIAL/SUPERIOR").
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
    const estado = { titulos: titulos.map((t) => ({ ...t, ajusteJuros: false })), valorEditado: false };
    const antecipadoPadrao = titulos.some((t) => t.antecipado);
    const credForn = p.fornecedor_unico;
    const codigosAbertos = estado.titulos.map((t) => String(t.codigo));

    const separados = (t) => {
        const s = ["juros", "multa", "desconto"].filter((k) => t.separados && t.separados[k]);
        return s.length ? `<div class="small text-muted mt-1"><i class="fas fa-stream mr-1"></i>${lista(s.map((k) => k[0].toUpperCase() + k.slice(1)))} em lançamento à parte na conta (plano do tipo de pagamento).</div>` : "";
    };
    const linhaTitulo = (t, i) => {
        const campo = (nome, valor) => `<input type="number" class="form-control form-control-sm text-right bx-ajuste" data-i="${i}" data-campo="${nome}" min="0" step="0.01" inputmode="decimal"
            value="${r2(valor).toFixed(2)}" aria-label="${nome} do título ${esc(t.codigo)}">`;
        return `<tr data-i="${i}">
            <td><div class="grid-titulo">${esc(t.fornecedor_nome || `Fornecedor ${t.fornecedor}`)}</div>
                <div class="grid-subtitulo">Título ${esc(t.codigo)}${t.documento ? ` · doc. ${esc(t.documento)}` : ""} · vence ${dataBr(t.vencimento) || "—"}<span class="bx-atraso">${t.dias_atraso > 0 ? ` · <span class="text-danger">${t.dias_atraso} dia(s) de atraso</span>` : ""}</span>${t.tipo_pagamento_nome ? ` · ${esc(t.tipo_pagamento_nome)}` : ""}</div>
                ${t.originadores && t.originadores.length ? `<div class="small text-info mt-1"><i class="fas fa-object-group mr-1"></i>Gerado por agrupamento/desmembramento: baixa também, proporcionalmente, ${t.originadores.length === 1 ? "o título original" : `os ${t.originadores.length} títulos originais`} ${t.originadores.map((o) => `${esc(o.documento || o.codigo)} (${moeda(o.valor)})`).join(", ")}.</div>` : ""}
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
              <div class="grid-subtitulo">${titulos.length} ${titulos.length === 1 ? "título" : "títulos"}${fornecedores.length === 1 ? ` · ${esc(titulos[0].fornecedor_nome)}` : " · vários fornecedores"} · em dinheiro</div></div>
            <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
          </div>
          <div class="modal-body">
            ${noCaixa
                ? `<div class="alert alert-success d-flex align-items-start py-2" role="status"><i class="fas fa-cash-register fa-lg mr-2 mt-1"></i><div><b>Sai do caixa ${esc(p.destino.caixa_nome)} (aberto em ${dataBr(p.destino.data_abertura)})</b><div class="small">Dinheiro no caixa agora: <b>${moeda(p.destino.saldo_dinheiro)}</b>. O pagamento não pode passar desse valor.</div></div></div>`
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
            <p class="ajuda mt-0">Juros e multa vêm do tipo de pagamento de cada título, pelo atraso até a data do pagamento. Pagamento com cheque ou com o crédito do fornecedor ainda é feito no SAX desktop.</p>
            <div class="form-row mt-2">
              <div class="form-group col-6 col-lg-3">
                <label for="bxp_valor" class="obrigatorio">Valor pago</label>
                <input type="number" id="bxp_valor" class="form-control text-right" min="0.01" step="0.01" inputmode="decimal">
              </div>
              <div class="form-group col-6 col-lg-3">
                <label for="bxp_troco">Troco</label>
                <input type="number" id="bxp_troco" class="form-control text-right" min="0" step="0.01" inputmode="decimal" value="0.00">
                <p class="ajuda mt-1 mb-0">Devolvido pelo fornecedor.</p>
              </div>
              <div class="form-group col-12 col-lg-6 d-flex align-items-end">
                <div class="custom-control custom-checkbox mb-2"><input type="checkbox" class="custom-control-input" id="bxp_antecipar" ${antecipadoPadrao ? "checked" : ""}>
                  <label class="custom-control-label" for="bxp_antecipar">Antecipar <span class="text-muted small">(o valor pago vira crédito do fornecedor)</span></label></div>
              </div>
            </div>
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
    const calcular = () => {
        let total = 0;
        estado.titulos.forEach((t) => { total = r2(total + devido(t)); });
        if (!estado.valorEditado) $m.find("#bxp_valor").val(total.toFixed(2));
        const entregue = r2(num($m.find("#bxp_valor").val()));
        const troco = r2(num($m.find("#bxp_troco").val()));
        const pago = r2(entregue - troco);
        const sobra = r2(pago - total);
        return { total, entregue, troco, pago, sobra, parcial: sobra < -TOL, credito: sobra > TOL ? sobra : 0, antecipar: $m.find("#bxp_antecipar").is(":checked") };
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
        } else if (c.credito > 0) {
            resumo.push(c.antecipar
                ? '<span class="text-danger">Com "Antecipar", o valor pago já vira crédito do fornecedor: informe o valor a mais como troco.</span>'
                : fornecedores.length > 1
                    ? '<span class="text-danger">Pagamento a mais só com títulos de um fornecedor: informe o valor a mais como troco.</span>'
                    : `<i class="fas fa-hand-holding-usd mr-1 text-info"></i>O valor a mais, <b>${moeda(c.credito)}</b>, vira crédito ${esc(fornecedorTexto)}.`);
        }
        if (c.antecipar && c.credito <= 0) resumo.push(`<i class="fas fa-forward mr-1 text-info"></i>Antecipar: <b>${moeda(c.pago)}</b> entra como crédito ${esc(fornecedorTexto)}.`);
        $m.find("#bxp_resumo").html(resumo.join("<br>"));
        const semSaldo = noCaixa && c.pago > r2(p.destino.saldo_dinheiro) + TOL;
        $m.find("#bxp_aviso_caixa").toggleClass("d-none", !semSaldo)
            .text(semSaldo ? `O caixa tem ${moeda(p.destino.saldo_dinheiro)} em dinheiro e o pagamento é de ${moeda(c.pago)}.` : "");
        return c;
    };
    $m.on("input", "#bxp_valor", () => { estado.valorEditado = true; atualizar(); });
    $m.on("input change", "#bxp_troco, #bxp_antecipar", () => atualizar());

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
            $l.find('[data-campo="juros"]').val(r2(n.juros).toFixed(2));
            $l.find('[data-campo="multa"]').val(r2(n.multa).toFixed(2));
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
        if (!(c.entregue > 0)) { problemas.push("Informe o valor pago."); faltam.push(["#bxp_valor", "valor pago"]); }
        else if (!(c.pago > 0)) problemas.push("O troco não pode ser igual ou maior que o valor pago.");
        if (c.troco > 0 && c.pago < total - TOL) problemas.push(`O troco só existe quando o valor pago passa do total (${moeda(total)}): zere o troco ou corrija o valor.`);
        else if (c.parcial && estado.titulos.length > 1) problemas.push("Baixa parcial só com um título: pague o total ou deixe um título só.");
        if (c.credito > 0 && c.antecipar) problemas.push('Com "Antecipar", o valor pago já vira crédito do fornecedor: informe o valor a mais como troco.');
        else if (c.credito > 0 && fornecedores.length > 1) problemas.push("Pagamento a mais só com títulos de um fornecedor: informe o valor a mais como troco.");
        if (noCaixa && c.pago > r2(p.destino.saldo_dinheiro) + TOL) problemas.push(`Saldo em dinheiro insuficiente no caixa: há ${moeda(p.destino.saldo_dinheiro)} e o pagamento é de ${moeda(c.pago)}.`);
        if (problemas.length) {
            await Swal.fire({ icon: "warning", title: "Revise a baixa", html: problemas.join("<br>"), confirmButtonColor: "#3d5170" });
            if (faltam.length) $m.find(faltam[0][0]).trigger("focus");
            return;
        }
        // Como o desktop: "Você confirma a baixa PARCIAL/SUPERIOR deste documento?"
        if (c.parcial || c.credito > 0) {
            const q = await Swal.fire({
                icon: "question", title: c.parcial ? "Confirmar baixa parcial?" : "Confirmar pagamento a mais?",
                html: c.parcial
                    ? `Paga <b>${moeda(c.pago)}</b> de ${moeda(total)}. O restante de <b>${moeda(-c.sobra)}</b> vai para um título novo${p.parametros.atual_data_pagar ? ", vencendo na data do pagamento" : ", com o vencimento deste título"}.`
                    : `Paga <b>${moeda(c.pago)}</b> por ${moeda(total)}. A diferença de <b>${moeda(c.credito)}</b> vira crédito ${esc(fornecedorTexto)}.`,
                showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Voltar", confirmButtonColor: "#3d5170",
            });
            if (!q.isConfirmed) return;
        }
        const corpo = {
            tipo: "P", data: $m.find("#bxp_data").val(), especie: "D",
            historico: historicoTravado ? "" : String($m.find("#bxp_historico").val() || "").trim(),
            titulos: estado.titulos.map((t) => ({ codigo: String(t.codigo), desconto: r2(t.desconto), juros: r2(t.juros), multa: r2(t.multa) })),
            valor: c.entregue, troco: c.troco, antecipar: c.antecipar, parcial: c.parcial, superior: c.credito > 0,
        };
        if (!noCaixa) { corpo.conta = Number($m.find("#bxp_conta").val()); corpo.conciliar = $m.find("#bxp_conciliar").is(":checked"); }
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
        const html = `${esc(d.message)}<br><small class="text-muted">Total: ${moeda(total)} · pago: ${moeda(d.pago ?? c.pago)}${detalhes.length ? ` · ${detalhes.join(" · ")}` : ""}</small>`;
        if (aoConcluir) aoConcluir(d);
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
