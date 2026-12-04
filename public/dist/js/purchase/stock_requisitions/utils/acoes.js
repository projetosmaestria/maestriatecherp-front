import { itensMenu, base, janela, tabela as tabelaHtml, escapar } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { api_get } from "../../../helpers/api/get.js";
import { distribuirLotes, lotesConferem, resumoLotes } from "../../../helpers/buscas/lote_serie.js";
import { avisoPermissao } from "../../../helpers/permissao.js";

/*
 * Menu "Mais ações" de Compras e Estoque > Requisições (linha da grid, rodapé da prévia e visualização). Do menu de
 * contexto da consulta do desktop (Requisicoes.dfm): Efetuar (com o setor da baixa e os lotes), Aguardar entrada de
 * saldo, Cancelar, Cancelar após efetuar (aqui "Estornar"), Visualizar produtos e Relatório. Da web: Alterar, Voltar
 * para em aberto, Copiar para uma nova, abrir o produto e a Movimentação de estoque. "Corrigir movimentos" (053.10) não
 * existe no Maestria ERP. Sem a permissão de um item (data-aviso-<ação> na .tela) ele aparece e o clique mostra o aviso; a
 * API confere de novo.
 */

const qtd = (v) => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const pendente = (s) => s === "A" || s === "R";

/** HTML dos itens do menu para uma requisição (linha da API: codigo, situacao). */
export function menuAcoes(r) {
    const acoes = [["ver", "fa-eye", "Abrir a requisição"], ["produtos", "fa-boxes", "Produtos e lotes desta requisição"]];
    if (pendente(r.situacao)) acoes.push(["alterar", "fa-pen", "Alterar"], ["efetuar", "fa-check-double", "Efetuar (baixar o estoque)"]);
    if (r.situacao === "A") acoes.push(["aguardar", "fa-hourglass-half", "Aguardar entrada de saldo"]);
    if (r.situacao === "R") acoes.push(["reabrir", "fa-undo-alt", "Voltar para em aberto"]);
    if (pendente(r.situacao)) acoes.push(["cancelar", "fa-ban", "Cancelar"]);
    if (r.situacao === "E") acoes.push(["estornar", "fa-undo", "Estornar (devolver ao estoque)"]);
    return itensMenu([
        ["Requisição", acoes],
        ["Outras", [
            ["copiar", "fa-copy", "Copiar para uma nova"],
            ["imprimir", "fa-print", "Imprimir (relatório da requisição)"],
            ["movimentacao", "fa-exchange-alt", "Movimentação de estoque do 1º produto"],
        ]],
    ], { atributo: "acao-req", codigo: r.codigo });
}

/** Mensagem de erro da API com a lista dos problemas (422) ou o aviso padrão. */
export function avisarErro(res, titulo) {
    const problemas = res && res.dados && Array.isArray(res.dados.problemas) ? res.dados.problemas.map((p) => (typeof p === "string" ? p : p && p.motivo) || "") : [];
    if (res.status === 422 && problemas.length > 1) {
        return Swal.fire({ icon: "warning", title: titulo, html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
    }
    return avisarErroApi(res, titulo);
}

/** Efetua e trata a confirmação de saldo (409 com confirmar: 'saldo'): mostra os avisos e repete com confirmar_saldo. */
async function comConfirmacaoDeSaldo(metodo, url, corpo) {
    let res = await api_requisicao(metodo, url, corpo);
    if (!res.ok && res.status === 409 && res.dados && res.dados.confirmar === "saldo") {
        const c = await Swal.fire({
            icon: "warning",
            title: "Confira o saldo do setor da baixa",
            html: `<p class="mb-2">${escapar(res.mensagem)}</p><ul class="text-left small mb-0">${(res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>`,
            showCancelButton: true, confirmButtonText: "Continuar mesmo assim", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!c.isConfirmed) return null;
        res = await api_requisicao(metodo, url, { ...corpo, confirmar_saldo: true });
    }
    return res;
}

async function sucesso(res, titulo) {
    const avisos = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({ icon: "success", title: titulo, html: `${escapar(res.dados.message)}${avisos ? `<ul class="text-left small mt-2 mb-0">${avisos}</ul>` : ""}`, confirmButtonColor: "#1e1d3f" });
}

/* ------------------------------------------------------------------ efetuar: setor da baixa e lotes */

const ID_EFETUAR = "modal-efetuar-requisicao";

/** Espera o modal terminar de abrir/fechar (Bootstrap) antes de abrir o próximo. */
const quando = ($m, evento) => new Promise((ok) => $m.one(evento, () => ok()));

/**
 * Efetuar (Requisicoes.pas Efetuar + SetorBaixa.pas): escolhe o setor da baixa entre os liberados ao usuário, vê o
 * estoque real de cada produto nele e escolhe os lotes/séries dos produtos que controlam. Você fica como o responsável.
 */
export async function efetuar(r, aoConcluir) {
    const aviso = avisoPermissao("efetuar");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return; }
    const [s, detalhe] = await Promise.all([
        api_get("/requisicoes/setores_baixa").catch(() => null),
        r.itens && Array.isArray(r.itens) ? Promise.resolve(r) : api_requisicao("GET", `/requisicoes/${r.codigo}`).then((x) => (x.ok ? x.dados : null)),
    ]);
    if (!detalhe) { Swal.fire("Efetuar", "Não foi possível carregar a requisição agora. Tente novamente.", "error"); return; }
    const setores = s && Array.isArray(s.data) ? s.data : [];
    if (!setores.length) {
        Swal.fire({ icon: "info", title: "Nenhum setor para dar baixa", html: "Você não tem acesso a nenhum setor ativo para dar baixa. Peça a liberação em <b>Cadastros &gt; Colaboradores &gt; Busque o Vendedor &gt; Setores</b> (o supervisor tem acesso a todos)." });
        return;
    }
    const itens = (detalhe.itens || []).map((it) => ({ ...it, lotes: [] }));
    let posicao = new Map();

    $(`#${ID_EFETUAR}`).remove();
    $("body").append(`
        <div class="modal fade" id="${ID_EFETUAR}" tabindex="-1" role="dialog" aria-labelledby="${ID_EFETUAR}-titulo" aria-hidden="true" data-backdrop="static">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <div><h5 class="modal-title" id="${ID_EFETUAR}-titulo">Efetuar a requisição ${escapar(r.codigo)}</h5>
                            <div class="grid-subtitulo">Setor requisitante: ${escapar(detalhe.destino_nome || detalhe.destino || "")}</div></div>
                        <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                    </div>
                    <div class="modal-body">
                        <div class="form-group">
                            <label for="efetuar_setor">Setor da baixa <span class="text-danger">*</span></label>
                            <select id="efetuar_setor" class="form-control"><option value="">Selecione</option>
                                ${setores.map((x) => `<option value="${escapar(x.codigo)}"${Number(x.codigo) === Number(detalhe.destino) && setores.length > 1 ? "" : ""}>${escapar(`${x.codigo} - ${x.nome}`)}</option>`).join("")}</select>
                            <div class="ajuda">De onde os produtos saem do estoque${s.supervisor ? " (você é supervisor: todos os setores ativos)" : " (os setores liberados para você em Colaboradores &gt; Setores)"}.</div>
                        </div>
                        <div id="efetuar_itens"></div>
                        <p class="ajuda mb-0">Você fica como o responsável. Depois de efetuada, a requisição só pode ser estornada (o estoque volta para o setor da baixa).</p>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Voltar</button>
                        <button type="button" class="btn btn-primary" id="efetuar_confirmar"><i class="fas fa-check-double mr-1"></i> Efetuar</button>
                    </div>
                </div>
            </div>
        </div>`);
    const $m = $(`#${ID_EFETUAR}`);
    const setorAtual = () => Number($m.find("#efetuar_setor").val()) || 0;

    const desenhar = () => {
        $m.find("#efetuar_itens").html(itens.map((it, i) => {
            const p = posicao.get(Number(it.produto));
            const falta = p && it.quantidade_base > p.real + 1e-7;
            const ok = it.controla_lote !== "S" || lotesConferem(it.lotes, it.quantidade);
            return `<div class="border-bottom py-2" data-i="${i}">
                <div class="d-flex justify-content-between flex-wrap" style="gap:.5rem"><span>${escapar(it.produto)} - ${escapar(it.descricao)}${it.ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}</span>
                    <b class="text-nowrap">${qtd(it.quantidade)} ${escapar(it.unidade)}</b></div>
                ${setorAtual() && p ? `<div class="small ${falta ? "text-danger" : "text-muted"}">Estoque real no setor: ${qtd(p.real)} ${escapar(it.unidade_base)}${falta ? " (insuficiente)" : ""}${p.reservado > 0 ? ` · reservado em orçamentos: ${qtd(p.reservado)}` : ""}</div>` : ""}
                ${it.controla_lote === "S" ? `<div class="d-flex flex-wrap align-items-center mt-1" style="gap:.5rem">
                    <button type="button" class="btn btn-sm ${ok ? "btn-light border" : "btn-outline-warning"} efetuar-lotes"${setorAtual() ? "" : " disabled"}><i class="fas fa-layer-group mr-1"></i>Escolher lotes</button>
                    <span class="small ${ok ? "text-muted" : "text-warning"}">${it.lotes.length ? escapar(resumoLotes(it.lotes)) : setorAtual() ? "Escolha os lotes do setor da baixa" : "Escolha primeiro o setor da baixa"}${it.lotes.length && !ok ? " · a soma é diferente da quantidade" : ""}</span>
                </div>` : ""}
            </div>`;
        }).join(""));
    };

    $m.on("change", "#efetuar_setor", async () => {
        itens.forEach((it) => { it.lotes = []; });
        posicao = new Map();
        if (setorAtual()) {
            const p = await api_get("/requisicoes/produtos", { setor: setorAtual(), produtos: itens.map((it) => it.produto).join(",") }).catch(() => null);
            (p && Array.isArray(p.data) ? p.data : []).forEach((x) => { if (x.posicao) posicao.set(Number(x.codigo), x.posicao); });
        }
        desenhar();
    });
    $m.on("click", ".efetuar-lotes", async function () {
        const it = itens[Number($(this).closest("[data-i]").data("i"))];
        // Um modal por vez: fecha este, escolhe os lotes e volta
        $m.modal("hide");
        await quando($m, "hidden.bs.modal");
        const lotes = await distribuirLotes({ produto: { codigo: it.produto, descricao: it.descricao }, quantidade: it.quantidade, unidade: it.unidade, setor: setorAtual(), entSai: "S", lotes: it.lotes });
        if (lotes) it.lotes = lotes;
        desenhar();
        $m.modal("show");
    });
    $m.on("click", "#efetuar_confirmar", async () => {
        const pendencias = [];
        if (!setorAtual()) pendencias.push("Escolha o setor da baixa.");
        itens.filter((it) => it.controla_lote === "S" && !lotesConferem(it.lotes, it.quantidade)).forEach((it) => pendencias.push(`${it.produto} - ${it.descricao}: escolha os lotes/séries da quantidade ${qtd(it.quantidade)} ${it.unidade}.`));
        if (pendencias.length) {
            $m.modal("hide");
            await quando($m, "hidden.bs.modal");
            await Swal.fire({ icon: "warning", title: "Confira antes de efetuar", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
            $m.modal("show");
            return;
        }
        const corpo = {
            setor_baixa: setorAtual(),
            itens: itens.filter((it) => it.controla_lote === "S").map((it) => ({ produto: it.produto, lotes: it.lotes.map((l) => ({ lote_serie_id: l.lote_serie_id, quantidade: l.quantidade })) })),
        };
        $m.find("#efetuar_confirmar").prop("disabled", true);
        $m.modal("hide");
        await quando($m, "hidden.bs.modal");
        const res = await comConfirmacaoDeSaldo("POST", `/requisicoes/${r.codigo}/efetuar`, corpo);
        $m.find("#efetuar_confirmar").prop("disabled", false);
        if (!res) { $m.modal("show"); return; }
        if (!res.ok) { await avisarErro(res, "Não foi possível efetuar"); $m.modal("show"); return; }
        $m.remove();
        await sucesso(res, "Requisição efetuada");
        if (aoConcluir) aoConcluir(r.codigo);
    });
    desenhar();
    $m.modal("show");
    await quando($m, "shown.bs.modal");
    $m.find("#efetuar_setor").trigger("focus");
}

/* ------------------------------------------------------------------ demais ações */

async function mudarAguardando(r, marcar, aoConcluir) {
    const c = await Swal.fire({
        icon: "question",
        title: marcar ? `Requisição ${escapar(r.codigo)} aguardando entrada de saldo?` : `Voltar a requisição ${escapar(r.codigo)} para em aberto?`,
        text: marcar ? "Marca que o material ainda não tem saldo (o estoque não é movimentado). Ela continua podendo ser alterada, efetuada ou cancelada." : "Tira a marca de aguardando entrada de saldo.",
        showCancelButton: true, confirmButtonText: marcar ? "Aguardar entrada de saldo" : "Voltar para em aberto", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/requisicoes/${r.codigo}/${marcar ? "aguardar" : "reabrir"}`, {});
    if (!res.ok) { avisarErro(res, "Não foi possível mudar a situação"); return; }
    await sucesso(res, marcar ? "Aguardando entrada de saldo" : "Requisição em aberto");
    if (aoConcluir) aoConcluir(r.codigo);
}

export async function cancelar(r, aoConcluir) {
    const c = await Swal.fire({
        icon: "warning", title: `Cancelar a requisição ${escapar(r.codigo)}?`,
        text: "O estoque não é movimentado. A requisição cancelada não pode ser reaberta (use Copiar para uma nova, se precisar).",
        showCancelButton: true, confirmButtonText: "Cancelar a requisição", cancelButtonText: "Voltar", confirmButtonColor: "#b91c1c",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/requisicoes/${r.codigo}/cancelar`, {});
    if (!res.ok) { avisarErro(res, "Não foi possível cancelar"); return; }
    await sucesso(res, "Requisição cancelada");
    if (aoConcluir) aoConcluir(r.codigo);
}

export async function estornar(r, aoConcluir) {
    const c = await Swal.fire({
        icon: "warning",
        title: `Estornar a requisição ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">Os produtos voltam para o estoque de <b>${escapar(r.origem_nome || r.origem || "")}</b> (o setor da baixa), com os mesmos lotes. Os movimentos originais continuam no histórico do estoque.</p>`,
        input: "textarea", inputLabel: "Motivo do estorno", inputPlaceholder: "Ex.: o material não foi usado",
        inputAttributes: { maxlength: 200, "aria-label": "Motivo do estorno" },
        showCancelButton: true, confirmButtonText: "Estornar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo do estorno." : undefined),
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/requisicoes/${r.codigo}/estornar`, { motivo: String(c.value || "").trim() });
    if (!res.ok) { avisarErro(res, "Não foi possível estornar"); return; }
    await sucesso(res, "Requisição estornada");
    if (aoConcluir) aoConcluir(r.codigo);
}

export async function copiar(r) {
    const c = await Swal.fire({
        icon: "question", title: `Copiar a requisição ${escapar(r.codigo)}?`,
        text: "Será criada uma requisição nova, em aberto, com a data de hoje, o mesmo setor requisitante e os mesmos produtos (o setor da baixa e os lotes são escolhidos ao efetuar).",
        showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    const res = await api_requisicao("POST", `/requisicoes/${r.codigo}/copiar`, {});
    if (!res.ok) { avisarErro(res, "Não foi possível copiar"); return; }
    await sucesso(res, "Requisição copiada");
    location.href = `${base()}/purchase/stock_requisitions/edit/${res.dados.codigo}`;
}

/** Pergunta os valores do relatório (como o desktop: sem valores, custo ou preço de venda) e abre o PDF. */
export async function imprimir(codigos) {
    const lista = (Array.isArray(codigos) ? codigos : [codigos]).map(String).filter(Boolean);
    if (!lista.length) return;
    const c = await Swal.fire({
        icon: "question", title: lista.length === 1 ? `Imprimir a requisição ${escapar(lista[0])}` : `Imprimir ${lista.length} requisições`,
        input: "radio", inputOptions: { "": "Sem valores", custo: "Com o custo (053.08)", preco: "Com o preço de venda (053.09)" }, inputValue: "",
        showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
    });
    if (!c.isConfirmed) return;
    window.open(`${base()}/purchase/stock_requisitions/imprimir?${new URLSearchParams({ codigos: lista.join(","), valores: c.value || "" })}`, "_blank");
}

/** Janela com os produtos e os lotes (como "Visualizar produtos" do desktop). */
export function mostrarProdutos(d) {
    const $m = janela(`Produtos da requisição ${escapar(d.codigo)}`, `Setor requisitante: ${escapar(d.destino_nome || "")}${d.origem_nome ? ` · baixa: ${escapar(d.origem_nome)}` : ""}`, "modal-lg");
    const linhas = (d.itens || []).map((it) => `<tr><td class="grid-numero">${escapar(it.produto)}</td><td>${escapar(it.descricao)}</td>
        <td class="text-right">${qtd(it.quantidade)} ${escapar(it.unidade)}</td>
        <td>${(it.lotes || []).map((l) => `${escapar([l.lote, l.serie].filter(Boolean).join(" / "))} (${qtd(l.quantidade)})${l.validade ? ` <small class="text-muted">val. ${dataBr(l.validade)}</small>` : ""}`).join("<br>") || '<span class="text-muted">—</span>'}</td></tr>`);
    $m.find(".modal-body").html(tabelaHtml([["Código"], ["Produto"], ["Quantidade", true], ["Lotes/séries"]], linhas, "A requisição não tem produtos."));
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

/**
 * Liga os cliques do menu. registro(codigo) devolve a requisição completa (com itens) ou a promessa dela;
 * aoMudar(codigo) roda depois de efetuar, aguardar, reabrir, cancelar ou estornar.
 */
export function ligarAcoes({ registro, aoMudar }) {
    $(document).on("click", "[data-acao-req]", async function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-req");
        const codigo = String($(this).data("codigo"));
        const r = (await registro(codigo)) || { codigo };
        switch (acao) {
            case "ver": location.href = `${base()}/purchase/stock_requisitions/view/${codigo}`; return;
            case "alterar": location.href = `${base()}/purchase/stock_requisitions/edit/${codigo}`; return;
            case "produtos": return mostrarProdutos(r);
            case "efetuar": return efetuar(r, aoMudar);
            case "aguardar": return mudarAguardando(r, true, aoMudar);
            case "reabrir": return mudarAguardando(r, false, aoMudar);
            case "cancelar": return cancelar(r, aoMudar);
            case "estornar": return estornar(r, aoMudar);
            case "copiar": return copiar(r);
            case "imprimir": return imprimir(codigo);
            case "movimentacao": return abrirMovimentacao(r);
            default:
        }
    });
}
