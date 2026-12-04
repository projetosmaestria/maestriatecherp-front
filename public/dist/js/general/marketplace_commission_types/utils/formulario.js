import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { configBuscaFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { configBuscaPlanoFinanceiro, textoPlanoFinanceiro, configBuscaCentroCusto, textoCentroCusto } from "../../../helpers/buscas/financeiro.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Cadastro do tipo de lançamento no modal #modal_tlc (TFrmCadastroTipoLancaComissaoMarketplace do desktop): os dados
 * do tipo (listas com os valores aceitos pelo banco) e os cadastros do lançamento financeiro com as buscas do Maestria ERP.
 * Como no desktop: na conciliação do tipo Baixa somem o fornecedor e o tipo de pagamento; o tipo de pagamento traz a
 * conta dele; o plano financeiro é só operacional e a conta não pode ser de caixa. Na alteração aparece o histórico.
 *   const form = criarFormulario({ opcoes, aoGravar });  form.abrir(tipo?)
 */

const REFERENCIAS = [
    { chave: "fornecedor", rotulo: "Fornecedor", escondeNaBaixa: true, busca: () => configBuscaFornecedor({ titulo: "Fornecedor" }), texto: textoFornecedor },
    {
        chave: "tipo_pagamento", rotulo: "Tipo de pagamento", escondeNaBaixa: true, ajuda: "Traz a conta do tipo de pagamento, como no desktop.",
        busca: () => ({ titulo: "Tipo de pagamento", endpoint: "/tipo_recebimento/", params: { ativo: "S" }, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" }, item: (r) => ({ codigo: r.codigo, titulo: r.nome }) }),
        texto: (r) => `${r.codigo} - ${r.nome}`,
    },
    {
        chave: "conta", rotulo: "Conta", ajuda: "Conta movimento (as de caixa não servem).",
        busca: () => ({
            titulo: "Conta movimento", endpoint: "/contas_movimento/", params: { tipo_conta__nin: "C" }, placeholder: "Nome, banco ou código", ordem: { campo: "nome", ordem: "asc" },
            item: (r) => ({ codigo: r.codigo, titulo: r.nome, subtitulo: [r.banco, r.agencia, r.conta].filter(Boolean).join(" · ") }),
        }),
        texto: (r) => `${r.codigo} - ${r.nome}`,
    },
    { chave: "plano_financeiro", rotulo: "Plano financeiro", ajuda: "Só planos operacionais.", busca: () => ({ ...configBuscaPlanoFinanceiro(), params: { ativo: "S", tipo: "O" } }), texto: textoPlanoFinanceiro },
    { chave: "centro_custo", rotulo: "Centro de custo", busca: () => configBuscaCentroCusto(), texto: textoCentroCusto },
];
const LISTAS = ["layout", "forma_lancamento", "tipo_valor", "tipo_comissao", "tipo_conciliacao"];
const campo = (chave) => $(`#tlc_${chave}`);

function referenciaHtml(r) {
    return `<div class="form-group col-md-6" data-ref="${r.chave}">
        <label for="tlc_${r.chave}_texto">${escapar(r.rotulo)}</label>
        <div class="input-group">
            <input type="text" id="tlc_${r.chave}_texto" class="form-control" readonly placeholder="Nenhum"><input type="hidden" id="tlc_${r.chave}">
            <div class="input-group-append">
                <button type="button" class="btn btn-outline-secondary btn-ref-buscar" data-campo="${r.chave}" title="Escolher ${escapar(r.rotulo.toLowerCase())}"><i class="fas fa-search"></i></button>
                <button type="button" class="btn btn-outline-secondary btn-ref-limpar" data-campo="${r.chave}" title="Limpar"><i class="fas fa-times"></i></button>
            </div>
        </div>${r.ajuda ? `<small class="form-text text-muted">${escapar(r.ajuda)}</small>` : ""}</div>`;
}

export function criarFormulario({ opcoes, aoGravar }) {
    const $m = $("#modal_tlc");
    let idAtual = 0;
    let gravando = false;
    $m.find("select[data-opcoes]").each(function () {
        $(this).html(opcoes[$(this).data("opcoes")].map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join(""));
    });
    $("#campos_financeiro").html(REFERENCIAS.map(referenciaHtml).join(""));

    const definir = (chave, codigo, texto) => { campo(chave).val(codigo || ""); $(`#tlc_${chave}_texto`).val(codigo ? texto : ""); };
    const aplicarConciliacao = () => {
        const sel = campo("tipo_conciliacao");
        const baixa = sel.val() === "BAIXA";
        REFERENCIAS.filter((r) => r.escondeNaBaixa).forEach((r) => $(`[data-ref="${r.chave}"]`).toggleClass("d-none", baixa));
        $("#titulo_financeiro").text(`Dados do lançamento financeiro · ${sel.find("option:selected").text()}`);
    };
    const aplicarForma = () => $("#ajuda_unico").toggleClass("d-none", campo("forma_lancamento").val() === "MANUAL");
    campo("tipo_conciliacao").on("change", aplicarConciliacao);
    campo("forma_lancamento").on("change", aplicarForma);

    $m.on("click", ".btn-ref-buscar", function () {
        const r = REFERENCIAS.find((x) => x.chave === $(this).data("campo"));
        abrirBusca({
            ...r.busca(),
            aoSelecionar: (reg) => {
                definir(r.chave, reg.codigo, r.texto(reg));
                // como o desktop: o tipo de pagamento traz a conta dele
                if (r.chave === "tipo_pagamento" && Number(reg.conta) > 0) definir("conta", reg.conta, `${reg.conta} - ${reg.nome_conta || ""}`);
            },
        });
    });
    $m.on("click", ".btn-ref-limpar", function () { definir($(this).data("campo"), "", ""); });

    function preencher(t) {
        const p = opcoes.padroes;
        $("#tlc_descricao").val(t ? t.descricao : "");
        campo("ativo").val(t ? (t.ativo ? "S" : "N") : "S");
        LISTAS.forEach((c) => {
            const v = t ? t[c] : p[c];
            if (v && !campo(c).find(`option[value="${v}"]`).length) campo(c).append(`<option value="${escapar(v)}">${escapar((t && t[`${c}_nome`]) || v)}</option>`);
            campo(c).val(v);
        });
        REFERENCIAS.forEach((r) => definir(r.chave, t ? t[r.chave] : 0, t ? `${t[r.chave]} - ${t[`${r.chave}_nome`]}` : ""));
        aplicarConciliacao();
        aplicarForma();
    }

    function historico(t) {
        const $bloco = $m.find(".historico-bloco").empty();
        const tpl = document.getElementById("tpl_historico");
        if (!t || !tpl || !tpl.innerHTML.trim()) return;
        $bloco.html(tpl.innerHTML);
        iniciarHistorico({ tabela: "tipo_lancamento_comis_marketplace", registroId: t.id });
    }

    function abrir(t = null) {
        idAtual = t ? t.id : 0;
        $("#titulo_tlc").text(t ? `Alterar tipo de lançamento ${t.id}` : "Novo tipo de lançamento");
        $("#subtitulo_tlc").text(t ? t.descricao : "Tipos de Lançamento de Comissão Marketplace");
        preencher(t);
        historico(t);
        $m.find(".is-invalid").removeClass("is-invalid");
        $("#btnGravarTlc").prop("disabled", !(t ? opcoes.pode.alterar : opcoes.pode.novo));
        $m.modal("show");
    }
    $m.on("shown.bs.modal", () => $("#tlc_descricao").trigger("focus"));

    $("#form_tlc").on("submit", async (e) => {
        e.preventDefault();
        if (gravando) return;
        const descricao = $("#tlc_descricao").val().trim();
        $("#tlc_descricao").toggleClass("is-invalid", !descricao);
        if (!descricao) { toastr["warning"]("Informe a descrição."); return; }
        const corpo = { descricao, ativo: campo("ativo").val() };
        LISTAS.forEach((c) => { corpo[c] = campo(c).val(); });
        REFERENCIAS.forEach((r) => { corpo[r.chave] = $(`[data-ref="${r.chave}"]`).hasClass("d-none") ? 0 : Number(campo(r.chave).val()) || 0; });
        gravando = true;
        const r = await api_requisicao(idAtual ? "PUT" : "POST", `/tipo_lancamento_comissao${idAtual ? `/${idAtual}` : ""}`, corpo);
        gravando = false;
        if (!r.ok) { avisarErroApi(r, "Gravar o tipo de lançamento"); return; }
        $m.modal("hide");
        toastr["success"](r.mensagem || "Gravado.");
        aoGravar(r.dados && r.dados.id);
    });

    return { abrir };
}
