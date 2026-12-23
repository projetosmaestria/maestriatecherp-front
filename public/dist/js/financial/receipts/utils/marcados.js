import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, janela, consultar, falhou, tabela as tabelaHtml } from "../../../helpers/acoes_registro.js";
import { baixarArquivo } from "../../../helpers/baixar_arquivo.js";

/*
 * Títulos marcados em Recebimentos (desktop: "Visualizar Selecionados" e "Layout RGBsys" da consulta).
 * A marcação vale para todas as páginas e filtros: a janela mostra tudo o que está marcado, com a quantidade e o total,
 * para desmarcar, baixar ou gerar o PDF.
 */

const LIMITE = 500;
const plural = (n) => `${n} título${n === 1 ? "" : "s"}`;

/** Janela dos marcados. desmarcar(codigo), aoBaixar(codigos): da listagem. */
export async function verMarcados({ codigos, desmarcar, aoBaixar, semRelatorio = "", semBaixa = "" }) {
    if (!codigos.length) return toastr["info"]("Marque os títulos na primeira coluna.");
    if (codigos.length > LIMITE) return toastr["warning"](`A janela mostra até ${LIMITE} títulos marcados. Desmarque alguns.`);
    const $m = janela("Títulos marcados", "Os marcados em todas as páginas", "modal-xl");
    let d;
    try {
        d = await consultar(`/contas_receber/?${new URLSearchParams({ situacao: "todos", limit: -1, codigos: codigos.join(","), ordem: JSON.stringify([{ campo: "vencimento", ordem: "asc" }]) })}`);
    } catch (r) { return falhou($m, r); }
    let lista = d.data;
    const nome = (t) => escapar((d.nome_exibido === "F" && String((t.cliente && t.cliente.apelido) || "").trim()) || (t.cliente && t.cliente.nome) || "");
    const aviso = (texto) => (texto ? `data-sem-permissao="${escapar(texto)}"` : "");
    $m.find(".modal-footer").html(`<button type="button" class="btn btn-light border" data-dismiss="modal">Fechar</button>
        <button type="button" class="btn btn-outline-secondary" id="mk_pdf" ${aviso(semRelatorio)}><i class="fas fa-file-pdf mr-1"></i>Gerar PDF</button>
        <button type="button" class="btn btn-primary" id="mk_baixar" ${aviso(semBaixa)}><i class="fas fa-hand-holding-usd mr-1"></i>Baixar</button>`);
    const desenhar = () => {
        const total = lista.reduce((s, t) => s + (Number(t.valor) || 0), 0);
        const linhas = lista.map((t) => `<tr><td class="grid-numero">${escapar(t.codigo)}</td><td><div class="grid-titulo">${nome(t)}</div><div class="grid-subtitulo">${escapar(t.documento || "")}${t.num_bloqueto ? ` · nosso nº ${escapar(t.num_bloqueto)}` : ""}</div></td>
            <td class="text-nowrap">${dataBr(t.data_lancamento)}</td><td class="text-nowrap">${dataBr(t.vencimento)}</td><td class="text-nowrap">${dataBr(t.data_pagamento)}</td><td class="text-right grid-numero">${moeda(t.valor)}</td>
            <td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-desmarcar="${escapar(t.codigo)}" title="Desmarcar" aria-label="Desmarcar o título ${escapar(t.codigo)}"><i class="fas fa-times"></i></button></td></tr>`);
        $m.find(".modal-body").html(`
            <div class="pd-indicadores mb-3"><div class="pd-indicador"><small>Marcados</small><strong>${lista.length}</strong></div><div class="pd-indicador"><small>Total</small><strong>${moeda(total)}</strong></div></div>
            <div class="table-responsive">${tabelaHtml([["Título"], ["Cliente e documento"], ["Lançamento"], ["Vencimento"], ["Recebimento"], ["Valor", 1], [""]], linhas, "Nenhum título marcado.")}</div>`);
        $m.find("#mk_pdf, #mk_baixar").prop("disabled", !lista.length);
    };
    desenhar();
    $m.on("click", "[data-desmarcar]", function () {
        const codigo = String($(this).data("desmarcar"));
        desmarcar(codigo);
        lista = lista.filter((t) => String(t.codigo) !== codigo);
        desenhar();
        $m.find("[data-desmarcar]").first().trigger("focus");
    });
    $m.on("click", "#mk_pdf:not([data-sem-permissao])", () => window.open(`${base()}/financial/receipts/selecionados?codigos=${lista.map((t) => t.codigo).join(",")}`, "_blank"));
    $m.on("click", "#mk_baixar:not([data-sem-permissao])", () => {
        const ids = lista.map((t) => String(t.codigo));
        $m.one("hidden.bs.modal", () => aoBaixar(ids)).modal("hide");
    });
    return undefined;
}

const dataHora = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(String(v || "")); return m ? `${m[3]}/${m[2]}/${m[1]} às ${m[4]}` : ""; };

/** Layout RGBsys (102.27): confere na API, avisa os já exportados e baixa o DP<ddmmaa>.txt. */
export async function exportarRgbsys(codigos) {
    if (!codigos.length) return toastr["info"]("Marque na primeira coluna os títulos que vão no arquivo do RGBsys.");
    const r = await api_requisicao("POST", "/contas_receber/exportar_rgbsys", { codigos, conferir: true });
    if (!r.ok) return avisarErroApi(r, "Não foi possível exportar para o RGBsys");
    const { quantidade, valor, nome, ja_exportados: antes } = r.dados;
    const itens = antes.slice(0, 10).map((t) => `<li>Título ${escapar(t.codigo)}${t.documento ? ` (${escapar(t.documento)})` : ""}: ${dataHora(t.data_hora)}${t.usuario ? ` por ${escapar(t.usuario)}` : ""}</li>`);
    if (antes.length > 10) itens.push(`<li>e mais ${antes.length - 10}</li>`);
    const c = await Swal.fire(antes.length ? {
        icon: "warning", title: "Títulos já exportados",
        html: `<p>${antes.length} de ${plural(quantidade)} já ${antes.length === 1 ? "foi exportado" : "foram exportados"} para o RGBsys:</p><ul class="text-left small">${itens.join("")}</ul><p class="mb-0">Exportar de novo pode duplicar os títulos no RGBsys.</p>`,
        showCancelButton: true, confirmButtonText: "Exportar de novo", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    } : {
        icon: "question", title: "Exportar para o RGBsys", html: `Gerar o arquivo ${escapar(nome)} com ${plural(quantidade)} (${moeda(valor)})?`,
        showCancelButton: true, confirmButtonText: "Exportar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return undefined;
    const feito = await baixarArquivo(`${base()}/financial/receipts/exportar_rgbsys`, { corpo: { codigos } });
    if (feito) toastr["success"](`Arquivo ${escapar(feito.nome)} gerado com ${plural(quantidade)}.`, "RGBsys");
    return undefined;
}
