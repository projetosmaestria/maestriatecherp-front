import { escapar, qtd, consultar, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Estoque de engenharia (item "Estoque Engenharia" da consulta de produtos do SAX desktop, uProdutoEstoqueEngenharia.pas),
 * mostrado na janela "Estrutura do produto" (utils/estrutura.js): estoque disponível de cada componente da estrutura
 * (1º nível, empresas liberadas) e a quantidade possível de produção do produto (a menor entre os componentes).
 * API GET /produto/:id/estrutura/estoque?setor= (009.08). Sem setor: a soma dos setores de estoque atual.
 */

function desenhar($alvo, d) {
    const un = escapar(d.unidade || "");
    const opcoes = ['<option value="">Todos os setores de estoque atual</option>'];
    let empresa = null;
    for (const s of d.setores) {
        if (s.empresa !== empresa) {
            if (empresa !== null) opcoes.push("</optgroup>");
            empresa = s.empresa;
            opcoes.push(`<optgroup label="${escapar(s.empresa)}">`);
        }
        opcoes.push(`<option value="${s.codigo}" ${d.setor === s.codigo ? "selected" : ""}>${escapar(s.nome)}</option>`);
    }
    if (empresa !== null) opcoes.push("</optgroup>");
    const linhas = d.componentes.map((c, i) => `
        <tr class="${i === d.limitante && d.componentes.length > 1 ? "table-warning" : ""}">
            <td style="white-space:normal"><div class="grid-titulo">${escapar(c.descricao ?? "Produto não encontrado")}${c.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativo</span>' : ""}${i === d.limitante && d.componentes.length > 1 ? '<span class="badge badge-warning ml-1" title="É o componente que limita a produção">Limita</span>' : ""}</div>
                <div class="grid-subtitulo">Cód. ${escapar(c.subproduto)}<span class="d-sm-none"> · ${qtd(c.consumo, 7)} ${escapar(c.unidade)} por unidade</span></div></td>
            <td class="text-right grid-numero text-nowrap d-none d-sm-table-cell">${qtd(c.consumo, 7)} ${escapar(c.unidade)}${Number(c.perda) ? `<div class="grid-subtitulo">com perda ${qtd(c.perda, 7)}</div>` : ""}</td>
            <td class="text-right grid-numero text-nowrap ${c.estoque <= 0 ? "text-danger" : ""}">${qtd(c.estoque, 3)} ${escapar(c.unidade)}</td>
            <td class="text-right grid-numero text-nowrap">${c.possivel === null ? "—" : qtd(c.possivel, 0)}</td>
        </tr>`);
    const destaque = d.possivel === null ? "" : `<div class="tela-resumo mb-2">Possível de produção: <b>${qtd(d.possivel, 0)} ${un}</b>${d.setor ? " neste setor" : ""}</div>`;
    $alvo.html(`
        <h6 class="font-weight-bold mb-2">Estoque de engenharia</h6>
        <div class="form-group mb-2" style="max-width:420px"><label for="es_estoque_setor">Setor</label><select id="es_estoque_setor" class="form-control">${opcoes.join("")}</select></div>
        ${destaque}
        ${tabela([["Componente"], ["Consumo por unidade", 1], ["Estoque", 1], ["Possível", 1]], linhas, "Este produto não tem estrutura.")
            .replace('<th class="text-right">Consumo por unidade</th>', '<th class="text-right d-none d-sm-table-cell">Consumo por unidade</th>')}
        <p class="ajuda mt-2 mb-0">Quantas unidades do produto o estoque de cada componente permite fazer (estoque ÷ consumo com a perda, só a parte inteira); a quantidade possível é a do componente que limita. Só os setores das empresas liberadas para você.</p>`);
}

/** Carrega e desenha a seção dentro de $alvo (o select de setor recarrega). */
export async function mostrarEstoqueEngenharia($alvo, codigo, setor = "") {
    $alvo.html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando o estoque de engenharia…</div>');
    let d;
    try {
        d = await consultar(`/produto/${encodeURIComponent(codigo)}/estrutura/estoque${setor ? `?setor=${encodeURIComponent(setor)}` : ""}`);
    } catch (r) {
        return $alvo.html(`<div class="alert alert-warning mb-0">${r && r.status === 403 ? r.mensagem : escapar((r && r.mensagem) || "Não foi possível calcular o estoque de engenharia agora.")}</div>`);
    }
    desenhar($alvo, d);
    $alvo.off("change.esEstoque").on("change.esEstoque", "#es_estoque_setor", function () { mostrarEstoqueEngenharia($alvo, codigo, $(this).val()); });
}
