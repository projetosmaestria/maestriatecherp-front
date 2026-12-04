import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, qtd, base, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { buscarProduto, textoProduto } from "../../../helpers/buscas/produto.js";

/*
 * "Alterar item na engenharia" do Mais ações de Produtos (009.43), como o menu de contexto da consulta de produtos do
 * SAX desktop (u_trocaItemEngenharia.pas): o produto da linha é o componente que sai; a janela lista as estruturas
 * que o usam (todas marcadas), o usuário escolhe o novo componente pela busca compartilhada de produtos, confere a
 * prévia e confirma. A quantidade e a perda de cada estrutura ficam como estão; o custo dos produtos que usam o novo
 * componente é recalculado (com os preços pelas tabelas), como o desktop pergunta ao gravar.
 * API: GET /produto/:id/engenharia/troca, POST .../troca/previa e POST .../troca (422 com a lista dos problemas).
 */

const CADEADO = '<i class="fas fa-lock text-muted" title="Sem a permissão Visualizar custos (009.11)"></i>';
const quantidade = (v, un) => `${qtd(v, 7)}${un ? ` ${escapar(un)}` : ""}`;
const custo = (c) => (c.custo_medio === null || c.custo_medio === undefined ? CADEADO : moeda(c.custo_medio));
const nome = (c) => `${escapar(c.codigo)} - ${escapar(c.descricao || "")}`;
const detalhesComponente = (c) => [c.unidade ? `Unidade ${escapar(c.unidade)}${c.fracionavel === "N" ? " (não fracionável)" : ""}` : "Sem unidade de saída", `Custo médio ${custo(c)}`]
    .concat(c.ativo === "N" ? ['<span class="badge badge-secondary">Inativo</span>'] : []).join(" · ");

export async function abrirTrocaComponente(p) {
    const $m = janela("Alterar item na engenharia", `Cód. ${escapar(p.codigo)} · ${escapar(p.descricao || "")} · trocar este componente por outro nas estruturas`, "modal-lg");
    let d;
    try { d = await consultar(`/produto/${encodeURIComponent(p.codigo)}/engenharia/troca`); } catch (r) { return falhou($m, r); }
    const atual = d.componente;
    let novo = null;

    const linhas = d.usos.map((u) => `
        <tr data-produto="${escapar(u.produto)}">
            <td class="text-center" style="width:2.5rem"><input type="checkbox" class="tc-marcar" value="${escapar(u.produto)}" checked aria-label="Marcar ${escapar(u.descricao || u.produto)}"></td>
            <td><a href="${base()}/general/products/view/${encodeURIComponent(u.produto)}" target="_blank" rel="noopener" class="grid-titulo">${escapar(u.descricao ?? `Produto ${u.produto}`)}</a>${u.ativo === "N" ? '<span class="badge badge-secondary ml-1">Inativo</span>' : ""}
                <div class="grid-subtitulo">Cód. ${escapar(u.produto)} · item ${escapar(u.seq)}</div></td>
            <td class="text-right grid-numero text-nowrap">${quantidade(u.quantidade, atual.unidade)}${Number(u.perda) ? `<div class="grid-subtitulo">+ perda ${qtd(u.perda, 7)}</div>` : ""}</td>
        </tr>`).join("");

    $m.find(".modal-body").html(`
        <div class="border rounded p-2 mb-3">
            <div class="small text-muted">Componente a substituir</div>
            <div class="grid-titulo">${nome(atual)}</div>
            <div class="grid-subtitulo">${detalhesComponente(atual)}</div>
        </div>
        ${d.usos.length ? `
        <div class="form-group">
            <label for="tc_novo_texto" class="obrigatorio">Trocar por</label>
            <div class="input-group">
                <input type="text" id="tc_novo_texto" class="form-control" placeholder="Escolha o novo componente" readonly>
                <div class="input-group-append">
                    <button type="button" class="btn btn-outline-secondary" id="tc_buscar" title="Buscar produto" aria-label="Buscar produto"><i class="fas fa-search"></i></button>
                </div>
            </div>
            <div class="grid-subtitulo mt-1" id="tc_novo_info"></div>
            <small class="ajuda">A quantidade e a perda de cada estrutura são mantidas (como no SAX desktop); só o componente é trocado.</small>
        </div>
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-1" style="gap:.5rem">
            <label class="mb-0"><input type="checkbox" id="tc_todos" checked class="mr-1">Marcar todos</label>
            <span class="tela-resumo mb-0" id="tc_resumo"></span>
        </div>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-2">
            <thead><tr><th></th><th>Produto que usa o componente</th><th class="text-right">Quantidade</th></tr></thead>
            <tbody>${linhas}</tbody>
        </table></div>
        <div class="custom-control custom-checkbox mt-2">
            <input type="checkbox" class="custom-control-input" id="tc_recalcular" checked>
            <label class="custom-control-label" for="tc_recalcular">Recalcular o custo médio e os preços dos produtos que usam o novo componente</label>
        </div>
        <small class="ajuda d-block">Como no SAX desktop: o custo de cada produto passa a ser o da composição com o novo componente, e os preços seguem a regra de cada tabela.</small>
        <div class="alert alert-warning mt-3 mb-0 d-none" id="tc_problemas" role="alert"></div>`
        : '<div class="alert alert-info mb-0">Nenhum produto usa este na estrutura.</div>'}`);
    if (!d.usos.length) return;
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="tc_conferir"><i class="fas fa-exchange-alt mr-1"></i>Conferir e trocar</button>');

    const marcados = () => $m.find(".tc-marcar:checked").map((i, el) => Number(el.value)).get();
    const resumir = () => {
        const n = marcados().length;
        $m.find("#tc_resumo").text(`${n.toLocaleString("pt-BR")} de ${d.usos.length.toLocaleString("pt-BR")} produto${d.usos.length === 1 ? "" : "s"} marcado${n === 1 ? "" : "s"}`);
        $m.find("#tc_todos").prop("checked", n === d.usos.length).prop("indeterminate", n > 0 && n < d.usos.length);
        $m.find("#tc_conferir").html(`<i class="fas fa-exchange-alt mr-1"></i>Conferir e trocar${n ? ` (${n})` : ""}`);
    };
    const problemas = (lista) => {
        const $p = $m.find("#tc_problemas");
        if (!lista || !lista.length) return $p.addClass("d-none").empty();
        $p.removeClass("d-none").html(`<b>Corrija antes de trocar:</b><ul class="mb-0 pl-3">${lista.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`);
        $p[0].scrollIntoView({ block: "nearest" });
    };
    resumir();

    $m.on("change", "#tc_todos", function () { $m.find(".tc-marcar").prop("checked", this.checked); resumir(); problemas(null); });
    $m.on("change", ".tc-marcar", () => { resumir(); problemas(null); });
    $m.on("click", "#tc_buscar, #tc_novo_texto", () => buscarProduto({
        titulo: "Novo componente",
        detalhe: (x) => (Number(x.codigo) === Number(atual.codigo) ? "Componente atual" : ""),
        aoSelecionar: (x) => {
            novo = { codigo: Number(x.codigo), descricao: x.descricao };
            $m.find("#tc_novo_texto").val(textoProduto(x));
            $m.find("#tc_novo_info").html(x.unidade ? `Unidade ${escapar(x.unidade)}${atual.unidade && x.unidade !== atual.unidade ? ` <span class="text-warning">(o atual é ${escapar(atual.unidade)})</span>` : ""}` : "");
            problemas(null);
        },
        temValor: () => !!novo,
        aoLimpar: () => { novo = null; $m.find("#tc_novo_texto").val(""); $m.find("#tc_novo_info").empty(); },
    }));

    $m.on("click", "#tc_conferir", async function () {
        if (!novo) {
            problemas(["Escolha o novo componente."]);
            return $m.find("#tc_buscar").trigger("focus");
        }
        const corpo = { novo: novo.codigo, produtos: marcados(), recalcular_custo: $m.find("#tc_recalcular").is(":checked") };
        if (!corpo.produtos.length) return problemas(["Marque ao menos um produto para trocar o componente."]);
        const $b = $(this).prop("disabled", true);
        try {
            const r = await api_requisicao("POST", `/produto/${encodeURIComponent(p.codigo)}/engenharia/troca/previa`, corpo);
            if (r.status === 422 && r.dados && r.dados.problemas) return problemas(r.dados.problemas);
            if (!r.ok) return avisarErroApi(r, "Não foi possível conferir a troca");
            problemas(null);
            if (!await confirmar(r.dados, corpo.recalcular_custo)) return;
            const g = await api_requisicao("POST", `/produto/${encodeURIComponent(p.codigo)}/engenharia/troca`, corpo);
            if (g.status === 422 && g.dados && g.dados.problemas) return problemas(g.dados.problemas);
            if (!g.ok) return avisarErroApi(g, "Não foi possível trocar o componente");
            $m.modal("hide");
            await Swal.fire({ icon: "success", title: "Componente trocado", text: g.dados.message, confirmButtonColor: "#1e1d3f" });
        } finally {
            $b.prop("disabled", false);
        }
    });
}

/** Prévia antes de gravar: o que sai e o que entra em cada estrutura, os avisos e o recálculo do custo. */
async function confirmar(previa, recalcular) {
    const LIMITE = 12;
    const itens = previa.linhas.slice(0, LIMITE).map((l) => `<li><b>${escapar(l.produto)} - ${escapar(l.descricao || "")}</b>: ${quantidade(l.quantidade, previa.novo.unidade)}${Number(l.perda) ? ` + perda ${qtd(l.perda, 7)}` : ""}</li>`).join("");
    const mais = previa.linhas.length > LIMITE ? `<li class="text-muted">e mais ${previa.linhas.length - LIMITE} produto(s)</li>` : "";
    const avisos = previa.avisos.length ? `<div class="alert alert-warning small text-left mt-2 mb-0">${previa.avisos.map(escapar).join("<br>")}</div>` : "";
    const custoTexto = recalcular
        ? `O custo médio e os preços de ${previa.compostos_recalculo} produto(s) que usam o novo componente serão recalculados (e, em cascata, os que usam esses).`
        : "O custo dos produtos não será recalculado.";
    const r = await Swal.fire({
        icon: "question", title: "Confirmar a troca", width: 640,
        html: `<div class="text-left">
            <p class="mb-1">Trocar <b>${nome(previa.atual)}</b></p>
            <p class="mb-2">por <b>${nome(previa.novo)}</b> na estrutura de ${previa.produtos} produto(s):</p>
            <ul class="small pl-3 mb-2" style="max-height:220px;overflow:auto">${itens}${mais}</ul>
            <p class="small text-muted mb-0">${custoTexto} Ordens de produção já geradas não mudam.</p>${avisos}</div>`,
        showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f", focusCancel: true,
    });
    return r.isConfirmed;
}
