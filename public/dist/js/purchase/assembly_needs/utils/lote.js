import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, qtd, dataBr, base, janela, itensMenu as menuPadrao } from "../../../helpers/acoes_registro.js";
import { quantidadeMontar } from "./montar.js";

/*
 * Ligação das Necessidades de montagem com o lote de montagem (sem rota própria na API: grava pelo POST/PUT
 * /lote_montagem, que aplica a composição do pedido e as regras do lote):
 *   - "Gerar lote": guarda os itens marcados (setor, pedido, item, produto e Montar) no sessionStorage e abre o
 *     formulário de lote novo já preenchido, para revisar e salvar (063.02);
 *   - "Acrescentar a um lote aberto": escolhe um lote aberto do setor e abre o formulário de alteração dele com os
 *     itens acrescentados — o mesmo produto do mesmo pedido e item tem a quantidade atualizada, como o desktop (063.03);
 *   - abrirTrazerNecessidades(): a mesma consulta em janela, usada pelo botão "Trazer necessidades" do formulário do lote.
 * Um lote por seleção: todos os itens do mesmo setor de origem.
 */

export const CHAVE_LOTE = "lote_montagem_necessidades";
const registros = new Map();

export const lembrar = (o) => registros.set(String(o.chave), o);
export const registro = (chave) => registros.get(String(chave)) || null;

const MENSAGEM_NEGADO = { gerar: "gerar", acrescentar: "acrescentar", lotes: "lotes", produto: "produto" };
/** Sem a permissão da ação: mostra o "Acesso negado" (aviso gravado na .tela pela view) e devolve true. */
export function negado(acao) {
    const aviso = MENSAGEM_NEGADO[acao] ? avisoPermissao(acao) : "";
    if (!aviso) return false;
    Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso, confirmButtonColor: "#375265" });
    return true;
}

/** Itens do menu "Mais ações" de uma linha (e do rodapé da prévia). */
export function itensMenu(o) {
    return menuPadrao([
        ["Este item", [["previa", "fa-eye", "Ver a conta e a composição"], ["gerar", "fa-dolly-flatbed", "Gerar lote com este item"], ["acrescentar", "fa-plus-square", "Acrescentar a um lote aberto"]]],
        ["Abrir", [["produto", "fa-box", "Cadastro do produto"], ["lotes", "fa-list", "Lotes de montagem abertos do produto"]]],
    ], { atributo: "acao-necessidade", codigo: o.chave });
}

/** Selos do pedido e do produto, iguais na grid e na prévia. */
export function selosPedido(o) {
    const selos = [];
    if (o.destacar === "S") selos.push('<span class="badge badge-danger" title="Pedido destacado">destacado</span>');
    if (o.pronta_entrega === "S") selos.push('<span class="badge badge-success" title="Pedido de pronta entrega">pronta entrega</span>');
    return selos;
}
export function selosProduto(o) {
    if (Number(o.lote_criar_montagem) > 0) return [`<span class="badge badge-info" title="Este item é componente do lote de montagem ${escapar(o.lote_criar_montagem)}: quando o lote for finalizado, ele sai do pedido e o produto montado entra no lugar">Criar Montagem · lote ${escapar(o.lote_criar_montagem)}</span>`];
    if (o.tem_composicao === "N") return ['<span class="badge badge-warning" title="Sem composição na engenharia nem no pedido: ao finalizar o lote, nenhum componente sai do estoque">sem composição</span>'];
    if (o.composicao_personalizada === "S") return ['<span class="badge badge-light border" title="O item do pedido tem composição própria, diferente da engenharia do produto">composição do pedido</span>'];
    return [];
}

/** Itens para o lote: os marcados com "Montar" > 0. */
export function itensDe(chaves) {
    return chaves.map(registro).filter(Boolean).map((o) => ({
        chave: o.chave, pedido: o.pedido, sequencia: o.sequencia, produto: o.produto, descricao: o.descricao, unidade: o.unidade,
        setor: o.setor, setor_nome: o.setor_nome, cliente: o.cliente_nome, tem_composicao: o.tem_composicao, quantidade: quantidadeMontar(o),
    }));
}

/** Produto sem composição entra no lote, mas nenhum componente sai do estoque: avisa e deixa seguir. */
async function confirmarSemComposicao(itens) {
    const nomes = [...new Map(itens.filter((i) => i.tem_composicao === "N").map((i) => [i.produto, `${i.produto} - ${i.descricao}`])).values()];
    if (!nomes.length) return true;
    const r = await Swal.fire({
        icon: "warning",
        title: nomes.length === 1 ? "Produto sem composição" : `${nomes.length} produtos sem composição`,
        html: `<ul class="text-left mb-2">${nomes.slice(0, 8).map((n) => `<li>${escapar(n)}</li>`).join("")}${nomes.length > 8 ? `<li>e mais ${nomes.length - 8}</li>` : ""}</ul>
            <p class="small text-muted mb-0">Ao finalizar o lote, o produto montado entra no estoque e nenhum componente sai. Você pode informar a composição no formulário do lote ou no cadastro do produto.</p>`,
        showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
    });
    return r.isConfirmed;
}

/** Confere os itens antes de levar ao lote: setor escolhido, todos do mesmo setor e quantidade > 0. */
async function conferir(itens, setor) {
    if (!itens.length) {
        await Swal.fire({ icon: "info", title: "Nenhum item marcado", text: "Marque na grid os itens que vão para o lote.", confirmButtonColor: "#375265" });
        return null;
    }
    if (!setor) {
        await Swal.fire({ icon: "info", title: "Escolha o setor de origem", text: "O lote de montagem é de um setor só: escolha o setor de origem no filtro e marque os itens de novo.", confirmButtonColor: "#375265" });
        $("#filtro_setor").trigger("focus");
        return null;
    }
    const outros = itens.filter((i) => Number(i.setor) !== Number(setor));
    if (outros.length) {
        await Swal.fire({ icon: "warning", title: "Itens de outro setor", text: `${outros.length} ${outros.length === 1 ? "item marcado é" : "itens marcados são"} de pedido de outro setor. Desmarque-os ou troque o filtro de setor.`, confirmButtonColor: "#375265" });
        return null;
    }
    const validos = itens.filter((i) => i.quantidade > 0);
    const zerados = itens.length - validos.length;
    if (!validos.length) {
        await Swal.fire({ icon: "info", title: "Nada a montar", text: "Os itens marcados estão com Montar zerado. Informe a quantidade na coluna Montar.", confirmButtonColor: "#375265" });
        return null;
    }
    if (zerados) toastr["info"](`${zerados} ${zerados === 1 ? "item com Montar zerado ficou de fora" : "itens com Montar zerado ficaram de fora"}.`);
    return (await confirmarSemComposicao(validos)) ? validos : null;
}

function levar(destino, setor, itens, lote = 0) {
    try {
        sessionStorage.setItem(CHAVE_LOTE, JSON.stringify({ setor: Number(setor), lote, em: Date.now(), itens: itens.map(({ pedido, sequencia, produto, descricao, unidade, quantidade }) => ({ pedido, sequencia, produto, descricao, unidade, quantidade })) }));
    } catch (e) {
        Swal.fire("Lote de montagem", "Não foi possível guardar os itens no navegador (armazenamento bloqueado).", "error");
        return;
    }
    location.href = destino;
}

/** Abre o formulário de lote novo com os itens. */
export async function gerarLote(itens, setor) {
    if (negado("gerar")) return;
    const ok = await conferir(itens, setor);
    if (ok) levar(`${base()}/purchase/assembly_batch/create?necessidades=1`, setor, ok);
}

/** Escolhe um lote aberto do setor e abre o formulário dele com os itens acrescentados. */
export async function acrescentarLote(itens, setor) {
    if (negado("acrescentar")) return;
    const ok = await conferir(itens, setor);
    if (!ok) return;
    const $m = janela("Acrescentar a um lote aberto", `Lotes abertos do setor ${escapar(ok[0].setor_nome || setor)}`, "modal-lg");
    const r = await api_requisicao("GET", `/lote_montagem/?situacao=A&setor=${encodeURIComponent(setor)}&limit=50&ordem=${encodeURIComponent(JSON.stringify([{ campo: "codigo", ordem: "desc" }]))}`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível consultar os lotes abertos agora.")}</div>`);
        return;
    }
    const lotes = (r.dados && r.dados.data) || [];
    $m.find(".modal-body").html(lotes.length ? `<p class="small text-muted">Os itens entram no lote escolhido; o mesmo produto do mesmo pedido e item tem a quantidade atualizada. Você revisa e salva no formulário do lote.</p>
        <div class="list-group">${lotes.map((l) => `<button type="button" class="list-group-item list-group-item-action nm-escolher-lote" data-lote="${escapar(l.codigo)}">
            <div class="d-flex justify-content-between flex-wrap" style="gap:.5rem"><b>Lote ${escapar(l.codigo)}</b><span class="grid-subtitulo">aberto em ${dataBr(l.data_abertura)} ${escapar(l.hora_abertura || "")}</span></div>
            <div class="grid-subtitulo">${escapar(l.itens)} ${Number(l.itens) === 1 ? "produto" : "produtos"}${l.produtos ? ` · ${escapar(l.produtos)}${Number(l.itens) > 1 ? "…" : ""}` : ""}${l.usuario_nome ? ` · ${escapar(l.usuario_nome)}` : ""}</div>
        </button>`).join("")}</div>` : '<p class="text-muted mb-0">Nenhum lote aberto neste setor. Use "Gerar lote" para abrir um novo.</p>');
    $m.on("click", ".nm-escolher-lote", function () {
        levar(`${base()}/purchase/assembly_batch/edit/${encodeURIComponent($(this).data("lote"))}?necessidades=1`, setor, ok, Number($(this).data("lote")));
    });
}

/**
 * Formulário do lote > "Trazer necessidades": a consulta das necessidades do setor do lote em janela; os marcados
 * (com Montar > 0) voltam por aoTrazer([{ pedido, sequencia, produto, descricao, unidade, quantidade }]).
 */
export async function abrirTrazerNecessidades({ setor, setorNome = "", aoTrazer }) {
    const $m = janela("Trazer necessidades de montagem", `Itens de pedidos do setor ${escapar(setorNome || setor)} (com estoque e montagens)`, "modal-xl");
    const r = await api_requisicao("GET", `/necessidade_montagem/?setor=${encodeURIComponent(setor)}&limit=-1`);
    if (!r.ok) {
        $m.find(".modal-body").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível calcular as necessidades agora.")}</div>`);
        return;
    }
    const lista = (r.dados && r.dados.data) || [];
    if (!lista.length) {
        $m.find(".modal-body").html('<p class="text-muted mb-0">Nenhum item de pedido a montar neste setor.</p>');
        return;
    }
    const linhas = lista.map((o, i) => `<tr data-i="${i}">
        <td><input type="checkbox" class="nm-trazer" aria-label="Trazer o item ${escapar(o.sequencia)} do pedido ${escapar(o.pedido)}" ${o.necessidade > 0 ? "checked" : ""}></td>
        <td><b class="grid-numero">${escapar(o.pedido)}</b><span class="grid-subtitulo"> · item ${escapar(o.sequencia)}</span><div class="grid-subtitulo">${escapar(o.cliente_nome)}${o.previsao ? ` · prev. ${dataBr(o.previsao)}` : ""}</div></td>
        <td>${escapar(o.descricao)}${o.complemento ? `<div class="small">${escapar(o.complemento)}</div>` : ""}<div class="grid-subtitulo">${escapar(o.produto)}</div>${selosProduto(o).join(" ")}</td>
        <td class="text-right">${qtd(o.nao_faturado, 4)}</td>
        <td class="text-right">${qtd(o.em_lote, 4)}</td>
        <td class="text-right font-weight-bold">${qtd(o.necessidade, 4)}</td>
        <td class="text-right" style="min-width:110px"><input type="number" class="form-control form-control-sm text-right nm-trazer-qtd" min="0" step="${o.fracionavel === "N" ? "1" : "any"}" value="${o.montar}" aria-label="Montar"></td>
    </tr>`).join("");
    $m.find(".modal-body").html(`<p class="small text-muted">Marcados de início: os itens com necessidade. O mesmo produto do mesmo pedido e item que já está no formulário tem a quantidade atualizada.</p>
        <div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th><input type="checkbox" class="nm-trazer-todos" aria-label="Marcar todos"></th><th>Pedido</th><th>Produto</th>
        <th class="text-right">Não faturado</th><th class="text-right">Já em lote</th><th class="text-right">Necessidade</th><th class="text-right">Montar</th></tr></thead><tbody>${linhas}</tbody></table></div>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="nm_trazer_confirmar"><i class="fas fa-download mr-1"></i>Trazer marcados</button>');
    $m.on("change", ".nm-trazer-todos", function () { $m.find(".nm-trazer").prop("checked", $(this).is(":checked")); });
    $m.on("click", "#nm_trazer_confirmar", () => {
        const itens = [];
        $m.find("tbody tr").each(function () {
            if (!$(this).find(".nm-trazer").is(":checked")) return;
            const o = lista[Number($(this).data("i"))];
            const quantidade = Math.max(Number(String($(this).find(".nm-trazer-qtd").val()).replace(",", ".")) || 0, 0);
            if (quantidade > 0) itens.push({ pedido: o.pedido, sequencia: o.sequencia, produto: o.produto, descricao: o.descricao, unidade: o.unidade, quantidade });
        });
        if (!itens.length) { Swal.fire({ icon: "info", title: "Nada marcado", text: "Marque ao menos um item com Montar maior que zero." }); return; }
        $m.modal("hide");
        aoTrazer(itens);
    });
}
