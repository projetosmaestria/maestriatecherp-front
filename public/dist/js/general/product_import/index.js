import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, base } from "../../helpers/acoes_registro.js";

/*
 * Importação de Produtos (TFrmImportarProdutos do desktop). O front lê a planilha (general/product_import/ler), a API
 * mostra a prévia (POST /importacao_produtos/previa) e importa os produtos novos numa transação
 * (POST /importacao_produtos): linhas com erro ou já cadastradas ficam de fora.
 */

let planilha = null;
let previa = null;
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const indicador = (rotulo, valor, sub = "", cor = "") => `<div class="pd-indicador"><small>${rotulo}</small><strong class="${cor}">${valor}</strong>${sub ? `<small>${sub}</small>` : ""}</div>`;
const SELOS = { novo: '<span class="badge badge-success">Novo</span>', existente: '<span class="badge badge-secondary">Já cadastrado</span>', erro: '<span class="badge badge-danger">Erro</span>' };

function desenharCriar(c) {
    const grupo = (titulo, itens) => (itens.length ? `<div class="mb-2"><div class="small text-muted mb-1">${titulo} (${itens.length})</div><div class="criar-lista">${itens.map((t) => `<span>${escapar(t)}</span>`).join("")}</div></div>` : "");
    const html = [
        grupo("Grupos novos", c.grupos.map((g) => g.nome)),
        grupo("Subgrupos novos", c.subgrupos.map((s) => `${s.grupo} › ${s.nome}`)),
        grupo("Marcas novas", c.marcas.map((m) => m.nome)),
        grupo("Unidades novas", c.unidades.map((u) => `${u.sigla} - ${u.descricao}`)),
    ].join("");
    const faltam = [c.grupos.length && !previa.pode.grupo && "Produtos - Grupos > Novo (011.02)", c.subgrupos.length && !previa.pode.subgrupo && "Produtos - Subgrupos > Novo (012.02)",
        c.marcas.length && !previa.pode.marca && "Produtos - Marcas > Novo (010.02)"].filter(Boolean);
    $("#criar").html(html ? `<div class="border rounded p-2"><div class="font-weight-bold small mb-2">Também serão cadastrados</div>${html}
        ${faltam.length ? `<div class="text-danger small">Para importar, falta a permissão ${faltam.join(", ")}.</div>` : ""}</div>` : "");
    return faltam.length === 0;
}

function desenhar() {
    const r = previa.resumo;
    $("#card_conferencia").removeClass("d-none");
    $("#resumo").html([
        indicador("Linhas", numero(r.linhas)),
        indicador("Produtos novos", numero(r.novos), "serão importados", "text-success"),
        indicador("Já cadastrados", numero(r.existentes), r.existentes ? "ficam de fora" : ""),
        indicador("Com erro", numero(r.erros), r.erros ? "ficam de fora" : "", r.erros ? "text-danger" : ""),
        indicador("Com aviso", numero(r.avisos), r.avisos ? "confira" : "", r.avisos ? "text-warning" : ""),
    ].join(""));
    const permitido = desenharCriar(previa.criar);
    const filtro = $("#filtro_situacao").val();
    const linhas = previa.linhas.filter((l) => (filtro === "aviso" ? l.avisos.length : filtro ? l.situacao === filtro : true));
    $("#grid tbody").html(linhas.map((l) => {
        const msgs = [...l.erros.map((m) => `<div class="text-danger small">${escapar(m)}</div>`), ...l.avisos.map((m) => `<div class="text-warning small">${escapar(m)}</div>`)].join("");
        return `<tr class="${l.situacao === "erro" ? "table-danger" : ""}">
            <td class="grid-numero">${l.linha}</td>
            <td class="text-wrap" style="min-width:220px"><div class="grid-titulo">${escapar(l.descricao)}</div>
                <div class="grid-subtitulo">${[l.descricao_reduzida, l.identificacao1 && `ident. ${l.identificacao1}`, l.codigo_barras && `barras ${l.codigo_barras}`].filter(Boolean).map(escapar).join(" · ")}${l.produto ? ` · código ${l.produto}` : ""}</div></td>
            <td class="text-nowrap">${escapar(l.unidade)}</td>
            <td class="text-wrap">${escapar(l.grupo)}${l.subgrupo ? ` › ${escapar(l.subgrupo)}` : ""}</td>
            <td>${escapar(l.marca)}</td>
            <td class="text-wrap small">${escapar(l.tipo_nome)}</td>
            <td class="text-nowrap">${escapar(l.ncm)}</td>
            <td class="text-wrap" style="min-width:180px">${SELOS[l.situacao]}${msgs}</td></tr>`;
    }).join("") || '<tr><td colspan="8" class="text-center text-muted py-3">Nenhuma linha nesta situação.</td></tr>');
    const pode = r.novos > 0 && permitido;
    $("#btnImportar").prop("disabled", !pode).html(`<i class="fas fa-file-import mr-1"></i> Importar${r.novos ? ` ${numero(r.novos)} produto(s)` : ""}`);
}

async function conferir() {
    const r = await api_requisicao("POST", "/importacao_produtos/previa", { linhas: planilha.linhas, numeros: planilha.numeros });
    if (!r.ok) {
        previa = null;
        $("#card_conferencia").addClass("d-none");
        if (r.status === 422) return Swal.fire({ icon: "warning", title: "Planilha fora do modelo", text: r.mensagem });
        return avisarErroApi(r, "Não foi possível conferir a planilha");
    }
    previa = r.dados;
    $("#nome_arquivo").text(`· ${planilha.arquivo}`);
    desenhar();
}

async function lerEConferir() {
    const arquivo = $("#arquivo")[0].files[0];
    if (!arquivo) return toastr["info"]("Escolha a planilha.");
    const dados = new FormData();
    dados.append("arquivo", arquivo);
    const $b = $("#btnConferir").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Lendo…');
    let r;
    try {
        r = await fetch(`${base()}/general/product_import/ler`, { method: "POST", body: dados, headers: { "X-Requested-With": "XMLHttpRequest" } });
        planilha = await r.json().catch(() => null);
    } finally {
        $b.prop("disabled", false).html('<i class="fas fa-tasks mr-1"></i> Conferir planilha');
    }
    if (!r.ok || !planilha) return Swal.fire({ icon: "warning", title: "Não foi possível ler a planilha", text: (planilha && planilha.message) || "Confira o arquivo." });
    if (planilha.excedeu) toastr["warning"]("A planilha tem mais de 5.000 linhas; só as 5.000 primeiras foram lidas. Divida o arquivo.");
    await conferir();
}

async function importar() {
    const r0 = previa.resumo;
    const ok = await Swal.fire({
        icon: "question", title: "Importar produtos",
        html: `Importar <b>${numero(r0.novos)}</b> produto(s) novo(s)?${r0.existentes + r0.erros ? `<br><small>${numero(r0.existentes + r0.erros)} linha(s) já cadastradas ou com erro ficam de fora.</small>` : ""}`,
        showCancelButton: true, confirmButtonText: "Importar", cancelButtonText: "Voltar",
    });
    if (!ok.isConfirmed) return;
    const $b = $("#btnImportar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Importando…');
    const r = await api_requisicao("POST", "/importacao_produtos/", { linhas: planilha.linhas, numeros: planilha.numeros });
    if (!r.ok) { $b.prop("disabled", false).html('<i class="fas fa-file-import mr-1"></i> Importar'); return avisarErroApi(r, "Importar os produtos"); }
    const p = r.dados.produtos;
    const c = r.dados.criados;
    await Swal.fire({
        icon: "success", title: r.dados.message,
        html: `Códigos ${p[0].codigo}${p.length > 1 ? ` a ${p[p.length - 1].codigo}` : ""}.${[c.grupos.length && `${c.grupos.length} grupo(s)`, c.subgrupos.length && `${c.subgrupos.length} subgrupo(s)`,
            c.marcas.length && `${c.marcas.length} marca(s)`, c.unidades.length && `${c.unidades.length} unidade(s)`].filter(Boolean).join(", ").replace(/^(.)/, "<br>Cadastrados também: $1")}`,
    });
    await conferir();
}

$(function () {
    $("#arquivo").on("change", function () {
        $(this).next(".custom-file-label").text(this.files[0] ? this.files[0].name : "Nenhum arquivo escolhido");
        $("#card_conferencia").addClass("d-none");
    });
    $("#btnConferir").on("click", lerEConferir);
    $("#filtro_situacao").on("change", () => previa && desenhar());
    $("#btnImportar").on("click", importar);
});
