import { abrirBusca } from "../../../helpers/modal_busca.js";
import { abrirExportacao } from "../../../helpers/exportacao.js";

/*
 * Relatórios da listagem de imóveis (menu Exportar > Relatórios), com os modelos do SAX desktop:
 *   imoveis       — Relação de imóveis (relatorioImoveis.fr3);
 *   proprietarios — Imóveis por proprietário (relatorioBoxPorProprietario.fr3).
 * O modal escolhe os imóveis (filtrados ou selecionados), um proprietário opcional e as opções do modelo; o PDF é
 * gerado no servidor (Properties::relatorio) e, acima de 1.000 imóveis, em segundo plano (sino de notificações).
 */

const TITULOS = {
    imoveis: ["Relação de imóveis", "Imóveis por empresa, com áreas, valor do aluguel, situação e proprietários."],
    proprietarios: ["Imóveis por proprietário", "Um bloco por proprietário, com os imóveis, a quota e se ele é o principal em cada um."],
};
const textoValido = (t) => (/[\p{L}\p{N}]/u.test(String(t ?? "")) ? String(t).trim() : "");

export function ligarRelatorios({ tabela, lerFiltros, filtroAvancado, shopping }) {
    let modelo = "imoveis";
    $("#rel_linha_coeficientes").toggleClass("d-none", !shopping);

    $(".btn-relatorio").on("click", function (e) {
        e.preventDefault();
        modelo = $(this).data("modelo");
        const t = tabela();
        const selecionados = t ? t.column(0).checkboxes.selected().count() : 0;
        const filtrados = t ? t.page.info().recordsDisplay : 0;
        $("#titulo_relatorio").text(TITULOS[modelo][0]);
        $("#subtitulo_relatorio").text(TITULOS[modelo][1]);
        $("#rel_qtd_filtrados").text(`(${filtrados.toLocaleString("pt-BR")})`);
        $("#rel_qtd_selecionados").text(`(${selecionados.toLocaleString("pt-BR")})`);
        $("#rel_selecionados").prop("disabled", !selecionados);
        $(selecionados ? "#rel_selecionados" : "#rel_filtrados").prop("checked", true);
        $("#rel_opcoes_imoveis").toggleClass("d-none", modelo !== "imoveis");
        $("#modal_relatorio").modal("show");
    });

    $("#rel_buscar_proprietario").on("click", () => abrirBusca({
        titulo: "Proprietário (fornecedor)",
        endpoint: "/fornecedor/",
        placeholder: "Nome, CNPJ, cidade ou código",
        ordem: { campo: "codigo", ordem: "desc" },
        ordemBusca: { campo: "nome_exibicao", ordem: "asc" },
        item: (r) => ({
            codigo: r.codigo,
            titulo: textoValido(r.razao_social) || textoValido(r.nome_fantasia) || `Fornecedor ${r.codigo}`,
            subtitulo: textoValido(r.nome_fantasia) !== textoValido(r.razao_social) ? textoValido(r.nome_fantasia) : "",
            detalhes: [{ icone: "fa-id-card", texto: r.cnpj || "" }, { icone: "fa-map-marker-alt", texto: [r.cidade, r.estado].filter(Boolean).join(" - ") }],
        }),
        aoSelecionar: (r) => {
            $("#rel_proprietario").val(r.codigo);
            $("#rel_proprietario_texto").val(`${r.codigo} - ${textoValido(r.razao_social) || textoValido(r.nome_fantasia)}`);
        },
        aoLimpar: () => { $("#rel_proprietario").val(""); $("#rel_proprietario_texto").val(""); },
        temValor: () => !!$("#rel_proprietario").val(),
    }));
    $("#rel_limpar_proprietario").on("click", () => { $("#rel_proprietario").val(""); $("#rel_proprietario_texto").val(""); });

    $("#btn_gerar_relatorio").on("click", () => {
        const t = tabela();
        const soSelecionados = $("#rel_selecionados").is(":checked");
        const params = {};
        let total;
        if (soSelecionados) {
            params.ids = t.column(0).checkboxes.selected().toArray().join(",");
            total = params.ids.split(",").length;
        } else {
            Object.assign(params, lerFiltros());
            if (params.avancado) params.avancado_texto = filtroAvancado.descricao();
            if (params.filial) params.filial_nome = $("#filtro_filial option:selected").text();
            total = t ? t.page.info().recordsDisplay : 0;
        }
        if ($("#rel_proprietario").val()) {
            params.proprietario = $("#rel_proprietario").val();
            params.proprietario_nome = $("#rel_proprietario_texto").val();
        }
        if (modelo === "imoveis") {
            params.mostrar_proprietarios = $("#rel_mostrar_proprietarios").is(":checked") ? "S" : "N";
            params.mostrar_coeficientes = $("#rel_mostrar_coeficientes").is(":checked") ? "S" : "N";
        }
        $("#modal_relatorio").modal("hide");
        const url = `${window.base_url || ""}/realty/properties/exportar/${modelo}/pdf?${new URLSearchParams(params)}`;
        abrirExportacao({ url, formato: "pdf", total, titulo: TITULOS[modelo][0] });
    });
}
