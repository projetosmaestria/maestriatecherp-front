import { inicializarGrid, COLUNAS_ORDEM } from "./utils/listagem.js";

const CHAVE_STORAGE = "filtros_dre_modelos";
let dataTable = null;
let temporizadorBusca = null;

function lerFiltros() {
    return {
        texto: ($("#filtro_texto").val() || "").trim(),
        ativo: $("#filtro_ativo").val() || ""
    };
}

function salvarFiltros(filtros) {
    try {
        sessionStorage.setItem(CHAVE_STORAGE, JSON.stringify(filtros));
    } catch (e) {}
}

function restaurarFiltros() {
    try {
        const salvos = sessionStorage.getItem(CHAVE_STORAGE);
        if (!salvos) return;
        const f = JSON.parse(salvos);
        if (f.texto !== undefined) $("#filtro_texto").val(f.texto);
        if (f.ativo !== undefined) $("#filtro_ativo").val(f.ativo);
    } catch (e) {}
}

function atualizarResumo(total, filtros) {
    const badges = [];
    if (filtros.texto) {
        badges.push(`<span>Busca: <strong>"${filtros.texto}"</strong></span>`);
    }
    if (filtros.ativo === "S") {
        badges.push(`<span>Situação: <strong>Ativos</strong></span>`);
    } else if (filtros.ativo === "N") {
        badges.push(`<span>Situação: <strong>Inativos</strong></span>`);
    }

    const totalTxt = total === 1 ? "1 modelo encontrado" : `${total.toLocaleString("pt-BR")} modelos encontrados`;
    const resumoHtml = `
        <div class="d-flex align-items-center justify-content-between flex-wrap">
            <span class="text-muted font-weight-bold">${totalTxt}</span>
            <div class="tela-resumo-filtros">${badges.join(" ")}</div>
        </div>
    `;
    $("#resumo_filtros").html(resumoHtml);
}

function recarregarGrid() {
    if (!dataTable) return;
    salvarFiltros(lerFiltros());
    dataTable.ajax.reload();
}

$(document).ready(function() {
    restaurarFiltros();
    dataTable = inicializarGrid("#datatable-list-dre_models", lerFiltros, atualizarResumo);

    $("#filtro_texto").on("input", function() {
        clearTimeout(temporizadorBusca);
        temporizadorBusca = setTimeout(recarregarGrid, 400);
    });

    $("#filtro_ativo").on("change", function() {
        recarregarGrid();
    });

    // Exporta todos os registros com os filtros e a ordem atuais da grid (gerado no servidor)
    $(".btn-exportar").on("click", function(e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = (dataTable && dataTable.order()[0]) || [0, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: COLUNAS_ORDEM[coluna] || "codigo", direcao });
        const url = `${window.base_url || ""}/financial/dre_models/exportar/${formato}?${params}`;

        if (formato === "pdf") {
            window.open(url, "_blank");
        } else {
            toastr["info"]("Gerando o arquivo. O download começa em instantes.");
            location.href = url;
        }
    });

    $("#btnLimparFiltros").on("click", function() {
        $("#filtro_texto").val("");
        $("#filtro_ativo").val("S");
        try {
            sessionStorage.removeItem(CHAVE_STORAGE);
        } catch (e) {}
        recarregarGrid();
    });
});
