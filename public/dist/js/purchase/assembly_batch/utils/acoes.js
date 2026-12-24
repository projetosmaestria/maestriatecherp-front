import { itensMenu, base, janela, tabela as tabelaHtml, escapar, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { informarLotesPendentes } from "../../../helpers/buscas/lote_serie.js";
import { linkPermitido } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" de Compras e Estoque > Lotes de montagem (linha da grid, rodapé da prévia e visualização).
 * Do desktop (u_consultaLoteMontagem.pas): Finalizar (063.07), Reabrir (063.08), Relatório (ficha do lote, 063.05;
 * custos com 063.09), Excluir (063.04) e as abas Produtos/Pedidos/Responsáveis (aqui janelas). Da web: Componentes do
 * lote e Movimentação de estoque do lote. Sem a permissão de um item (data-aviso-<ação> na .tela) ele aparece e o
 * clique mostra o aviso; a API confere de novo.
 */

const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const MAX_IMPRIMIR = 10;

/** HTML dos itens do menu para um lote (linha da API: codigo, situacao, qtde_produzida). */
export function menuAcoes(r) {
    const acoes = [["ver", "fa-eye", "Abrir o lote"]];
    if (r.situacao === "A") acoes.push(["alterar", "fa-pen", "Alterar"], ["finalizar", "fa-check-double", "Finalizar (movimentar o estoque)"]);
    if (r.situacao === "F") acoes.push(["reabrir", "fa-undo", "Reabrir (sem estornar o estoque)"]);
    if (r.situacao === "A" && !(Number(r.qtde_produzida) > 0)) acoes.push(["excluir", "fa-trash-alt", "Excluir"]);
    return itensMenu([
        ["Lote", acoes],
        ["Consultas", [
            ["componentes", "fa-cubes", "Componentes do lote"],
            ["pedidos", "fa-file-signature", "Pedidos dos produtos"],
            ["movimentacao", "fa-exchange-alt", "Movimentação de estoque do lote"],
            ["imprimir", "fa-print", "Imprimir a ficha do lote"],
        ]],
    ], { atributo: "acao-lote", codigo: r.codigo });
}

async function sucesso(res, titulo) {
    const avisos = ((res.dados && res.dados.avisos) || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({ icon: "success", title: titulo, html: `${escapar(res.dados.message)}${avisos ? `<ul class="text-left small mt-2 mb-0">${avisos}</ul>` : ""}`, confirmButtonColor: "#1e1d3f" });
}

/** Erro da API com a lista dos problemas (422) ou dos bloqueados (409), ou o aviso padrão. */
export function avisarErro(res, titulo) {
    const lista = res && res.dados ? res.dados.problemas || res.dados.bloqueados : null;
    if ((res.status === 422 || res.status === 409) && Array.isArray(lista) && lista.length) {
        return Swal.fire({ icon: "warning", title: titulo, html: `<p class="mb-1">${escapar(res.mensagem)}</p><ul class="text-left small mb-0">${lista.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(res, titulo);
}

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "Criar Montagem": mostra o que muda no pedido (total e avisos dos impostos) e devolve as chaves aceitas, ou null. */
async function confirmarTroca(confirmacoes) {
    const blocos = confirmacoes.map((c) => `
        <div class="text-left mb-3">
            <b>Pedido ${escapar(c.pedido)}</b>
            ${c.mudou_total ? `<div>O total passa de <b>${moeda(c.total_anterior)}</b> para <b>${moeda(c.total_novo)}</b> (${c.total_novo > c.total_anterior ? "+" : "−"} ${moeda(Math.abs(c.total_novo - c.total_anterior))}). As parcelas não mudam.</div>` : `<div>O total continua ${moeda(c.total_novo)}.</div>`}
            ${c.avisos.length ? `<div class="mt-1">No cálculo dos impostos:</div><ul class="small mb-0 pl-3">${c.avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : ""}
        </div>`).join("");
    const r = await Swal.fire({
        icon: "warning",
        title: "Confira a troca no pedido",
        html: `<p class="text-left mb-2">Os itens do pedido serão trocados pelo produto montado. Nada foi gravado ainda.</p>${blocos}`,
        showCancelButton: true, confirmButtonText: "Trocar e finalizar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    return r.isConfirmed ? confirmacoes.map((c) => c.chave) : null;
}

/**
 * POST /lote_montagem/:id/efetivar com os lotes/séries: quando a API pede os lotes (422 com lotes_necessarios: produto
 * montado e componentes que controlam lote sem separação no lote), abre a distribuição de cada item e repete com eles.
 * Em lote de "Criar Montagem", a API pode pedir a confirmação da troca no pedido (422 confirmar_montagem).
 * Devolve a resposta, ou null quando o usuário cancela (o lote continua aberto).
 */
async function efetivarComLotes(codigo) {
    let lotes = [];
    let confirmacoes = [];
    let r = null;
    for (let tentativa = 0; tentativa < 5; tentativa++) {
        r = await api_requisicao("POST", `/lote_montagem/${codigo}/efetivar`, { lotes, confirmacoes });
        if (r && !r.ok && r.dados && r.dados.codigo === "confirmar_montagem") {
            confirmacoes = await confirmarTroca(r.dados.confirmacoes || []);
            if (!confirmacoes) return null;
            continue;
        }
        const pedidos = r && !r.ok && r.status === 422 && r.dados && Array.isArray(r.dados.lotes_necessarios) ? r.dados.lotes_necessarios : [];
        if (!pedidos.length) return r;
        const escolhidos = await informarLotesPendentes(pedidos);
        if (!escolhidos) {
            toastr["warning"]("Os lotes/séries não foram informados: o lote de montagem continua aberto.", "Lote não finalizado");
            return null;
        }
        lotes = [...lotes, ...escolhidos.map((p) => ({ tipo: p.tipo === "acabado" ? "P" : "PU", item: p.item, seq: p.seq, lotes: p.lotes }))];
    }
    return r;
}

export async function finalizar(r, aoConcluir) {
    const parcial = Number(r.qtde_produzida) > 0;
    // Na grid, "produtos" é só o texto: busca o lote para saber se ele é de Criar Montagem
    let produtos = r.produtos;
    if (!Array.isArray(produtos)) {
        const lido = await api_requisicao("GET", `/lote_montagem/${r.codigo}`);
        produtos = lido.ok ? lido.dados.produtos : [];
    }
    const troca = produtos.filter((p) => p.criar_montagem && !(p.produzido >= p.quantidade)).map((p) => p.pedido).filter(Boolean);
    const c = await Swal.fire({
        icon: "question",
        title: `Finalizar o lote ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">Os produtos montados entram no estoque de <b>${escapar(r.setor_nome || `setor ${r.origem}`)}</b> e os componentes saem dele${parcial ? " (só o que ainda falta produzir: parte já foi produzida)" : ""}. Produto ou componente que controla lote/série pede os lotes.</p>
            ${troca.length ? `<p class="mb-2">Este lote é de <b>Criar Montagem</b>: os componentes saem do pedido ${escapar([...new Set(troca)].join(", "))} e o produto montado entra no lugar.</p>` : ""}
            <p class="small text-muted mb-0">Depois de finalizado, o lote só pode ser reaberto (a reabertura não estorna o estoque).</p>`,
        showCancelButton: true, confirmButtonText: "Finalizar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const res = await efetivarComLotes(r.codigo);
    if (!res) return;
    if (!res.ok) { avisarErro(res, `O lote ${r.codigo} não foi finalizado`); return; }
    await sucesso(res, "Lote finalizado");
    if (aoConcluir) aoConcluir(r.codigo);
}

export async function reabrir(r, aoConcluir) {
    const c = await Swal.fire({
        icon: "warning",
        title: `Reabrir o lote ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">O lote volta para <b>aberto</b> e pode ser alterado e finalizado de novo. Como no SAX desktop, <b>o estoque movimentado na finalização não é estornado</b>: ao finalizar de novo, só o que faltar produzir é movimentado. Em lote de "Criar Montagem", o pedido continua com o produto montado.</p>`,
        showCancelButton: true, confirmButtonText: "Reabrir", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/lote_montagem/${r.codigo}/reabrir`, {});
    if (!res.ok) { avisarErro(res, "Não foi possível reabrir"); return; }
    await sucesso(res, "Lote reaberto");
    if (aoConcluir) aoConcluir(r.codigo);
}

/** Exclui um ou vários lotes (tudo ou nada: com algum finalizado ou com produção, a API não exclui nenhum). */
export async function excluir(codigos, aoConcluir) {
    const lista = (Array.isArray(codigos) ? codigos : [codigos]).map(String).filter(Boolean);
    if (!lista.length) return;
    const c = await Swal.fire({
        icon: "warning",
        title: lista.length === 1 ? `Excluir o lote ${escapar(lista[0])}?` : `Excluir ${lista.length} lotes?`,
        text: "Os produtos, a composição e os responsáveis do lote também são excluídos. Só lote aberto e sem produção pode ser excluído.",
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Voltar", confirmButtonColor: "#b91c1c",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("DELETE", `/lote_montagem/${lista.join(",")}`);
    if (!res.ok) { avisarErro(res, res.status === 409 ? "Nenhum lote foi excluído" : "Não foi possível excluir"); return; }
    toastr["success"](res.mensagem || "Lote(s) excluído(s).", "Sucesso");
    if (aoConcluir) aoConcluir(lista);
}

/** Pergunta se a ficha sai com os custos (063.09) e abre o PDF. */
export async function imprimir(codigos) {
    const lista = (Array.isArray(codigos) ? codigos : [codigos]).map(String).filter(Boolean);
    if (!lista.length) return;
    if (lista.length > MAX_IMPRIMIR) { Swal.fire({ icon: "info", title: "Muitos lotes", text: `Imprima até ${MAX_IMPRIMIR} lotes por vez (${lista.length} selecionados).` }); return; }
    const c = await Swal.fire({
        icon: "question", title: lista.length === 1 ? `Ficha do lote ${escapar(lista[0])}` : `Ficha de ${lista.length} lotes`,
        input: "radio", inputOptions: { "": "Sem custos", 1: "Com os custos dos componentes (063.09)" }, inputValue: "",
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    window.open(`${base()}/purchase/assembly_batch/imprimir?${new URLSearchParams({ codigos: lista.join(","), custos: c.value || "" })}`, "_blank");
}

/** Janela com a composição de cada produto: quantidade, separado e montado. */
export function mostrarComponentes(d) {
    const $m = janela(`Componentes do lote ${escapar(d.codigo)}`, escapar(d.setor_nome || "Sem setor"), "modal-lg");
    const linhas = (d.produtos || []).flatMap((p) => [
        `<tr class="table-light"><td colspan="4"><b>${escapar(p.item)}. ${escapar(p.produto)} - ${escapar(p.descricao)}</b> <span class="text-muted">· ${qtd(p.quantidade)} ${escapar(p.unidade)} (produzido ${qtd(p.produzido)})</span></td></tr>`,
        ...(p.composicao.length ? p.composicao.map((c) => `<tr><td class="grid-numero">${escapar(c.subproduto)}</td><td>${escapar(c.descricao)}${c.controla_lote === "S" ? ' <span class="badge badge-light border">lote/série</span>' : ""}</td>
            <td class="text-right text-nowrap">${qtd(c.quantidade)} ${escapar(c.unidade)}</td><td class="text-right text-nowrap">${qtd(c.separada)} / ${qtd(c.montada)}</td></tr>`)
            : ['<tr><td colspan="4" class="text-muted">Sem composição: ao finalizar, só o produto montado entra no estoque.</td></tr>']),
    ]);
    $m.find(".modal-body").html(tabelaHtml([["Código"], ["Componente"], ["Quantidade", true], ["Separado / montado", true]], linhas, "O lote não tem produtos."));
}

/** Janela com os pedidos de venda dos produtos do lote (aba Pedidos do desktop). */
export function mostrarPedidos(d) {
    const $m = janela(`Pedidos dos produtos do lote ${escapar(d.codigo)}`, "", "modal-lg");
    const linhas = (d.pedidos || []).map((p) => `<tr><td><a ${linkPermitido(`${base()}/sales/details_view/${p.codigo}`, "pedido")} target="_blank" rel="noopener">${escapar(p.codigo)}</a></td>
        <td>${escapar(p.cliente_nome)}</td><td>${escapar(p.situacao)}</td><td class="text-right">${escapar(p.filial)}</td>
        <td>${(d.produtos || []).filter((x) => x.pedido === p.codigo).map((x) => `${escapar(x.produto)} - ${escapar(x.descricao)} (${qtd(x.quantidade)})`).join("<br>")}</td></tr>`);
    $m.find(".modal-body").html(tabelaHtml([["Pedido"], ["Cliente"], ["Situação"], ["Empresa", true], ["Produtos do lote"]], linhas, "Nenhum produto do lote está ligado a um pedido de venda."));
}

/** Janela com os movimentos de estoque gerados pelo lote; cada produto abre a Movimentação de estoque filtrada. */
export function mostrarMovimentacao(d) {
    const $m = janela(`Movimentação de estoque do lote ${escapar(d.codigo)}`, "Entradas do produto montado e saídas dos componentes", "modal-lg");
    const abrir = (m) => `<a href="#" class="lm-mov-produto" data-produto="${escapar(m.produto)}" data-texto="${escapar(`${m.produto} - ${m.descricao}`)}" title="Abrir a Movimentação de estoque deste produto">${escapar(m.produto)} - ${escapar(m.descricao)}</a>`;
    const linhas = (d.movimentos || []).map((m) => `<tr><td class="text-nowrap">${dataBr(m.data)} ${escapar(m.hora || "")}</td>
        <td>${m.ent_sai === "E" ? '<span class="badge badge-success">Entrada</span>' : '<span class="badge badge-secondary">Saída</span>'}</td>
        <td>${abrir(m)}</td><td>${escapar(m.setor_nome || m.setor)}</td><td class="text-right text-nowrap">${qtd(m.quantidade)}</td></tr>`);
    $m.find(".modal-body").html(tabelaHtml([["Data"], ["Tipo"], ["Produto"], ["Setor"], ["Quantidade", true]], linhas,
        d.situacao === "A" ? "O lote ainda não movimentou o estoque: os movimentos são gerados ao finalizar." : "Nenhum movimento de estoque encontrado para este lote."));
    $m.on("click", ".lm-mov-produto", function (e) {
        e.preventDefault();
        const aviso = document.querySelector(".tela") && document.querySelector(".tela").getAttribute("data-aviso-estoque");
        if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return; }
        try {
            const salvos = JSON.parse(sessionStorage.getItem("estoque_movimentacao_filtros") || "null") || {};
            sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({ ...salvos, produto: String($(this).data("produto")), produto_texto: String($(this).data("texto")), visao: "movimentos", lote: "" }));
        } catch (erro) { /* armazenamento indisponível: abre a tela sem o filtro */ }
        location.href = `${base()}/purchase/stock_movement`;
    });
}

/** Lote completo (resumo da API) para as janelas. */
export async function carregarLote(codigo) {
    const r = await api_requisicao("GET", `/lote_montagem/${codigo}/resumo`);
    if (!r.ok) throw r;
    return r.dados;
}

/**
 * Liga os cliques do menu. registro(codigo) devolve a linha do lote (ou a promessa dela); aoMudar(codigo) roda depois
 * de finalizar, reabrir ou excluir.
 */
export function ligarAcoes({ registro, aoMudar, aoExcluir }) {
    $(document).on("click", "[data-acao-lote]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-lote");
        const codigo = String($(this).data("codigo"));
        switch (acao) {
            case "ver": location.href = `${base()}/purchase/assembly_batch/view/${codigo}`; return;
            case "alterar": location.href = `${base()}/purchase/assembly_batch/edit/${codigo}`; return;
            case "imprimir": imprimir(codigo); return;
            case "excluir": excluir(codigo, aoExcluir || aoMudar); return;
            default:
        }
        const r = (await registro(codigo)) || { codigo };
        switch (acao) {
            case "finalizar": return finalizar(r, aoMudar);
            case "reabrir": return reabrir(r, aoMudar);
            default:
        }
        // Consultas em janela: precisam do lote completo
        let d = r;
        if (!Array.isArray(r.produtos)) {
            try { d = await carregarLote(codigo); } catch (erro) { falhou(janela(`Lote ${escapar(codigo)}`, ""), erro); return; }
        }
        if (acao === "componentes") mostrarComponentes(d);
        if (acao === "pedidos") mostrarPedidos(d);
        if (acao === "movimentacao") mostrarMovimentacao(d);
    });
}

export { consultar, MAX_IMPRIMIR };
