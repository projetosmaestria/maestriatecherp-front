import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";

/*
 * "Aprovação da conta corrente" (464.11; menu da consulta de orçamentos do desktop): o crédito que a empresa assume da
 * diferença abaixo da tabela, por item ou pelo total (rateado), em /pedidos_venda/:id/conta_corrente. O crédito é
 * lançado na conta corrente do vendedor quando o pedido é faturado. Custo e margem só vêm da API com a 464.13.
 */

const r2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const valorBr = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const unit = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const lerValor = (t) => { const s = String(t ?? "").trim(); return r2(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s); };
const pct = (v) => (v === null || v === undefined ? "—" : `${valorBr(v)}%`);
const comSinal = (v) => `<span class="text-nowrap ${v < 0 ? "text-danger" : v > 0 ? "text-success" : ""}">${v < 0 ? "− " : ""}${moeda(Math.abs(v))}</span>`;

/** Divide o total pelos itens na proporção do limite de cada um; os centavos que sobram vão para quem ainda tem folga. */
export function ratear(total, itens) {
    const limites = itens.map((i) => Math.round((Number(i.limite) || 0) * 100));
    const soma = limites.reduce((s, l) => s + l, 0);
    const alvo = Math.min(Math.max(0, Math.round((Number(total) || 0) * 100)), soma);
    const partes = limites.map((l) => (soma ? Math.floor((alvo * l) / soma) : 0));
    let resta = alvo - partes.reduce((s, p) => s + p, 0);
    for (let i = 0; resta > 0 && i < partes.length; i++) {
        const cabe = Math.min(resta, limites[i] - partes[i]);
        partes[i] += Math.min(cabe, 1);
        resta -= Math.min(cabe, 1);
        if (i === partes.length - 1) i = -1;
    }
    return partes.map((p) => p / 100);
}

const kpi = (titulo, valor, extra = "", id = "") => `<div class="kpi"><div class="kpi-titulo">${titulo}</div><div class="kpi-valor"${id ? ` id="${id}"` : ""}>${valor}</div>${extra ? `<div class="kpi-var kpi-neutro">${extra}</div>` : ""}</div>`;

function linhaItem(i, editavel) {
    const campo = i.limite > 0
        ? `<label class="small mb-1" for="ccv_item_${i.id}">Crédito (até ${valorBr(i.limite)})</label>
           <input type="text" inputmode="decimal" class="form-control text-right ccv-item" id="ccv_item_${i.id}" data-id="${i.id}" value="${valorBr(i.credito)}" autocomplete="off"${editavel ? "" : " disabled"}>`
        : `<div class="small text-muted text-md-right">${escapar(i.motivo)}</div>`;
    return `<div class="border-bottom py-2"><div class="form-row align-items-center">
        <div class="col-12 col-md-5"><div class="grid-titulo">${escapar(i.descricao)}</div>
            <div class="grid-subtitulo">Produto ${escapar(i.produto)}${i.identificacao ? ` · ${escapar(i.identificacao)}` : ""} · ${qtd(i.quantidade)} ${escapar(i.unidade)}${i.tabela_nome ? ` · ${escapar(i.tabela_nome)}` : ""}</div></div>
        <div class="col-6 col-md-2 small"><span class="text-muted">Tabela</span><div class="grid-numero">${moeda(i.tabela)}</div><span class="text-muted">${unit(i.preco_tabela)} un.</span></div>
        <div class="col-6 col-md-2 small"><span class="text-muted">Venda</span><div class="grid-numero">${moeda(i.venda)}</div><span class="text-muted">Diferença </span>${comSinal(i.diferenca)}</div>
        <div class="col-12 col-md-3 mt-2 mt-md-0">${campo}</div>
    </div></div>`;
}

function desenhar(d) {
    const s = d.saldo;
    const extras = [s.frete ? `com frete ${moeda(s.frete)}` : "", s.desconto_forma ? `mais ${moeda(s.desconto_forma)} da forma de pagamento` : ""].filter(Boolean).join(" · ");
    const total = d.itens.reduce((t, i) => t + i.credito, 0);
    return `
        ${d.motivo ? `<div class="alert alert-info"><i class="fas fa-info-circle mr-2"></i>${escapar(d.motivo)}</div>` : ""}
        ${d.avisos.map((a) => `<div class="alert alert-warning"><i class="fas fa-exclamation-triangle mr-2"></i>${escapar(a)}</div>`).join("")}
        ${d.aprovacao ? `<p class="small text-muted mb-2"><i class="fas fa-check-circle text-success mr-1"></i>Crédito de ${moeda(d.aprovacao.total)} aprovado${d.aprovacao.usuario ? ` por ${escapar(d.aprovacao.usuario)}` : ""}.</p>` : ""}
        <div class="kpis mb-3">
            ${kpi("Saldo atual do vendedor", comSinal(d.vendedor.saldo), d.vendedor.limite ? `limite negativo ${moeda(d.vendedor.limite)}` : "")}
            ${kpi("Este registro gera", comSinal(s.pedido), extras)}
            ${kpi("Saldo depois de faturar", comSinal(s.final), "sem o crédito", "ccv_final")}
            ${d.margem ? kpi("Margem com o crédito", pct(d.margem.antes), `sem crédito ${pct(d.margem.antes)}${d.margem.minima ? ` · mínima ${pct(d.margem.minima)}` : ""}`, "ccv_margem") : ""}
        </div>
        ${d.limite > 0 ? `<div class="form-row align-items-end mb-2">
            <div class="form-group col-12 col-sm-5 mb-2"><label for="ccv_total">Crédito total (até ${valorBr(d.limite)})</label>
                <input type="text" inputmode="decimal" class="form-control text-right font-weight-bold" id="ccv_total" value="${valorBr(total)}" autocomplete="off"${d.pode_gravar ? "" : " disabled"}></div>
            <div class="form-group col-12 col-sm-7 mb-2"><button type="button" class="btn btn-outline-secondary ccv-tudo"${d.pode_gravar ? "" : " disabled"}>Cobrir toda a diferença</button></div>
        </div>
        <p class="small text-muted">O total é dividido entre os itens vendidos abaixo da tabela. Você também pode mudar o crédito de cada item.</p>` : ""}
        <div class="border-top">${d.itens.map((i) => linhaItem(i, d.pode_gravar)).join("") || '<p class="text-muted py-2 mb-0">Nenhum produto neste registro.</p>'}</div>
        <div class="form-group mt-3 mb-0"><label for="ccv_observacao">Observação</label>
            <textarea class="form-control" id="ccv_observacao" rows="2" maxlength="1000"${d.pode_gravar ? "" : " disabled"}>${escapar(d.aprovacao ? d.aprovacao.observacao : "")}</textarea>
            <div class="ajuda small text-muted mt-1">Vai junto com o lançamento do crédito, que entra na conta corrente ao faturar e espera o aceite.</div></div>`;
}

/** Abre a janela da aprovação. aoConcluir() recarrega a grid e a prévia. */
export async function abrirAprovacaoContaCorrente(codigo, aoConcluir = () => {}) {
    const url = `/pedidos_venda/${encodeURIComponent(codigo)}/conta_corrente`;
    const $m = janela("Aprovação da conta corrente do vendedor", `Registro ${escapar(codigo)}`, "modal-lg");
    let d;
    try { d = await consultar(url); } catch (r) { return falhou($m, r); }
    $m.find(".grid-subtitulo").first().text([d.nome, d.registro.cliente, d.vendedor.nome ? `Vendedor: ${d.vendedor.nome}` : ""].filter(Boolean).join(" · "));
    $m.find(".modal-body").html(desenhar(d));
    if (d.pode_gravar) $m.find(".modal-footer").append('<button type="button" class="btn btn-primary ccv-gravar"><i class="fas fa-check mr-1"></i>Aprovar crédito</button>');
    if (d.pode_retirar) $m.find(".modal-footer").prepend('<button type="button" class="btn btn-outline-danger mr-auto ccv-retirar"><i class="fas fa-undo mr-1"></i>Retirar aprovação</button>');

    const itens = d.itens.filter((i) => i.limite > 0);
    const creditos = () => $m.find(".ccv-item").map(function () { return { id: Number($(this).data("id")), valor: lerValor($(this).val()) }; }).get();
    const total = () => r2(creditos().reduce((s, c) => s + c.valor, 0));
    const atualizar = () => {
        const t = total();
        $m.find("#ccv_final").html(comSinal(r2(d.saldo.final + t))).next(".kpi-var").text(t > 0 ? "com o crédito aceito" : "sem o crédito");
        if (d.margem && d.margem.tabela > 0) {
            const m = r2(((d.margem.tabela - d.margem.custo - t) / d.margem.tabela) * 100);
            $m.find("#ccv_margem").text(pct(m)).toggleClass("text-danger", d.margem.minima > 0 && m < d.margem.minima);
        }
        return t;
    };
    const distribuir = (valor) => {
        ratear(valor, itens).forEach((v, i) => $m.find(`#ccv_item_${itens[i].id}`).val(valorBr(v)));
        $m.find("#ccv_total").val(valorBr(atualizar()));
    };
    atualizar();
    $m.on("change", "#ccv_total", function () {
        const valor = lerValor($(this).val());
        if (valor > d.limite) toastr["info"](`O crédito vai até ${moeda(d.limite)}, a diferença abaixo da tabela.`);
        distribuir(valor);
    });
    $m.on("click", ".ccv-tudo", () => distribuir(d.limite));
    $m.on("change", ".ccv-item", function () {
        const i = itens.find((x) => x.id === Number($(this).data("id")));
        const valor = Math.max(0, lerValor($(this).val()));
        if (valor > i.limite) toastr["info"](`O crédito deste item vai até ${moeda(i.limite)}.`);
        $(this).val(valorBr(Math.min(valor, i.limite)));
        $m.find("#ccv_total").val(valorBr(atualizar()));
    });

    const gravar = async (confirmarMargem = false) => {
        const $b = $m.find(".ccv-gravar").prop("disabled", true);
        const r = await api_requisicao("POST", url, { itens: creditos(), observacao: String($m.find("#ccv_observacao").val() || "").trim(), ...(confirmarMargem ? { confirmar_margem: true } : {}) });
        $b.prop("disabled", false);
        if (r.ok) {
            $m.modal("hide");
            toastr["success"](r.mensagem || "Crédito aprovado.", "Sucesso");
            return aoConcluir();
        }
        if (!confirmarMargem && r.dados && r.dados.codigo === "margem_minima") {
            const c = await Swal.fire({
                icon: "warning", title: "Margem abaixo da mínima", text: `${r.mensagem} Aprovar mesmo assim?`,
                showCancelButton: true, confirmButtonText: "Aprovar mesmo assim", confirmButtonColor: "#d97706", cancelButtonText: "Voltar", focusCancel: true,
            });
            return c.isConfirmed ? gravar(true) : undefined;
        }
        return avisarErroApi(r, "Não foi possível aprovar");
    };
    $m.on("click", ".ccv-gravar", () => {
        if (!(total() > 0)) { $m.find("#ccv_total").trigger("focus"); return toastr["warning"]("Informe o valor do crédito."); }
        return gravar();
    });
    $m.on("click", ".ccv-retirar", async () => {
        const c = await Swal.fire({
            icon: "warning", title: "Retirar aprovação", text: `Retirar o crédito de ${moeda(d.aprovacao.total)}? Ao faturar, o vendedor fica com toda a diferença abaixo da tabela.`,
            showCancelButton: true, confirmButtonText: "Retirar", confirmButtonColor: "#dc2626", cancelButtonText: "Voltar", focusCancel: true,
        });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", url);
        if (!r.ok) return avisarErroApi(r, "Não foi possível retirar a aprovação");
        $m.modal("hide");
        toastr["success"](r.mensagem || "Aprovação retirada.", "Sucesso");
        aoConcluir();
    });
}
