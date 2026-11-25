import { consultarApi } from "../../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { n2 } from "./listagem.js";

/*
 * Lançamento manual de comissão (TFrmCadastroGestaoComissaoMarketplace do desktop) em modal: pedido (conferido na API,
 * com a empresa, o vendedor e a integração dele), tipo de lançamento manual (com débito/crédito), vendedor/marketplace,
 * integração, data, parcela e valor. Novo a partir de uma comissão selecionada traz o pedido e a integração dela, como
 * o desktop. Na alteração o pedido não muda.
 */

const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return NaN;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export function criarFormulario({ opcoes, aoGravar }) {
    const $m = $("#modal_manual");
    let atual = null;
    let pedido = null;
    const tipos = new Map(opcoes.tipos_manuais.map((t) => [String(t.id), t]));
    $("#man_tipo_lancamento").html(`<option value="">Escolha...</option>${opcoes.tipos_manuais.map((t) => `<option value="${t.id}">${String(t.id).padStart(3, "0")} - ${escapar(t.descricao)} (${escapar(t.tipo_comissao_nome)})</option>`).join("")}`);
    $("#man_api").html(Object.entries(opcoes.apis).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));

    const mostrarDc = () => { const t = tipos.get(String($("#man_tipo_lancamento").val())); $("#man_dc").val(t ? (t.tipo_valor === "DEBITO" ? "Débito" : "Crédito") : ""); };
    const definirVendedor = (codigo, nome) => { $("#man_vendedor").val(codigo || ""); $("#man_vendedor_texto").val(codigo ? `${codigo} - ${nome || ""}` : ""); };

    async function conferirPedido({ trocarVendedor = true } = {}) {
        const chave = $("#man_pedido").val().trim();
        pedido = null;
        if (!chave) { $("#man_pedido_info").text("Informe o pedido."); return null; }
        const r = await consultarApi(`/gestao_comissao_marketplace/pedido/${encodeURIComponent(chave)}`);
        if (!r.ok) { $("#man_pedido_info").html(`<span class="text-danger">${escapar(r.mensagem || "Pedido não encontrado.")}</span>`); return null; }
        pedido = r.dados;
        $("#man_pedido_info").html(`Pedido <b>${pedido.codigo}</b>${pedido.id_interna ? ` (${escapar(pedido.id_interna)})` : ""} · ${escapar(pedido.empresa_nome)} · situação ${escapar(pedido.situacao)}
            · ${pedido.comissoes} comissão(ões) ${pedido.comissoes ? `somando ${moeda(pedido.comissoes_total)}` : ""}`);
        if (trocarVendedor) { definirVendedor(pedido.vendedor, pedido.vendedor_nome); $("#man_api").val(pedido.api); }
        return pedido;
    }

    function historico(l) {
        const $bloco = $m.find(".historico-bloco").empty();
        const tpl = document.getElementById("tpl_historico");
        if (!l || !tpl || !tpl.innerHTML.trim()) return;
        $bloco.html(tpl.innerHTML);
        iniciarHistorico({ tabela: "comissao_marketplace", registroId: l.id });
    }

    /** Abre o modal: l = lançamento a alterar; base = comissão selecionada (o novo traz o pedido e a integração dela). */
    async function abrir({ l = null, base = null } = {}) {
        atual = l;
        $m.find(".is-invalid").removeClass("is-invalid");
        $("#titulo_manual").text(l ? `Alterar lançamento ${l.id}` : "Novo lançamento manual");
        $("#subtitulo_manual").text(l ? `Pedido ${l.pedido}` : "");
        $("#man_pedido").val(l ? l.pedido : base ? base.pedido : "").prop("readonly", !!l);
        $("#btnConferirPedido").prop("disabled", !!l);
        $("#man_tipo_lancamento").val(l ? String(l.tipo_lancamento) : "");
        if (l && !tipos.has(String(l.tipo_lancamento))) $("#man_tipo_lancamento").append(`<option value="${l.tipo_lancamento}">${l.tipo_lancamento} - ${escapar(l.tipo_lancamento_nome)} (inativo)</option>`).val(String(l.tipo_lancamento));
        $("#man_data").val(l ? l.cadastro.slice(0, 10) : hoje());
        $("#man_parcela").val(l ? l.parcela : 1);
        $("#man_valor").val(l ? n2(l.comissao) : "");
        mostrarDc();
        historico(l);
        $m.modal("show");
        if (l) { definirVendedor(l.vendedor, l.vendedor_nome); $("#man_api").val(l.api); await conferirPedido({ trocarVendedor: false }); }
        else if (base) { await conferirPedido(); $("#man_api").val(base.api); }
        else { definirVendedor(0, ""); $("#man_pedido_info").text("Informe o pedido."); }
        setTimeout(() => $(l ? "#man_tipo_lancamento" : "#man_pedido").trigger("focus"), 400);
    }

    function validar(d) {
        const p = [];
        if (!pedido) p.push(["#man_pedido", "Informe um pedido válido e confira."]);
        if (!d.tipo_lancamento) p.push(["#man_tipo_lancamento", "Escolha o tipo de lançamento."]);
        if (!d.data) p.push(["#man_data", "Informe a data."]);
        if (!(Number(d.parcela) >= 1)) p.push(["#man_parcela", "Informe a parcela."]);
        const v = lerNumero(d.valor);
        if (!Number.isFinite(v) || v === 0) p.push(["#man_valor", "Informe o valor."]);
        p.forEach(([c]) => $(c).addClass("is-invalid"));
        if (p.length) toastr["warning"](p.map(([, t]) => t).join(" "));
        return !p.length;
    }

    $("#man_tipo_lancamento").on("change", mostrarDc);
    $("#btnConferirPedido").on("click", () => conferirPedido());
    $("#man_pedido").on("change", () => conferirPedido()).on("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); conferirPedido(); } });
    $("#btnManualVendedor").on("click", () => buscarColaborador({ titulo: "Vendedor/marketplace", params: { ativo: "" }, aoSelecionar: (c) => { $("#man_vendedor").val(c.codigo); $("#man_vendedor_texto").val(textoColaborador(c)); } }));
    $("#man_valor").on("blur", function () { const v = lerNumero($(this).val()); if (Number.isFinite(v)) $(this).val(n2(v)); });
    $("#form_manual").on("submit", async (e) => {
        e.preventDefault();
        $m.find(".is-invalid").removeClass("is-invalid");
        if (!atual && !pedido) await conferirPedido();
        const d = {
            pedido: pedido ? pedido.codigo : "", tipo_lancamento: $("#man_tipo_lancamento").val(), vendedor: $("#man_vendedor").val(), api: $("#man_api").val(),
            data: $("#man_data").val(), parcela: $("#man_parcela").val(), valor: $("#man_valor").val(),
        };
        if (!validar(d)) return;
        const $b = $("#btnGravarManual").prop("disabled", true);
        const r = atual ? await api_requisicao("PUT", `/gestao_comissao_marketplace/${atual.id}`, d) : await api_requisicao("POST", "/gestao_comissao_marketplace", d);
        $b.prop("disabled", false);
        if (!r.ok) { avisarErroApi(r, "Gravar o lançamento"); return; }
        toastr["success"](r.dados.message);
        $m.modal("hide");
        aoGravar(r.dados.id);
    });
    return { abrir };
}
