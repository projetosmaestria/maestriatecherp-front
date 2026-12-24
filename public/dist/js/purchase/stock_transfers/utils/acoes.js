import { itensMenu, base, janela, tabela as tabelaHtml, escapar } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Menu "Mais ações" de Compras e Estoque > Transferências entre setores (linha da grid, rodapé da prévia e
 * visualização). Do menu de contexto da consulta do desktop (TransferenciaEntreSetores.dfm): Efetuar, Cancelar,
 * Cancelar após efetuar (aqui "Estornar"), Copiar para nova, Visualizar produtos e Relatório. Da web: Alterar, abrir o
 * produto e a Movimentação de estoque. Sem a permissão de um item (data-aviso-<ação> na .tela) ele aparece e o clique
 * mostra o aviso; a API confere de novo.
 */

const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");

/** HTML dos itens do menu para uma transferência (linha da API: codigo, situacao). */
export function menuAcoes(r) {
    const acoes = [["ver", "fa-eye", "Abrir a transferência"], ["produtos", "fa-boxes", "Produtos e lotes desta transferência"]];
    if (r.situacao === "A") {
        acoes.push(["alterar", "fa-pen", "Alterar"], ["efetuar", "fa-check-double", "Efetuar (movimentar o estoque)"], ["cancelar", "fa-ban", "Cancelar"]);
    }
    if (r.situacao === "E") acoes.push(["estornar", "fa-undo", "Estornar (desfazer no estoque)"]);
    return itensMenu([
        ["Transferência", acoes],
        ["Outras", [
            ["copiar", "fa-copy", "Copiar para uma nova"],
            ["imprimir", "fa-print", "Imprimir (relatório da transferência)"],
            ["movimentacao", "fa-exchange-alt", "Movimentação de estoque do 1º produto"],
            ...(Number(r.producao) > 0 ? [["relatorio-op", "fa-industry", `Relatório da OP ${escapar(r.producao)}`]] : []),
        ]],
    ], { atributo: "acao-transf", codigo: r.codigo });
}

/** Mensagem de erro da API com a lista dos problemas (422) ou o aviso padrão. */
export function avisarErro(res, titulo) {
    const problemas = res && res.dados && Array.isArray(res.dados.problemas) ? res.dados.problemas : [];
    if (res.status === 422 && problemas.length > 1) {
        return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(res, titulo);
}

/**
 * Grava ou efetua e trata a confirmação de saldo (409 com confirmar: 'saldo'): mostra os avisos e, se o usuário
 * confirmar, repete com confirmar_saldo. Devolve o resultado final (ou null se o usuário desistiu).
 */
export async function comConfirmacaoDeSaldo(metodo, url, corpo) {
    let res = await api_requisicao(metodo, url, corpo);
    if (!res.ok && res.status === 409 && res.dados && res.dados.confirmar === "saldo") {
        const c = await Swal.fire({
            icon: "warning",
            title: "Confira o saldo da origem",
            html: `<p class="mb-2">${escapar(res.mensagem)}</p><ul class="text-left small mb-0">${(res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`,
            showCancelButton: true,
            confirmButtonText: "Continuar mesmo assim",
            cancelButtonText: "Voltar",
            confirmButtonColor: "#375265",
        });
        if (!c.isConfirmed) return null;
        res = await api_requisicao(metodo, url, { ...corpo, confirmar_saldo: true });
    }
    return res;
}

async function sucesso(res, titulo) {
    const avisos = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({ icon: "success", title: titulo, html: `${escapar(res.dados.message)}${avisos ? `<ul class="text-left small mt-2 mb-0">${avisos}</ul>` : ""}`, confirmButtonColor: "#375265" });
}

export async function efetuar(r, aoConcluir) {
    const c = await Swal.fire({
        icon: "question",
        title: `Efetuar a transferência ${escapar(r.codigo)}?`,
        html: `Os produtos saem do estoque de <b>${escapar(r.origem_nome || r.origem)}</b> e entram em <b>${escapar(r.destino_nome || r.destino)}</b>, com os lotes escolhidos. Você fica como o responsável. Depois de efetuada, a transferência só pode ser estornada.`,
        showCancelButton: true, confirmButtonText: "Efetuar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!c.isConfirmed) return;
    const res = await comConfirmacaoDeSaldo("POST", `/transferencia_setores/${r.codigo}/efetuar`, {});
    if (!res) return;
    if (!res.ok) { avisarErro(res, "Não foi possível efetuar"); return; }
    await sucesso(res, "Transferência efetuada");
    if (aoConcluir) aoConcluir(r.codigo);
}

export async function cancelar(r, aoConcluir) {
    const c = await Swal.fire({
        icon: "warning", title: `Cancelar a transferência ${escapar(r.codigo)}?`,
        text: "O estoque não é movimentado. A transferência cancelada não pode ser reaberta (use Copiar para uma nova, se precisar).",
        showCancelButton: true, confirmButtonText: "Cancelar a transferência", cancelButtonText: "Voltar", confirmButtonColor: "#b91c1c",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/transferencia_setores/${r.codigo}/cancelar`, {});
    if (!res.ok) { avisarErro(res, "Não foi possível cancelar"); return; }
    await sucesso(res, "Transferência cancelada");
    if (aoConcluir) aoConcluir(r.codigo);
}

export async function estornar(r, aoConcluir) {
    const c = await Swal.fire({
        icon: "warning",
        title: `Estornar a transferência ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">Os produtos voltam do estoque de <b>${escapar(r.destino_nome || r.destino)}</b> para <b>${escapar(r.origem_nome || r.origem)}</b>, com os mesmos lotes. Os movimentos originais continuam no histórico do estoque.</p>`,
        input: "textarea", inputLabel: "Motivo do estorno", inputPlaceholder: "Ex.: transferência feita para o setor errado",
        inputAttributes: { maxlength: 200, "aria-label": "Motivo do estorno" },
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo do estorno." : undefined),
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/transferencia_setores/${r.codigo}/estornar`, { motivo: String(c.value || "").trim() });
    if (!res.ok) { avisarErro(res, "Não foi possível estornar"); return; }
    await sucesso(res, "Transferência estornada");
    if (aoConcluir) aoConcluir(r.codigo);
}

export async function copiar(r) {
    const c = await Swal.fire({
        icon: "question", title: `Copiar a transferência ${escapar(r.codigo)}?`,
        text: "Será criada uma transferência nova, em aberto, com a data de hoje, os mesmos setores, produtos e lotes.",
        showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/transferencia_setores/${r.codigo}/copiar`, {});
    if (!res.ok) { avisarErro(res, "Não foi possível copiar"); return; }
    await sucesso(res, "Transferência copiada");
    location.href = `${base()}/purchase/stock_transfers/edit/${res.dados.codigo}`;
}

/** Pergunta os valores do relatório (como o desktop: sem valores, custo ou preço de venda) e abre o PDF. */
export async function imprimir(codigos) {
    const lista = (Array.isArray(codigos) ? codigos : [codigos]).map(String).filter(Boolean);
    if (!lista.length) return;
    const c = await Swal.fire({
        icon: "question", title: lista.length === 1 ? `Imprimir a transferência ${escapar(lista[0])}` : `Imprimir ${lista.length} transferências`,
        input: "radio", inputOptions: { "": "Sem valores", custo: "Com o custo (053.08)", preco: "Com o preço de venda (053.09)" }, inputValue: "",
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    if (!c.isConfirmed) return;
    window.open(`${base()}/purchase/stock_transfers/imprimir?${new URLSearchParams({ codigos: lista.join(","), valores: c.value || "" })}`, "_blank");
}

/** Janela com os produtos e os lotes (como "Visualizar produtos" do desktop). */
export function mostrarProdutos(d) {
    const $m = janela(`Produtos da transferência ${escapar(d.codigo)}`, `${escapar(d.origem_nome || "")} → ${escapar(d.destino_nome || "")}`, "modal-lg");
    const linhas = (d.itens || []).map((it) => `<tr><td class="grid-numero">${escapar(it.produto)}</td><td>${escapar(it.descricao)}</td>
        <td class="text-right">${qtd(it.quantidade)} ${escapar(it.unidade)}</td>
        <td>${(it.lotes || []).map((l) => `${escapar([l.lote, l.serie].filter(Boolean).join(" / "))} (${qtd(l.quantidade)})${l.validade ? ` <small class="text-muted">val. ${dataBr(l.validade)}</small>` : ""}`).join("<br>") || '<span class="text-muted">—</span>'}</td></tr>`);
    $m.find(".modal-body").html(tabelaHtml([["Código"], ["Produto"], ["Quantidade", true], ["Lotes/séries"]], linhas, "A transferência não tem produtos."));
}

function abrirMovimentacao(d) {
    const it = (d.itens || [])[0];
    if (!it) return;
    try {
        const salvos = JSON.parse(sessionStorage.getItem("estoque_movimentacao_filtros") || "null") || {};
        sessionStorage.setItem("estoque_movimentacao_filtros", JSON.stringify({ ...salvos, produto: String(it.produto), produto_texto: `${it.produto} - ${it.descricao || ""}`, visao: "movimentos", lote: "" }));
    } catch (erro) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/purchase/stock_movement`;
}

/** Relatório de transferências com tudo o que foi transferido para a OP, em qualquer data, com os produtos. */
function abrirRelatorioDaOp(d) {
    try {
        sessionStorage.setItem("relatorio_transferencias_filtros", JSON.stringify({ tipo: "T", data_inicial: "", data_final: "", producao: String(d.producao), produtos: true }));
    } catch (erro) { /* armazenamento indisponível: abre a tela sem o filtro */ }
    location.href = `${base()}/purchase/transfer_report`;
}

/**
 * Liga os cliques do menu. registro(codigo) devolve a transferência completa (com itens) ou a promessa dela;
 * aoMudar(codigo) roda depois de efetuar, cancelar ou estornar.
 */
export function ligarAcoes({ registro, aoMudar }) {
    $(document).on("click", "[data-acao-transf]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-transf");
        const codigo = String($(this).data("codigo"));
        const r = (await registro(codigo)) || { codigo };
        switch (acao) {
            case "ver": location.href = `${base()}/purchase/stock_transfers/view/${codigo}`; return;
            case "alterar": location.href = `${base()}/purchase/stock_transfers/edit/${codigo}`; return;
            case "produtos": return mostrarProdutos(r);
            case "efetuar": return efetuar(r, aoMudar);
            case "cancelar": return cancelar(r, aoMudar);
            case "estornar": return estornar(r, aoMudar);
            case "copiar": return copiar(r);
            case "imprimir": return imprimir(codigo);
            case "movimentacao": return abrirMovimentacao(r);
            case "relatorio-op": return abrirRelatorioDaOp(r);
            default:
        }
    });
}
