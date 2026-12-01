import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { base } from "../../../helpers/acoes_registro.js";

/*
 * Relatório de expedições (TRel_Expedicoes do desktop, 356.05): empresa, período de cadastro da expedição, situação,
 * responsável, transportadora, região, sub-região e agrupar por faturamento ou produto, em PDF ou planilha. Abre em outra aba.
 */

const escolhas = { responsavel: { codigo: 0, texto: "" }, transportadora: { codigo: 0, texto: "" }, regiao: { codigo: 0, texto: "" }, subregiao: { codigo: 0, texto: "" } };

function definir(id, codigo, texto = "") {
    escolhas[id] = { codigo: Number(codigo) || 0, texto: Number(codigo) ? texto : "" };
    $(`#rel_${id}_texto`).val(escolhas[id].texto);
}

const regiao = (id, titulo, endpoint) => () => abrirBusca({
    titulo, endpoint, placeholder: "Nome ou código", ordem: { campo: "nome", ordem: "asc" },
    item: (r) => ({ codigo: r.codigo, titulo: r.nome }), aoSelecionar: (r) => definir(id, r.codigo, `${r.codigo} - ${r.nome}`),
    aoLimpar: () => definir(id, 0), temValor: () => !!escolhas[id].codigo,
});

const BUSCAS = {
    responsavel: () => buscarColaborador({ titulo: "Responsável", aoSelecionar: (r) => definir("responsavel", r.codigo, textoColaborador(r)), aoLimpar: () => definir("responsavel", 0), temValor: () => !!escolhas.responsavel.codigo }),
    transportadora: () => buscarFornecedor({
        titulo: "Transportadora", params: { ativo: "S", ativ_empr: "P" }, aoSelecionar: (r) => definir("transportadora", r.codigo, textoFornecedor(r)),
        aoLimpar: () => definir("transportadora", 0), temValor: () => !!escolhas.transportadora.codigo,
    }),
    regiao: regiao("regiao", "Região", "/regiao/"),
    subregiao: regiao("subregiao", "Sub-região", "/subregiao/"),
};

function gerar() {
    const de = $("#rel_de").val();
    const ate = $("#rel_ate").val();
    if (de && ate && de > ate) { toastr["warning"]("O período está invertido: a data inicial é depois da final."); return; }
    const params = { agrupar: $("#rel_agrupar").val(), situacao: $("#rel_situacao").val(), de, ate, filial: $("#rel_filial").val(), filial_texto: $("#rel_filial option:selected").text() };
    Object.entries(escolhas).forEach(([id, e]) => { if (e.codigo) { params[id] = e.codigo; params[`${id}_texto`] = e.texto; } });
    const limpos = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined));
    if (!limpos.filial) delete limpos.filial_texto;
    window.open(`${base()}/general/expeditions/relatorio/${$("#rel_formato").val()}?${new URLSearchParams(limpos)}`, "_blank");
    $("#modal_relatorio").modal("hide");
}

/** Liga o botão "Relatório" ao modal. empresas: [{ codigo, texto }] (GET /expedicoes/filtros). */
export function ligarRelatorio(empresas = []) {
    $("#rel_filial").append(empresas.map((e) => `<option value="${e.codigo}">${$("<div>").text(e.texto).html()}</option>`).join(""));
    $("#btnRelatorio").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        $("#modal_relatorio").modal("show");
    });
    $(document).on("click", "[data-busca-rel]", function () { BUSCAS[$(this).data("busca-rel")](); });
    $(document).on("click", "[data-limpar-rel]", function () { definir($(this).data("limpar-rel"), 0); });
    $("#btn_gerar_relatorio").on("click", gerar);
}
