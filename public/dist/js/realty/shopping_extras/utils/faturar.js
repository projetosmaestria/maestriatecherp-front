import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { consultar, dataBr, escapar, falhou, janela, moeda } from "../../../helpers/acoes_registro.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro } from "../../../helpers/buscas/financeiro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";

/*
 * Faturamento e estorno do extra individual do Shopping (desktop: FuncoesShopping.pas FaturarBox), usados em Extras e em Boxes:
 *   janelaFaturarExtras({ box | extra, aoConcluir })   escolhe os extras individuais em aberto do box, a transação, a série,
 *       o plano e o vencimento, e gera uma nota só (707.07). Com `extra`, ele já vem marcado; com `box`, todos vêm
 *   estornarExtra(r, aoConcluir)                       apaga a nota e o título e reabre todos os extras da nota (707.08)
 */

const comSinal = (x) => (x.deb_cre === "C" ? -x.valor : x.valor);

function htmlFormulario(d) {
    return `
        ${d.empresas.length > 1 ? `<div class="form-group"><label for="fx_empresa">Empresa</label><select id="fx_empresa" class="form-control">${d.empresas.map((e) => `<option value="${e.filial}">${escapar(`${e.filial} - ${e.nome}`)}</option>`).join("")}</select></div>` : ""}
        <div id="fx_cobrado" class="mb-2"></div>
        <div id="fx_extras" class="mb-3"></div>
        <div class="form-row">
            <div class="form-group col-12 col-md-8"><label for="fx_transacao" class="obrigatorio">Transação</label><select id="fx_transacao" class="form-control"></select></div>
            <div class="form-group col-6 col-md-4"><label for="fx_serie" class="obrigatorio">Série</label><select id="fx_serie" class="form-control"></select></div>
            <div class="form-group col-6 col-md-4 order-md-2"><label for="fx_vencimento" class="obrigatorio">Vencimento</label><input type="date" id="fx_vencimento" class="form-control"></div>
            <div class="form-group col-12 col-md-8 order-md-1"><label for="fx_plano_texto" class="obrigatorio">Plano financeiro</label>
                <div class="input-group"><input type="text" id="fx_plano_texto" class="form-control" readonly placeholder="Escolha o plano financeiro"><input type="hidden" id="fx_plano">
                    <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="fx_buscar_plano" title="Buscar plano financeiro"><i class="fas fa-search"></i></button></div></div></div>
        </div>
        <div id="fx_total" class="text-right" aria-live="polite"></div>`;
}

export async function janelaFaturarExtras({ box = "", extra = "", aoConcluir }) {
    const $m = janela("Faturar extras", "Extras individuais em aberto do box, numa nota só", "modal-lg");
    let d;
    try { d = await consultar(`/shp_extra/faturar?${extra ? `extra=${encodeURIComponent(extra)}` : `box=${encodeURIComponent(box)}`}`); } catch (e) { return falhou($m, e); }
    $m.find(".modal-title").text(`Faturar extras: ${d.box_nome}`);
    if (!d.empresas.length) {
        $m.find(".modal-body").html('<p class="text-muted mb-0">Este box não tem extra individual em aberto. Os extras de condomínio e de publicidade são cobrados na ordem de faturamento.</p>');
        return undefined;
    }
    $m.find(".modal-body").html(htmlFormulario(d));
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary" id="fx_faturar"><i class="fas fa-file-invoice-dollar mr-1"></i> Faturar</button>');

    let empresa = d.empresas.find((e) => e.extras.some((x) => String(x.id) === String(extra))) || d.empresas[0];
    const marcados = () => $m.find(".fx-extra:checked").map((_, c) => Number(c.value)).get();
    const saldo = () => empresa.extras.filter((x) => marcados().includes(x.id)).reduce((t, x) => t + Math.round(comSinal(x) * 100), 0) / 100;

    const atualizarTotal = () => {
        const valor = saldo();
        const qtd = marcados().length;
        $("#fx_total").html(qtd ? `${qtd} ${qtd === 1 ? "extra" : "extras"} · total da nota: <b class="${valor > 0 ? "" : "text-danger"}">${moeda(valor)}</b>${valor > 0 ? "" : '<div class="small text-danger">Os créditos cobrem a cobrança inteira: não há o que faturar.</div>'}` : '<span class="text-muted">Marque ao menos um extra.</span>');
        $("#fx_faturar").prop("disabled", !(valor > 0) || !!empresa.problema);
    };
    const desenharSeries = () => {
        const t = empresa.transacoes.find((x) => String(x.codigo) === $("#fx_transacao").val());
        const series = t ? t.series : [];
        $("#fx_serie").html(`${series.length === 1 ? "" : `<option value="">${series.length ? "Escolha" : "—"}</option>`}${series.map((s) => `<option value="${s.codigo}">${escapar(s.nome)}</option>`).join("")}`);
        if (t && t.plano_financeiro && !$("#fx_plano").val()) {
            $("#fx_plano").val(t.plano_financeiro);
            $("#fx_plano_texto").val(textoPlanoFinanceiro({ codigo: t.plano_financeiro, nome: t.plano_nome }));
        }
    };
    const desenharEmpresa = () => {
        $("#fx_empresa").val(String(empresa.filial));
        $("#fx_cobrado").html(empresa.problema ? `<div class="alert alert-warning py-2 mb-0">${escapar(empresa.problema)}</div>`
            : `${escapar(empresa.cobrado.tipo)}: <b>${escapar(empresa.cobrado.nome)}</b>${d.empresas.length > 1 ? "" : ` <span class="text-muted">· ${escapar(empresa.nome)}</span>`}`);
        $("#fx_extras").html(empresa.extras.map((x) => `<div class="custom-control custom-checkbox border-bottom py-2">
            <input type="checkbox" class="custom-control-input fx-extra" id="fx_extra_${x.id}" value="${x.id}" ${!extra || String(x.id) === String(extra) || !empresa.extras.some((e) => String(e.id) === String(extra)) ? "checked" : ""}>
            <label class="custom-control-label d-flex justify-content-between font-weight-normal" for="fx_extra_${x.id}" style="gap:1rem">
                <span>${escapar(x.servico_nome)}<span class="grid-subtitulo d-block">Extra ${x.id} · ${x.vencimento ? `vence ${dataBr(x.vencimento)}` : "sem vencimento"}${x.observacao ? ` · ${escapar(x.observacao)}` : ""}</span></span>
                <span class="grid-numero text-nowrap${x.deb_cre === "C" ? " text-success" : ""}">${x.deb_cre === "C" ? "− " : ""}${moeda(x.valor)}</span></label></div>`).join(""));
        $("#fx_plano, #fx_plano_texto").val("");
        const t = empresa.transacoes;
        $("#fx_transacao").html(`${t.length === 1 ? "" : `<option value="">${t.length ? "Escolha a transação" : "Nenhuma venda de serviço ativa nesta empresa"}</option>`}${t.map((x) => `<option value="${x.codigo}">${escapar(`${x.codigo} - ${x.nome}`)}</option>`).join("")}`);
        // Vencimento do extra mais novo, se ainda não passou
        const datas = empresa.extras.map((x) => x.vencimento || "").sort();
        const ultimo = datas[datas.length - 1];
        $("#fx_vencimento").attr("min", d.hoje).val(ultimo > d.hoje ? ultimo : d.hoje);
        desenharSeries();
        atualizarTotal();
    };

    desenharEmpresa();
    $m.on("change", "#fx_empresa", function () { empresa = d.empresas.find((e) => String(e.filial) === $(this).val()); desenharEmpresa(); });
    $m.on("change", ".fx-extra", atualizarTotal);
    $m.on("change", "#fx_transacao", () => { $("#fx_plano, #fx_plano_texto").val(""); desenharSeries(); });
    $m.on("change input", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $m.on("click", "#fx_buscar_plano, #fx_plano_texto", () => abrirBusca({
        ...configBuscaPlanoFinanceiro({ params: { tipo: "O" } }),
        aoSelecionar: (r) => { $("#fx_plano").val(r.codigo); $("#fx_plano_texto").val(textoPlanoFinanceiro(r)).removeClass("is-invalid"); },
    }));
    $m.on("click", "#fx_faturar", async () => {
        const vazios = [["#fx_transacao", "#fx_transacao"], ["#fx_serie", "#fx_serie"], ["#fx_plano", "#fx_plano_texto"], ["#fx_vencimento", "#fx_vencimento"]].filter(([campo]) => !$(campo).val());
        if (vazios.length) {
            vazios.forEach(([, tela]) => $(tela).addClass("is-invalid"));
            $(vazios[0][1]).trigger("focus");
            toastr["warning"]("Preencha a transação, a série, o plano financeiro e o vencimento.");
            return;
        }
        const $b = $("#fx_faturar").prop("disabled", true);
        const r = await api_requisicao("POST", "/shp_extra/faturar", {
            extras: marcados(), transacao: Number($("#fx_transacao").val()), serie: Number($("#fx_serie").val()), plano_financeiro: $("#fx_plano").val(), vencimento: $("#fx_vencimento").val(),
        });
        if (!r.ok) {
            $b.prop("disabled", false);
            avisarErroApi(r, "Os extras não foram faturados");
            return;
        }
        $m.modal("hide");
        const avisos = r.dados.avisos || [];
        Swal.fire({ icon: "success", title: "Extras faturados", html: `<p>${escapar(r.dados.message)}</p>${avisos.map((a) => `<p class="small text-muted mb-0">${escapar(a)}</p>`).join("")}` });
        if (aoConcluir) aoConcluir();
    });
    return undefined;
}

export async function estornarExtra(r, aoConcluir) {
    const confirma = await Swal.fire({
        icon: "warning", title: "Estornar o faturamento do extra?",
        html: `<p class="mb-2">Extra ${escapar(r.numero)} · ${escapar(r.box_nome)}${r.nota ? ` · nota ${escapar(r.nota)}` : ""}</p><p class="text-left small mb-0">A nota e o título são apagados, e todos os extras da nota voltam a ficar em aberto.</p>`,
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Cancelar", confirmButtonColor: "#c82333",
    });
    if (!confirma.isConfirmed) return;
    const resultado = await api_requisicao("POST", `/shp_extra/${encodeURIComponent(r.codigo)}/estornar`, {});
    if (!resultado.ok) { avisarErroApi(resultado, "Não foi possível estornar"); return; }
    toastr["success"](resultado.dados.message, "Sucesso");
    if (aoConcluir) aoConcluir();
}
