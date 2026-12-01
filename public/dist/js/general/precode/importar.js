import { consultarApi } from "../../helpers/api/consulta.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, base } from "../../helpers/acoes_registro.js";
import { montarEmpresas } from "./comum.js";

/*
 * Importar Produtos/Grades Precode (GET /precode/importacao/consulta e POST /precode/importacao), como o
 * uFrmImportarProdutoPrecode do desktop: consultar pelo SKU ou pelo código agrupador, conferir o que será cadastrado
 * e importar. Confirmações do cadastro (ex.: código de barras repetido) são perguntadas e reenviadas.
 */

let previa = null;

const novo = (codigo, texto) => (texto ? `${escapar(texto)}${codigo ? "" : ' <span class="badge badge-info selo-novo">será cadastrado</span>'}` : '<span class="text-muted">—</span>');

function desenhar(d) {
    const p = d.precode;
    const m = d.mapeamento;
    $("#card_previa").removeClass("d-none");
    $("#titulo_previa").html(`${d.tipo === "grade" ? '<span class="badge badge-primary mr-1">Grade</span>' : '<span class="badge badge-secondary mr-1">Produto</span>'}${escapar(p.titulo)}`);
    const variacoes = d.tipo === "grade" ? `<h3 class="h6 mt-3">Variações (${d.variacoes.length})</h3><div class="table-responsive"><table class="table table-sm grid-padrao">
        <thead><tr><th>SKU</th><th>EAN</th>${m.caracs.map((c) => `<th>${escapar(c.descricao)}</th>`).join("")}<th>Situação</th><th class="text-right">Fotos</th></tr></thead><tbody>
        ${d.variacoes.map((v) => `<tr class="${v.produto_existente ? "table-danger" : ""}"><td>${escapar(v.sku)}${v.produto_existente ? `<div class="small text-danger">já é o produto ${v.produto_existente}</div>` : ""}</td><td>${escapar(v.ean || "—")}</td>
            ${m.caracs.map((c) => `<td>${escapar(v.valores[c.tipo] || "")}</td>`).join("")}<td>${v.ativo ? "Ativo" : '<span class="text-muted">Inativo</span>'}</td><td class="text-right">${v.fotos}</td></tr>`).join("")}
        </tbody></table></div>` : "";
    const lista = (itens, classe) => (itens.length ? `<div class="alert ${classe} mb-2"><ul class="mb-0 pl-3">${itens.map((x) => `<li>${escapar(x)}</li>`).join("")}</ul></div>` : "");
    $("#previa").html(`${lista(d.problemas, "alert-danger")}${lista(d.avisos, "alert-warning")}
        <div class="row"><div class="col-lg-6"><dl>
            <dt>Código agrupador</dt><dd>${escapar(p.codigo_agrupador)}</dd>
            ${d.tipo === "produto" ? `<dt>SKU</dt><dd>${escapar(d.sku)}</dd><dt>Código de barras</dt><dd>${escapar(d.codigo_barras || "—")}</dd>` : ""}
            <dt>Título curto</dt><dd>${escapar(p.titulo_curto || "—")}</dd>
            <dt>Marca</dt><dd>${novo(m.marca, p.marca)}</dd>
            <dt>Categoria</dt><dd>${novo(m.categoria, p.categoria)}</dd>
            <dt>Grupo</dt><dd>${novo(m.grupo, p.subcategoria)}</dd>
            <dt>Subgrupo</dt><dd>${novo(m.subgrupo, p.categoria_final)}</dd>
            <dt>NCM</dt><dd>${escapar(p.ncm || "—")}</dd>
        </dl></div><div class="col-lg-6"><dl>
            <dt>Preço de venda</dt><dd>${moeda(d.preco_venda)} <span class="small text-muted">${p.preco_site > 0 ? "(preço do site)" : "(à vista)"}</span></dd>
            <dt>Custo</dt><dd>${moeda(p.preco_custo)}</dd>
            <dt>Peso</dt><dd>${Number(p.peso || 0).toLocaleString("pt-BR")} kg</dd>
            <dt>Medidas</dt><dd>${[p.largura, p.altura, p.profundidade].map((x) => Number(x || 0).toLocaleString("pt-BR")).join(" × ")} cm</dd>
            <dt>Garantia</dt><dd>${Number(p.garantia || 0)} mês(es)</dd>
            <dt>Fotos</dt><dd>${p.atributos.reduce((t, a) => t + a.fotos, 0)}</dd>
        </dl></div></div>${variacoes}`);
    $("#btnImportar").prop("disabled", !d.pode_importar).html(`<i class="fas fa-file-import mr-1"></i> Importar ${d.tipo === "grade" ? `a grade (${d.variacoes.length} produtos)` : "o produto"}`);
}

async function consultar() {
    const codigo = $("#codigo").val().trim();
    if (!codigo) { toastr["warning"]("O campo Código/SKU é obrigatório."); $("#codigo").trigger("focus"); return; }
    const $b = $("#btnConsultar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm"></span>');
    const r = await consultarApi("/precode/importacao/consulta", { empresa: $("#empresa").val(), codigo, tipo: $("#tipo").val() });
    $b.prop("disabled", false).html('<i class="fas fa-search mr-1"></i> Consultar');
    if (!r.ok) { previa = null; $("#card_previa").addClass("d-none"); avisarErroApi(r, "Consultar na Precode"); return; }
    previa = { ...r.dados, empresa: Number($("#empresa").val()), codigo, tipo_busca: $("#tipo").val() };
    desenhar(r.dados);
}

async function importar(confirmacoes = {}) {
    if (!previa) return;
    if (!Object.keys(confirmacoes).length) {
        const ok = await Swal.fire({ icon: "question", title: "Importar da Precode", html: `Cadastrar ${previa.tipo === "grade" ? `a grade <b>${escapar(previa.precode.titulo)}</b> com ${previa.variacoes.length} produto(s)` : `o produto <b>${escapar(previa.precode.titulo)}</b>`}?`, showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Voltar" });
        if (!ok.isConfirmed) return;
    }
    Swal.fire({ title: "Importando…", text: "Cadastrando e baixando as fotos.", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", "/precode/importacao", { empresa: previa.empresa, codigo: previa.codigo, tipo: previa.tipo_busca, confirmacoes });
    Swal.close();
    if (!r.ok && r.status === 409 && r.dados && r.dados.confirmar) {
        const c = await Swal.fire({ icon: "question", title: r.dados.titulo || "Confirme", text: r.mensagem, showCancelButton: true, confirmButtonText: "Importar assim mesmo", cancelButtonText: "Voltar" });
        if (c.isConfirmed) return importar({ ...confirmacoes, [`confirmar_${r.dados.confirmar}`]: true });
        return;
    }
    if (!r.ok) { avisarErroApi(r, "Importar da Precode"); return; }
    const d = r.dados;
    const link = d.tipo === "grade" ? `${base()}/general/grades/view/${d.codigo}` : `${base()}/general/products/view/${d.codigo}`;
    await Swal.fire({
        icon: "success", title: d.message,
        html: `${d.fotos.gravadas} foto(s) importada(s)${d.fotos.puladas ? `, ${d.fotos.puladas} não baixada(s)` : ""}.<br><a href="${link}">Abrir ${d.tipo === "grade" ? "a grade" : "o produto"} ${d.codigo}</a>`,
    });
    $("#codigo").val("").trigger("focus");
    $("#card_previa").addClass("d-none");
    previa = null;
}

$(async function () {
    const r = await consultarApi("/precode/importacao/opcoes");
    if (!r.ok) { avisarErroApi(r, "Importar da Precode"); return; }
    montarEmpresas(r.dados);
    $("#btnConsultar, #codigo").prop("disabled", !(r.dados.empresas || []).length);
    $("#form-consulta").on("submit", consultar);
    $("#empresa, #tipo").on("change", () => { $("#card_previa").addClass("d-none"); previa = null; });
    $("#btnImportar").on("click", () => importar());
});
