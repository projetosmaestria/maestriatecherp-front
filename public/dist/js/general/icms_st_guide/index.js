import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { consultarApi } from "../../helpers/api/consulta.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarFornecedor, textoFornecedor } from "../../helpers/buscas/fornecedor.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";

/*
 * Informações p/Guia Recolhimento ICMS-ST: lista das notas de compra (GET /guia_icms_st) com a situação da guia.
 * Clicar numa nota abre a guia dela (general/icms_st_guide/nota/{codigo}).
 */

const CHAVE_FILTROS = "guia_icms_st_filtros";
const ORDENACOES = { 0: "emissao", 1: "numero", 2: "fornecedor", 3: "total", 4: "guia" };
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };

const lerFiltros = () => ({
    texto: $("#filtro_texto").val().trim(), empresa: $("#filtro_empresa").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(),
    fornecedor: $("#filtro_fornecedor").val(), situacao: $("#filtro_situacao").val() || "todas",
});
function guardar() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), fornecedor_texto: $("#filtro_fornecedor_texto").val() })); } catch (e) { /* sem armazenamento */ }
}

function situacao(r) {
    if (r.pagamentos > 0) return ["com_pagamento", `Pagamento gerado${r.pagamentos > 1 ? ` (${r.pagamentos})` : ""}`];
    if (r.valor_guia > 0) return ["com_valores", "Com valores, sem pagamento"];
    return ["sem_guia", "Sem guia"];
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.empresa) partes.push(`Empresa ${$("#filtro_empresa option:selected").text()}`);
    if (f.de || f.ate) partes.push(`Emissão ${f.de ? `de ${dataBr(f.de)}` : ""} ${f.ate ? `até ${dataBr(f.ate)}` : ""}`.trim());
    if (f.fornecedor) partes.push(`Fornecedor ${$("#filtro_fornecedor_texto").val()}`);
    if (f.situacao !== "todas") partes.push($("#filtro_situacao option:selected").text());
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ") || "Últimos 90 dias";
}

$(async function () {
    const op = await consultarApi("/guia_icms_st/opcoes");
    if (!op.ok) { avisarErroApi(op, "Guia ICMS-ST"); return; }
    $("#filtro_empresa").append(op.dados.empresas.map((e) => `<option value="${e.codigo}">${escapar(e.texto)}</option>`).join(""));
    $("#filtro_situacao").html(Object.entries(op.dados.situacoes).map(([v, t]) => `<option value="${v}">${escapar(t)}</option>`).join(""));
    const salvo = lerSalvo();
    $("#filtro_texto").val(salvo.texto || "");
    $("#filtro_empresa").val(salvo.empresa || "");
    $("#filtro_de").val(salvo.de || "");
    $("#filtro_ate").val(salvo.ate || "");
    $("#filtro_fornecedor").val(salvo.fornecedor || "");
    $("#filtro_fornecedor_texto").val(salvo.fornecedor_texto || "");
    $("#filtro_situacao").val(salvo.situacao || "todas");

    $("#grid-lista").html(`<table id="datatable-guia-st" class="table grid-padrao">
        <thead><tr><th>Emissão</th><th class="text-right">Nota</th><th>Fornecedor</th><th class="text-right">Total da nota</th><th class="text-right">ICMS-ST da guia</th><th>Guia</th></tr></thead><tbody></tbody></table>`);
    let pedido = 0;
    const tabela = $("#datatable-guia-st").DataTable({
        responsive: true, autoWidth: false, processing: true, serverSide: true, searching: false, pageLength: 50, order: [[0, "desc"]],
        lengthMenu: [[25, 50, 100, 300], [25, 50, 100, 300]], language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: [
            { targets: [0], className: "text-nowrap", responsivePriority: 3 },
            { targets: [1], className: "text-right text-nowrap", responsivePriority: 1 },
            { targets: [2], responsivePriority: 2 },
            { targets: [3, 4], className: "text-right text-nowrap", responsivePriority: 5 },
            { targets: [5], orderable: false, className: "text-nowrap", responsivePriority: 4 },
        ],
        createdRow: (linha, dados) => { linha.dataset.codigo = dados[6]; },
        ajax: (data, callback) => {
            const o = data.order && data.order[0];
            const params = { ...lerFiltros(), offset: data.start, limit: data.length };
            if (o && ORDENACOES[o.column]) params.ordem = JSON.stringify([{ campo: ORDENACOES[o.column], ordem: o.dir }]);
            const meu = ++pedido;
            consultarApi("/guia_icms_st/", params).then((r) => {
                if (meu !== pedido) return;
                if (!r.ok) { callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); $("#resumo_filtros").text(""); avisarErroApi(r, "Guia ICMS-ST"); return; }
                $("#resumo_filtros").text(`${r.dados.total.toLocaleString("pt-BR")} nota${r.dados.total === 1 ? "" : "s"}`);
                callback({
                    draw: data.draw, recordsTotal: r.dados.total, recordsFiltered: r.dados.total,
                    data: r.dados.data.map((n) => {
                        const [classe, texto] = situacao(n);
                        return [
                            escapar(dataBr(n.emissao)),
                            `<b>${escapar(n.numero_nf)}</b><div class="grid-subtitulo">série ${escapar(n.serie || "")} · cód. ${n.codigo}</div>`,
                            `<div class="grid-titulo">${escapar(n.nome || "")}</div><div class="grid-subtitulo">${escapar(n.fornecedor)}${n.uf ? ` · ${escapar(n.uf)}` : ""} · empresa ${String(n.empresa).padStart(2, "0")}</div>`,
                            moeda(n.total), n.valor_guia ? moeda(n.valor_guia) : '<span class="text-muted">—</span>',
                            `<span class="selo-guia ${classe}">${texto}</span>`, n.codigo,
                        ];
                    }),
                });
            });
        },
    });
    const recarregar = () => { guardar(); tabela.ajax.reload(); };

    $("#datatable-guia-st tbody").on("click", "tr[data-codigo]", function (e) {
        if ($(e.target).closest(".dtr-control").length) return;
        window.location.href = `${base()}/general/icms_st_guide/nota/${this.dataset.codigo}`;
    });
    $(".filtro-recarrega").on("change", () => {
        if ($("#filtro_de").val() && $("#filtro_ate").val() && $("#filtro_de").val() > $("#filtro_ate").val()) { toastr["warning"]("A data inicial é maior que a final."); return; }
        recarregar();
    });
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#btnBuscarFornecedor").on("click", () => buscarFornecedor({ params: { ativo: "" }, aoSelecionar: (f) => { $("#filtro_fornecedor").val(f.codigo); $("#filtro_fornecedor_texto").val(textoFornecedor(f)); recarregar(); } }));
    $("#btnLimparFornecedor").on("click", () => { $("#filtro_fornecedor, #filtro_fornecedor_texto").val(""); recarregar(); });
    $("#btnLimparFiltros").on("click", () => {
        $("#filtro_texto, #filtro_empresa, #filtro_de, #filtro_ate, #filtro_fornecedor, #filtro_fornecedor_texto").val("");
        $("#filtro_situacao").val("todas");
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ORDENACOES[coluna] || "emissao", direcao, descricao_filtros: descreverFiltros() });
        abrirExportacao({ url: `${base()}/general/icms_st_guide/exportar/${formato}?${params}`, formato, tabela, titulo: "Guia ICMS-ST" });
    });
});
