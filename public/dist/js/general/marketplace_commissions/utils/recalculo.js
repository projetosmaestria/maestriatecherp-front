import { consultarApi } from "../../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr } from "../../../helpers/acoes_registro.js";

/*
 * Recálculo das comissões (o "Recálculo" do desktop) em duas etapas: Simular (GET /gestao_comissao_marketplace/recalculo)
 * mostra o resumo e cada pedido com a comissão atual da regra e a recalculada; Aplicar (POST) grava só os pedidos com
 * diferença. O desktop recalculava direto, sem mostrar o que ia mudar.
 */

const SITUACOES = { igual: "Sem mudança", diferente: "Muda", conciliado: "Conciliado (mantido)" };
const MAX_LINHAS = 300;

export function criarRecalculo({ opcoes, aoAplicar }) {
    const $m = $("#modal_recalculo");
    let simulado = null;
    $("#rec_empresa").html(`<option value="">Todas</option>${opcoes.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join("")}`);
    const filtros = () => ({ de: $("#rec_de").val(), ate: $("#rec_ate").val(), empresa: $("#rec_empresa").val(), pedido: $("#rec_pedido").val().trim() });
    const invalidar = () => { simulado = null; $("#btnAplicarRecalculo").prop("disabled", true); };

    function desenhar(r) {
        const s = r.resumo;
        const linhas = r.pedidos.filter((p) => p.situacao !== "igual");
        const corpo = linhas.slice(0, MAX_LINHAS).map((p) => `<tr class="${p.situacao}">
            <td>${escapar(p.pedido)}${p.id_interna ? `<div class="grid-subtitulo">${escapar(p.id_interna)}</div>` : ""}</td><td>${escapar(dataBr(p.data))}</td><td>${escapar(p.api_nome)}</td>
            <td class="text-right">${moeda(p.atual)}<div class="grid-subtitulo">${p.lancamentos_atuais} lançamento(s)</div></td>
            <td class="text-right">${moeda(p.novo)}<div class="grid-subtitulo">${p.lancamentos_novos} lançamento(s)</div></td>
            <td>${escapar(SITUACOES[p.situacao])}${p.outros ? `<div class="grid-subtitulo">${p.outros} manual/conciliação mantido(s)</div>` : ""}</td></tr>`).join("");
        $("#resultado_recalculo").html(`
            <div class="resumo-recalculo mb-3">
                <div>Pedidos conferidos<b>${s.pedidos.toLocaleString("pt-BR")}</b></div>
                <div>Mudam<b>${s.diferentes.toLocaleString("pt-BR")}</b></div>
                <div>Sem mudança<b>${s.iguais.toLocaleString("pt-BR")}</b></div>
                <div>Conciliados (mantidos)<b>${s.conciliados.toLocaleString("pt-BR")}</b></div>
                <div>Comissão atual<b>${moeda(s.atual)}</b></div>
                <div>Depois do recálculo<b>${moeda(s.novo)}</b></div>
            </div>
            ${linhas.length ? `<div class="table-responsive"><table class="table table-sm grid-padrao" id="tabela_recalculo">
                <thead><tr><th>Pedido</th><th>Cadastro</th><th>Integração</th><th class="text-right">Atual (regra)</th><th class="text-right">Recalculada</th><th>Situação</th></tr></thead>
                <tbody>${corpo}</tbody></table></div>
                ${linhas.length > MAX_LINHAS ? `<p class="small text-muted">Mostrando ${MAX_LINHAS} de ${linhas.length} pedidos com mudança.</p>` : ""}`
        : '<p class="text-muted mb-0">Nenhum pedido muda com as regras de hoje.</p>'}`);
        $("#btnAplicarRecalculo").prop("disabled", !s.diferentes);
    }

    async function simular() {
        const f = filtros();
        if (!f.de || !f.ate) { toastr["warning"]("Informe o período de cadastro dos pedidos."); return; }
        const $b = $("#btnSimular").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Simulando...');
        $("#resultado_recalculo").html('<p class="text-muted">Calculando as comissões dos pedidos...</p>');
        const r = await consultarApi("/gestao_comissao_marketplace/recalculo", f);
        $b.prop("disabled", false).html('<i class="fas fa-search-dollar mr-1"></i> Simular');
        if (!r.ok) { $("#resultado_recalculo").empty(); invalidar(); avisarErroApi(r, "Simular o recálculo"); return; }
        simulado = f;
        desenhar(r.dados);
    }

    async function aplicar() {
        if (!simulado) return;
        const ok = await Swal.fire({
            icon: "warning", title: "Aplicar o recálculo",
            html: "As comissões calculadas pela regra dos pedidos que mudam serão apagadas e gravadas de novo com as regras de hoje. Os lançamentos manuais e os da conciliação não mudam.",
            showCancelButton: true, confirmButtonText: "Aplicar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        });
        if (!ok.isConfirmed) return;
        const $b = $("#btnAplicarRecalculo").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Recalculando...');
        const r = await api_requisicao("POST", "/gestao_comissao_marketplace/recalculo", simulado);
        $b.html('<i class="fas fa-check mr-1"></i> Aplicar o recálculo');
        if (!r.ok) { $b.prop("disabled", false); avisarErroApi(r, "Recalcular"); return; }
        toastr["success"](r.dados.message + (r.dados.ignorados.length ? ` ${r.dados.ignorados.length} conciliado(s) no meio do caminho ficaram como estavam.` : ""));
        invalidar();
        $m.modal("hide");
        aoAplicar();
    }

    $("#btnSimular").on("click", simular);
    $("#btnAplicarRecalculo").on("click", aplicar);
    $m.on("change input", "#rec_de, #rec_ate, #rec_empresa, #rec_pedido", invalidar);

    /** Abre com o período e a empresa da tela. */
    return {
        abrir({ de = "", ate = "", empresa = "" } = {}) {
            $("#rec_de").val(de); $("#rec_ate").val(ate); $("#rec_empresa").val(/^\d+$/.test(String(empresa)) ? empresa : ""); $("#rec_pedido").val("");
            $("#resultado_recalculo").empty();
            invalidar();
            $m.modal("show");
        },
    };
}
