import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, janela } from "../../../helpers/acoes_registro.js";

/*
 * "Atualizar custos e valores" do orçamento/OS em aberto (017.70; menu da consulta do desktop), pela grid (selecionados)
 * e pelo "Mais ações": a prévia mostra, item a item, o antes e o depois do preço (preço atual do cliente pelo serviço
 * único de preços), do desconto e do custo, e só grava depois de confirmar (POST /pedidos_venda/atualizar_valores).
 * Os parâmetros da empresa decidem preços e custos (Nunca / Sempre / Perguntar: com "Perguntar" a janela tem a escolha).
 * Manter o preço atual de um item exige 017.61; o desconto fica quando cabe no novo preço mínimo.
 */

const pct = (v) => `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const unit = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const mudou = (a, b, tol = 0.005) => Math.abs((Number(a) || 0) - (Number(b) || 0)) > tol;
const antesDepois = (a, b, fmt, tol) => (mudou(a, b, tol)
    ? `<span class="text-muted text-nowrap"><s>${fmt(a)}</s></span><div class="text-nowrap font-weight-bold">${fmt(b)}</div>`
    : `<span class="text-nowrap">${fmt(b)}</span>`);
// Na mesma linha (rodapé do registro): antes riscado, seta e depois em destaque
const antesDepoisLinha = (a, b, fmt, tol) => (mudou(a, b, tol)
    ? `<span class="text-nowrap"><s class="text-muted">${fmt(a)}</s><i class="fas fa-arrow-right text-muted mx-1" aria-hidden="true"></i><span class="sr-only">passa para</span><b>${fmt(b)}</b></span>`
    : `<span class="text-nowrap">${fmt(b)}</span>`);

function linhaItem(i, registro) {
    const manter = i.pode_manter
        ? (registro.pode_manter
            ? `<div class="custom-control custom-checkbox mt-1"><input type="checkbox" class="custom-control-input" id="manter_${registro.codigo}_${i.chave}" data-manter="${i.chave}" data-registro="${registro.codigo}">
               <label class="custom-control-label small" for="manter_${registro.codigo}_${i.chave}">Manter R$ ${unit(i.unitario_antes)}</label></div>`
            : '<div class="small text-muted mt-1" title="Manter o preço atual exige a permissão 017.61 (Alterar Valor Unitário do Produto)"><i class="fas fa-lock mr-1"></i>Manter o preço: sem permissão</div>')
        : "";
    return `<tr${i.muda_preco || i.muda_custo ? "" : ' class="text-muted"'}>
        <td><div class="grid-titulo">${escapar(i.descricao)}</div><div class="grid-subtitulo">${i.tipo === "S" ? "Serviço" : "Produto"} ${escapar(i.codigo)} · ${qtd(i.quantidade)} ${escapar(i.unidade || "")}</div>
            ${i.avisos.length ? `<div class="small text-secondary mt-1"><i class="fas fa-info-circle mr-1"></i>${i.avisos.map(escapar).join("; ")}</div>` : ""}${manter}</td>
        <td class="text-right">${antesDepois(i.unitario_antes, i.unitario, unit, 0.00005)}</td>
        <td class="text-right">${antesDepois(i.desconto_perc_antes, i.desconto_perc, pct, 0.005)}</td>
        <td class="text-right">${antesDepois(i.total_antes, i.total, moeda)}</td>
        <td class="text-right">${antesDepois(i.custo_medio_antes, i.custo_medio, unit, 0.00005)}</td>
    </tr>`;
}

function blocoRegistro(r) {
    const t = r.totais;
    const escolha = (campo, rotulo, regra) => (regra === "PERGUNTAR"
        ? `<div class="custom-control custom-switch mr-3"><input type="checkbox" class="custom-control-input" id="${campo}_${r.codigo}" data-escolha="${campo}" data-registro="${r.codigo}" ${r[campo] ? "checked" : ""}>
           <label class="custom-control-label" for="${campo}_${r.codigo}">${rotulo}</label></div>`
        : `<span class="badge badge-light border mr-3" title="Empresas > Parâmetros da empresa > Vendas">${rotulo}: ${regra === "NUNCA" ? "não (parâmetro da empresa)" : "sim"}</span>`);
    return `<section class="mb-4" data-bloco="${r.codigo}">
        <div class="d-flex flex-wrap align-items-baseline justify-content-between mb-2" style="gap:.5rem">
            <h6 class="mb-0">${escapar(r.nome)} · ${escapar(r.cliente_nome)}</h6>
            <div class="d-flex flex-wrap align-items-center">${escolha("precos", "Atualizar preços", r.regras.precos)}${escolha("custos", "Atualizar custos", r.regras.custos)}</div>
        </div>
        ${r.muda ? "" : '<div class="alert alert-light border py-2 mb-2"><i class="fas fa-check mr-1 text-success"></i>Preços e custos já estão atualizados.</div>'}
        <div class="table-responsive"><table class="table grid-padrao table-sm mb-2">
            <thead><tr><th>Item</th><th class="text-right">Unitário</th><th class="text-right">Desconto</th><th class="text-right">Total</th><th class="text-right">Custo unit.</th></tr></thead>
            <tbody>${r.itens.map((i) => linhaItem(i, r)).join("")}</tbody>
        </table></div>
        <div class="d-flex flex-wrap justify-content-end small" style="gap:1rem">
            <span>Itens: ${antesDepoisLinha(t.itens_antes, t.itens_depois, moeda)}</span>
            <span>Total do ${String(r.nome).startsWith("OS") ? "registro" : "orçamento"} (estimado): <b>${moeda(t.total_geral_estimado)}</b> <span class="text-muted">antes ${moeda(t.total_geral_antes)}</span></span>
        </div>
    </section>`;
}

async function previa($m, codigos, escolhas) {
    $m.find(".modal-body").html('<div class="text-muted"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando…</div>');
    const r = await api_requisicao("POST", "/pedidos_venda/atualizar_valores/previa", { codigos, ...escolhas });
    if (!r.ok) {
        $m.modal("hide");
        avisarErroApi(r, "Não foi possível calcular");
        return null;
    }
    const d = r.dados;
    const recusados = d.recusados.length
        ? `<div class="alert alert-warning"><b>Fora da atualização:</b><ul class="mb-0">${d.recusados.map((x) => `<li>${escapar(x.motivo)}</li>`).join("")}</ul></div>` : "";
    $m.find(".modal-body").html(`
        <p class="small text-muted">O preço novo é o preço atual do cliente (tabela, promoção em dia, cliente e forma de pagamento); o desconto de cada item fica quando cabe no novo preço mínimo.
        Os impostos e as parcelas são recalculados ao gravar (as parcelas na proporção do novo total).</p>
        ${recusados}${d.data.map(blocoRegistro).join("") || '<p class="text-muted mb-0">Nenhum registro para atualizar.</p>'}`);
    $m.find(".btn-confirmar").prop("disabled", !d.data.some((x) => x.muda));
    return d;
}

/** Abre a prévia e grava depois de confirmar. aoConcluir() recarrega a grid/prévia/página. */
export async function abrirAtualizacaoValores(codigos, aoConcluir = () => {}) {
    const lista = (Array.isArray(codigos) ? codigos : [codigos]).map(String).filter(Boolean);
    if (!lista.length) return toastr["info"]("Marque na grid os orçamentos para atualizar.");
    const $m = janela("Atualizar custos e valores", lista.length === 1 ? `Registro ${escapar(lista[0])}` : `${lista.length} registros`, "modal-xl");
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary btn-confirmar" disabled><i class="fas fa-sync-alt mr-1"></i>Atualizar</button>');
    let dados = await previa($m, lista, {});
    if (!dados) return;
    // "Perguntar": trocar a escolha recalcula a prévia daquele registro (todos juntos, para simplificar)
    $m.on("change", "[data-escolha]", async () => {
        const escolhas = {};
        $m.find("[data-escolha]").each(function () { escolhas[$(this).data("escolha")] = $(this).is(":checked") ? "S" : "N"; });
        dados = await previa($m, lista, escolhas) || dados;
        Object.entries(escolhas).forEach(([k, v]) => $m.find(`[data-escolha="${k}"]`).prop("checked", v === "S"));
    });
    $m.on("click", ".btn-confirmar", async function () {
        const registros = dados.data.filter((r) => r.muda).map((r) => {
            const escolha = (campo) => {
                const $c = $m.find(`[data-escolha="${campo}"][data-registro="${r.codigo}"]`);
                return $c.length ? ($c.is(":checked") ? "S" : "N") : undefined;
            };
            const manter = $m.find(`[data-manter][data-registro="${r.codigo}"]:checked`).map(function () { return Number($(this).data("manter")); }).get();
            return { codigo: r.codigo, versao: r.versao, manter, precos: escolha("precos"), custos: escolha("custos") };
        });
        if (!registros.length) return;
        $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Gravando…');
        const r = await api_requisicao("POST", "/pedidos_venda/atualizar_valores", { registros });
        $m.modal("hide");
        if (!r.ok) return avisarErroApi(r, "Não foi possível atualizar");
        const resultados = (r.dados && r.dados.resultados) || [];
        const falhas = resultados.filter((x) => !x.ok);
        aoConcluir();
        if (!falhas.length) return toastr["success"](r.mensagem || "Custos e valores atualizados.", "Sucesso");
        Swal.fire({
            icon: "warning", title: r.mensagem || "Alguns registros não foram atualizados",
            html: `<ul class="text-left mb-0">${falhas.map((x) => `<li><b>${escapar(x.codigo)}</b>: ${escapar(x.message)}${x.erros && x.erros.length ? `<ul>${x.erros.map((e) => `<li>${escapar(e)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul>`,
            confirmButtonColor: "#06afa8",
        });
    });
}
