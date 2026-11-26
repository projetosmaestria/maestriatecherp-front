import { api_get } from "../../helpers/api/get.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarGrupoProduto, textoGrupo } from "../../helpers/buscas/grupo.js";
import { escapar, base, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Exportar Produtos (u_exportarProdutos do desktop): filtros (grupo, subgrupo, marca, categoria, grade, recadastro,
 * ativos e destacados) e o download da planilha (general/precode/exportar/{csv|xlsx}).
 */

const definir = (campo, codigo, texto) => { $(`#${campo}`).val(codigo || ""); $(`#${campo}_nome`).val(codigo ? texto : ""); };

async function carregarSubgrupos(grupo) {
    const $s = $("#subgrupo").html('<option value="">Todos</option>').prop("disabled", !grupo);
    if (!grupo) return;
    const r = await api_get("/subgrupo/", { cod_grupo: grupo, limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    $s.append(((r && r.data) || []).map((x) => `<option value="${x.codigo}">${escapar(x.descricao)}</option>`).join(""));
}

const BUSCAS = {
    grupo: () => buscarGrupoProduto({ aoSelecionar: (g) => { definir("grupo", g.codigo, textoGrupo(g)); carregarSubgrupos(g.codigo); } }),
    marca: () => abrirBusca({
        titulo: "Marca", endpoint: "/marca/", placeholder: "Nome ou código", ordem: { campo: "descricao", ordem: "asc" },
        item: (m) => ({ codigo: m.codigo, titulo: m.descricao, subtitulo: `${Number(m.qtd_produtos) || 0} produto(s)` }),
        aoSelecionar: (m) => definir("marca", m.codigo, `${m.codigo} - ${m.descricao}`),
    }),
    grade: () => abrirBusca({
        titulo: "Grade", endpoint: "/grade/", placeholder: "Descrição ou código da grade", ordem: { campo: "codigo", ordem: "desc" }, ordemBusca: { campo: "descricao", ordem: "asc" },
        item: (g) => ({ codigo: g.codigo, titulo: g.descricao, subtitulo: `Grade ${g.codigo}${g.grupo_nome ? ` · ${g.grupo_nome}` : ""}` }),
        aoSelecionar: (g) => definir("grade", g.codigo, `${g.codigo} - ${g.descricao}`),
    }),
};

function filtros() {
    const f = {
        grupo: $("#grupo").val(), subgrupo: $("#subgrupo").val(), marca: $("#marca").val(), categoria: $("#categoria").val(), grade: $("#grade").val(),
        de: $("#de").val(), ate: $("#ate").val(), ativos: $("#ativos").is(":checked") ? "S" : "", destacados: $("#destacados").is(":checked") ? "S" : "",
    };
    const partes = [
        f.grupo && `Grupo ${$("#grupo_nome").val()}`, f.subgrupo && `Subgrupo ${$("#subgrupo option:selected").text()}`, f.marca && `Marca ${$("#marca_nome").val()}`,
        f.categoria && `Categoria ${$("#categoria option:selected").text()}`, f.grade && `Grade ${$("#grade_nome").val()}`,
        (f.de || f.ate) && `Recadastro ${f.de ? `de ${dataBr(f.de)}` : ""} ${f.ate ? `até ${dataBr(f.ate)}` : ""}`.trim(), f.ativos && "Só ativos", f.destacados && "Destacados no site",
    ].filter(Boolean);
    return { f, descricao: partes.join(" · ") || "Todos os produtos" };
}

$(async function () {
    const r = await api_get("/categoria/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null);
    $("#categoria").append(((r && r.data) || []).filter((c) => c.ativo !== "N").map((c) => `<option value="${c.codigo}">${escapar(c.descricao)}</option>`).join(""));
    $("#filtros").on("click", ".btn-buscar", function () { BUSCAS[this.dataset.campo](); });
    $("#filtros").on("click", ".btn-limpar", function () { definir(this.dataset.campo, 0, ""); if (this.dataset.campo === "grupo") carregarSubgrupos(0); });
    $(".btn-exportar").on("click", function () {
        const { f, descricao } = filtros();
        if (f.de && f.ate && f.de > f.ate) { toastr["warning"]("A data inicial do recadastro é maior que a final."); return; }
        const params = new URLSearchParams(Object.fromEntries(Object.entries({ ...f, descricao_filtros: descricao }).filter(([, v]) => v)));
        toastr["info"]("Gerando a planilha… pode levar alguns segundos com muitos produtos.");
        location.href = `${base()}/general/precode/exportar/${this.dataset.formato}?${params}`;
    });
});
