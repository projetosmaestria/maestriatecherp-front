import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { consultarApi } from "../../../helpers/api/consulta.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";

/*
 * Lançamento direto de sucata (uFrmCadastroControleSucata do desktop), o vencimento (uFrmAlterarVencimentoControleSucata)
 * e o aceite em lote:
 *   abrirFormulario(registro?)       inclui (POST) ou altera (PUT) no modal #modal_lancamento
 *   excluir(registro)                DELETE, com confirmação
 *   alterarVencimento(registro)      PUT /:id/vencimento
 *   aplicarAcao(acao, ids)           aceitar | estornar_aceite
 * Como o desktop: o cliente traz o vendedor dele; com "Utilizar cotação", quantidade e valor se calculam um pelo outro.
 */

const hojeIso = (dias = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const numero = (v) => { const s = String(v ?? "").trim(); const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s); return Number.isFinite(n) ? n : 0; };
const br = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ACOES = {
    aceitar: { titulo: "Aceitar lançamentos", pergunta: "Aceitar os lançamentos selecionados?", botao: "Aceitar" },
    estornar_aceite: { titulo: "Estornar o aceite", pergunta: "Estornar o aceite dos lançamentos selecionados?", botao: "Estornar aceite" },
};

/** opcoes() devolve a tela; escolherCliente/escolherVendedor(aoEscolher) abrem as buscas; aoGravar() recarrega a tela. */
export function criarLancamento({ opcoes, escolherCliente, escolherVendedor, aoGravar }) {
    const $m = $("#modal_lancamento");
    let gravando = false;
    let alterando = false;

    const empresaAtual = () => opcoes().empresas.find((e) => String(e.codigo) === String($("#lanc_empresa").val())) || {};
    function avisarFinanceiro() {
        const e = empresaAtual();
        const conta = $("#lanc_movimento").val() === "DEBITO" ? "conta a pagar" : "conta a receber";
        $("#aviso_financeiro").toggleClass("d-none", !e.gerar_financeiro)
            .text(`Esta empresa gera o financeiro da sucata: depois de gravar, gere a ${conta} pelo SAX desktop.`);
    }
    const calcularValor = () => { if ($("#lanc_utilizar_cotacao").is(":checked")) $("#lanc_valor").val(br(numero($("#lanc_quantidade").val()) * numero($("#lanc_cotacao").val()))); };
    const calcularQuantidade = () => {
        const cot = numero($("#lanc_cotacao").val());
        if ($("#lanc_utilizar_cotacao").is(":checked") && cot > 0) $("#lanc_quantidade").val(br(numero($("#lanc_valor").val()) / cot));
    };
    $("#lanc_quantidade, #lanc_cotacao").on("input", calcularValor);
    $("#lanc_valor").on("input", calcularQuantidade);
    $("#lanc_utilizar_cotacao").on("change", calcularValor);
    $("#lanc_movimento").on("change", avisarFinanceiro);
    $("#lanc_empresa").on("change", () => {
        avisarFinanceiro();
        if (!alterando) $("#lanc_vencimento").val(hojeIso(empresaAtual().prazo_vencimento || 0));
    });
    $("#btnLancCliente").on("click", () => escolherCliente(async (c) => {
        $("#lanc_cliente").val(c.codigo); $("#lanc_cliente_texto").val(c.texto);
        const r = await consultarApi(`/controle_sucata/cliente/${c.codigo}`);
        if (r.ok && r.dados.vendedor) { $("#lanc_vendedor").val(r.dados.vendedor); $("#lanc_vendedor_texto").val(`${r.dados.vendedor} - ${r.dados.vendedor_nome}`); }
    }));
    $("#btnLancVendedor").on("click", () => escolherVendedor((v) => { $("#lanc_vendedor").val(v.codigo); $("#lanc_vendedor_texto").val(v.texto); }, { para: "lancamento" }));

    function abrirFormulario(registro = null) {
        const tela = opcoes();
        alterando = !!registro;
        $("#lanc_empresa").html(tela.empresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(e.texto)}</option>`).join(""));
        $("#lanc_movimento").html(Object.entries(tela.movimentos).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join(""));
        $("#lanc_id").val(registro ? registro.id : "");
        $("#titulo_lancamento").text(registro ? `Alterar lançamento direto ${registro.id}` : "Lançamento direto");
        $("#lanc_empresa").val(registro ? registro.empresa : (tela.empresas[0] || {}).codigo);
        $("#lanc_cliente").val(registro ? registro.cliente : "");
        $("#lanc_cliente_texto").val(registro ? registro.cliente_texto || registro.cliente : "");
        $("#lanc_vendedor").val(registro ? registro.vendedor || "" : tela.usuario.codigo);
        $("#lanc_vendedor_texto").val(registro ? (registro.vendedor ? `${registro.vendedor} - ${registro.vendedor_nome || ""}` : "") : `${tela.usuario.codigo} - ${tela.usuario.apelido || ""}`);
        $("#lanc_movimento").val(registro ? registro.movimento : "DEBITO");
        $("#lanc_cotacao").val(br(registro ? registro.valor_cotacao : (tela.cotacao || {}).valor));
        $("#lanc_utilizar_cotacao").prop("checked", registro ? registro.utilizar_cotacao : true);
        $("#lanc_quantidade").val(registro ? br(registro.quantidade) : "");
        $("#lanc_valor").val(registro ? br(registro.valor) : "");
        $("#lanc_data").val(registro ? String(registro.data_lancamento || "").slice(0, 10) : hojeIso());
        $("#lanc_vencimento").val(registro ? registro.vencimento || "" : hojeIso(empresaAtual().prazo_vencimento || 0));
        $("#lanc_descricao").val(registro ? registro.descricao || "" : "");
        $("#lanc_observacao").val(registro ? registro.observacao || "" : "");
        $m.find(".is-invalid").removeClass("is-invalid");
        avisarFinanceiro();
        $m.modal("show");
    }

    $("#form_lancamento").on("submit", async (e) => {
        e.preventDefault();
        if (gravando) return;
        const obrigatorios = ["#lanc_empresa", "#lanc_cliente_texto", "#lanc_movimento", "#lanc_quantidade", "#lanc_valor", "#lanc_data", "#lanc_vencimento", "#lanc_descricao"];
        const faltando = obrigatorios.filter((s) => !String($(s).val() || "").trim());
        $m.find(".is-invalid").removeClass("is-invalid");
        faltando.forEach((s) => $(s).addClass("is-invalid"));
        if (faltando.length) { toastr["warning"]("Preencha os campos obrigatórios."); return; }
        const id = $("#lanc_id").val();
        const corpo = {
            empresa: $("#lanc_empresa").val(), cliente: $("#lanc_cliente").val(), vendedor: $("#lanc_vendedor").val(), movimento: $("#lanc_movimento").val(),
            valor_cotacao: $("#lanc_cotacao").val(), utilizar_cotacao: $("#lanc_utilizar_cotacao").is(":checked") ? "S" : "N",
            quantidade: $("#lanc_quantidade").val(), valor: $("#lanc_valor").val(), data: $("#lanc_data").val(), vencimento: $("#lanc_vencimento").val(),
            descricao: $("#lanc_descricao").val(), observacao: $("#lanc_observacao").val(),
        };
        gravando = true;
        const r = await api_requisicao(id ? "PUT" : "POST", `/controle_sucata/${id || ""}`, corpo);
        gravando = false;
        if (!r.ok) { avisarErroApi(r, "Lançamento direto"); return; }
        $m.modal("hide");
        toastr["success"](r.mensagem || "Lançamento gravado.");
        aoGravar();
    });

    async function excluir(registro) {
        const c = await Swal.fire({
            icon: "warning", title: "Excluir o lançamento direto?", showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar",
            html: `<b>${escapar(registro.descricao || "")}</b><br>${escapar(registro.movimento_nome)} de ${br(registro.quantidade)} (${moeda(registro.valor)}) para ${escapar(registro.cliente_nome || registro.cliente)}`,
        });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("DELETE", `/controle_sucata/${registro.id}`);
        if (!r.ok) { avisarErroApi(r, "Excluir lançamento"); return; }
        toastr["success"](r.mensagem || "Lançamento excluído.");
        aoGravar();
    }

    async function alterarVencimento(registro) {
        const c = await Swal.fire({
            title: "Alterar o vencimento", html: `<div class="small mb-2">${escapar(registro.descricao || "")}</div><input type="date" id="swal_vencimento" class="form-control" value="${escapar(registro.vencimento || "")}">`,
            showCancelButton: true, confirmButtonText: "Gravar", cancelButtonText: "Cancelar", focusConfirm: false,
            preConfirm: () => { const v = document.getElementById("swal_vencimento").value; if (!v) Swal.showValidationMessage("Informe o vencimento."); return v; },
        });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("PUT", `/controle_sucata/${registro.id}/vencimento`, { vencimento: c.value });
        if (!r.ok) { avisarErroApi(r, "Alterar vencimento"); return; }
        toastr["success"](r.mensagem || "Vencimento alterado.");
        aoGravar();
    }

    async function aplicarAcao(acao, ids) {
        const def = ACOES[acao];
        if (!def || !ids.length) return;
        const c = await Swal.fire({
            icon: "question", title: def.titulo, text: `${def.pergunta} (${ids.length} lançamento${ids.length === 1 ? "" : "s"})`,
            showCancelButton: true, confirmButtonText: def.botao, cancelButtonText: "Cancelar",
        });
        if (!c.isConfirmed) return;
        const r = await api_requisicao("POST", `/controle_sucata/acoes/${acao}`, { ids });
        if (!r.ok) { avisarErroApi(r, def.titulo); return; }
        const ignorados = (r.dados && r.dados.ignorados) || [];
        if (ignorados.length) {
            await Swal.fire({
                icon: (r.dados.feitos || []).length ? "info" : "warning", title: def.titulo,
                html: `${escapar(r.mensagem)}<br><br>Ficaram de fora:<ul class="text-left small mb-0">${ignorados.slice(0, 12).map((x) => `<li><b>${escapar(x.id)}</b>: ${escapar(x.motivo)}</li>`).join("")}</ul>`,
            });
        } else {
            toastr["success"](r.mensagem);
        }
        aoGravar();
    }

    return { abrirFormulario, excluir, alterarVencimento, aplicarAcao };
}
