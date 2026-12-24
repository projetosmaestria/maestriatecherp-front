import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarColaborador, nomeColaborador } from "../../../helpers/buscas/colaborador.js";
import { menuAcoes, ligarAcoes, finalizar, avisarErro, mostrarMovimentacao } from "../utils/acoes.js";
import { seloSituacao, seloAutomatico, qtd, dataBr } from "../utils/listagem.js";
import { abrirTrazerNecessidades, CHAVE_LOTE } from "../../assembly_needs/utils/lote.js";

/*
 * Compras e Estoque > Lotes de montagem: um módulo para os três modos (create, edit e view).
 * Novo/alterar (CadLote.pas): setor de origem, data e hora de abertura (só com a 063.11), os produtos a montar (busca
 * compartilhada helpers/buscas/produto.js) com a quantidade, o pedido de venda, a observação e a composição — que vem
 * da engenharia × quantidade e pode ser ajustada só para o lote — e os responsáveis (helpers/buscas/colaborador.js).
 * Item com produção, componente montado ou lote/série separado (produção pelo desktop) fica travado: só a observação
 * muda. A API grava tudo numa transação e confere de novo. Itens de pedido (pedido + item, vindos das Necessidades de
 * montagem pelo "Gerar lote"/"Acrescentar a um lote aberto" de lá ou pelo "Trazer necessidades" daqui) usam a
 * composição personalizada do item do pedido (comp_orca), quando houver, e gravam a sequência do item. Visualizar: dados, produtos com a composição, movimentos de
 * estoque, Finalizar, "Mais ações" e o histórico de alterações.
 */

let modo = "create";
let alterado = false;
let itens = [];
let responsaveis = [];
let casas = 7;
let sequencia = 0;
const engenharia = new Map();
const composicaoPedido = new Map(); // "pedido:sequencia" => { produto, composicao (por unidade) }

const num = (v) => {
    const t = String(v ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!t) return 0;
    const n = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : 0;
};
const casasDe = (n) => { const s = String(n); return s.includes(".") ? s.split(".")[1].length : 0; };
const n7 = (v) => Math.round((Number(v) || 0) * 1e7) / 1e7;
const codigoAtual = () => Number($("#id").val()) || 0;
const setorAtual = () => Number($("#setor").val()) || 0;
const podeData = () => $("#pode_data").val() === "S";
const itemVazio = (extra = {}) => ({ uid: ++sequencia, item: 0, produto: null, quantidade: "", pedido: "", sequencia: 0, observacao: "", composicao: [], travado: false, produzido: 0, ...extra });
const agora = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return { dia: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, hora: `${p(d.getHours())}:${p(d.getMinutes())}` };
};

/* ------------------------------------------------------------------ produtos e composição */

/**
 * Dados dos produtos (unidade, lote/série, ativo), a composição da engenharia (por unidade) e, para os itens de pedido
 * (`pares` = ["pedido:sequencia"]), a composição personalizada do pedido (comp_orca, por unidade).
 */
async function dadosProdutos(codigos, pares = []) {
    if (!codigos.length) return new Map();
    const r = await api_get("/lote_montagem/produtos", { produtos: codigos.join(","), setor: setorAtual(), ...(pares.length ? { pedidos: pares.join(",") } : {}) }).catch(() => null);
    if (!r || !Array.isArray(r.data)) {
        Swal.fire("Produtos do lote", "Não foi possível consultar os produtos agora. Tente novamente.", "error");
        return null;
    }
    if (r.casas !== undefined) casas = Number(r.casas);
    r.data.forEach((p) => engenharia.set(Number(p.codigo), p.composicao || []));
    Object.entries(r.pedidos || {}).forEach(([k, v]) => composicaoPedido.set(k, v));
    return new Map(r.data.map((p) => [Number(p.codigo), p]));
}

/** Composição do item do pedido (quando há) ou da engenharia × quantidade (o que o lote grava quando o usuário não mexe). */
function composicaoPadrao(it) {
    const q = num(it.quantidade);
    const codigo = Number(it.produto && it.produto.codigo);
    const doPedido = Number(it.pedido) && Number(it.sequencia) ? composicaoPedido.get(`${Number(it.pedido)}:${Number(it.sequencia)}`) : null;
    const base = doPedido && Number(doPedido.produto) === codigo ? doPedido.composicao : (engenharia.get(codigo) || []);
    return base.map((c) => ({ ...c, quantidade: n7(c.quantidade * q), separada: 0, montada: 0 }));
}

function composicaoHtml(it) {
    if (!it.produto) return "";
    const linhas = it.composicao.map((c, i) => `<tr data-i="${i}">
        <td>${escapar(c.subproduto)} - ${escapar(c.descricao || "")}${c.controla_lote === "S" ? ' <span class="badge badge-light border">lote/série</span>' : ""}${c.montada > 0 ? ` <span class="badge badge-success">montado ${qtd(c.montada)}</span>` : ""}</td>
        <td class="text-right">${it.travado ? `${qtd(c.quantidade)} ${escapar(c.unidade || "")}` : `<input type="text" class="form-control form-control-sm text-right comp-quantidade" inputmode="decimal" aria-label="Quantidade do componente ${escapar(c.subproduto)}" value="${escapar(String(c.quantidade).replace(".", ","))}">`}</td>
        <td class="text-nowrap" style="width:1%">${it.travado ? "" : '<button type="button" class="btn btn-sm btn-light border comp-remover" title="Tirar este componente do lote"><i class="fas fa-times text-danger"></i></button>'}</td>
    </tr>`).join("");
    return `<div class="form-group">
        <label>Composição <small class="text-muted">(quantidade total para o lote)</small></label>
        ${linhas ? `<div class="table-responsive"><table class="table table-sm comp-lote mb-1"><tbody>${linhas}</tbody></table></div>` : '<div class="small text-warning mb-1">Sem composição: ao finalizar, só o produto montado entra no estoque.</div>'}
        ${it.travado ? "" : `<div class="d-flex flex-wrap" style="gap:.5rem">
            <button type="button" class="btn btn-sm btn-light border comp-adicionar"><i class="fas fa-plus mr-1"></i>Componente</button>
            <button type="button" class="btn btn-sm btn-light border comp-engenharia" title="Volta para a composição da engenharia (ou do item do pedido) × quantidade"><i class="fas fa-sync-alt mr-1"></i>${Number(it.pedido) && Number(it.sequencia) && composicaoPedido.has(`${Number(it.pedido)}:${Number(it.sequencia)}`) ? "Recalcular pela composição do pedido" : "Recalcular pela engenharia"}</button>
        </div>`}
    </div>`;
}

function linhaHtml(it, n) {
    const nome = it.produto ? `${it.produto.codigo} - ${it.produto.descricao}` : "";
    const trava = it.travado ? "disabled" : "";
    return `
        <div class="item-lote" data-uid="${it.uid}">
            <div class="d-flex flex-wrap align-items-center justify-content-between mb-1" style="gap:.5rem">
                <strong>Produto ${n + 1}${it.item ? ` <small class="text-muted">(item ${escapar(it.item)})</small>` : ""}${it.criar_montagem ? ' <span class="badge badge-info">Criar Montagem</span>' : ""}${it.travado && !(it.criar_montagem && !(Number(it.produzido) > 0)) ? ` <span class="badge badge-warning">produzido ${qtd(it.produzido)}</span>` : ""}</strong>
                ${it.travado ? "" : '<button type="button" class="btn btn-sm btn-light border item-remover" title="Remover este produto"><i class="fas fa-trash-alt text-danger mr-1"></i>Remover</button>'}
            </div>
            ${!it.travado ? "" : it.criar_montagem && !it.produzindo
                ? '<div class="ajuda mb-2">Item de Criar Montagem: os componentes são os itens do pedido, e só a observação pode mudar. Para mudar o resto, exclua o lote e crie a montagem de novo.</div>'
                : '<div class="ajuda mb-2">Este item já tem produção, componente montado ou lote/série separado: só a observação pode mudar.</div>'}
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label class="obrigatorio" for="item_produto_${it.uid}">Produto</label>
                        <div class="input-group">
                            <span id="item_produto_${it.uid}" class="form-control text-truncate ${it.travado ? "" : "item-produto"}" tabindex="0" role="button" title="${escapar(nome)}">${nome ? escapar(nome) : '<span class="text-muted">Escolher o produto</span>'}</span>
                            <div class="input-group-append"><button type="button" class="btn btn-default item-buscar" title="Escolher o produto" ${trava}><i class="fa fa-search"></i></button></div>
                        </div>
                        ${it.produto && it.produto.ativo === "N" ? '<div class="ajuda"><span class="badge badge-light border">Produto inativo</span></div>' : ""}
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_quantidade_${it.uid}" class="obrigatorio">Quantidade${it.produto ? ` <small class="text-muted">(${escapar(it.produto.unidade)})</small>` : ""}</label>
                        <input type="text" id="item_quantidade_${it.uid}" class="form-control text-right item-quantidade" inputmode="decimal" autocomplete="off" value="${escapar(it.quantidade)}" ${trava}>
                        ${it.produto ? `<div class="ajuda">${it.produto.fracionavel === "N" ? "Só números inteiros." : `Até ${casas} casas decimais.`}</div>` : ""}
                    </div>
                </div>
                <div class="col-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_pedido_${it.uid}">Pedido de venda</label>
                        <input type="text" id="item_pedido_${it.uid}" class="form-control item-pedido" inputmode="numeric" placeholder="Opcional" value="${escapar(it.pedido || "")}" ${trava}>
                        ${Number(it.pedido) && Number(it.sequencia) && !it.criar_montagem ? `<div class="ajuda">Item ${escapar(it.sequencia)} do pedido</div>` : ""}
                    </div>
                </div>
                <div class="col-12">
                    <div class="form-group">
                        <label for="item_obs_${it.uid}">Observação</label>
                        <input type="text" id="item_obs_${it.uid}" class="form-control item-obs" maxlength="255" value="${escapar(it.observacao || "")}">
                    </div>
                </div>
            </div>
            <div class="item-comp">${composicaoHtml(it)}</div>
        </div>`;
}

function resumo() {
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "produto" : "produtos"}` : "");
}

function desenhar() {
    $("#lista_itens").html(itens.length ? itens.map(linhaHtml).join("") : '<p class="text-muted mb-2">Nenhum produto. Use "Adicionar produto".</p>');
    resumo();
}

const linhaDe = (el) => itens.find((it) => it.uid === Number($(el).closest(".item-lote").data("uid")));
const atualizarComposicao = (it) => $(`.item-lote[data-uid="${it.uid}"] .item-comp`).html(composicaoHtml(it));

function escolherProduto(it) {
    if (it.travado) return;
    buscarProduto({
        titulo: "Produto a montar",
        aoSelecionar: async (p) => {
            const dados = await dadosProdutos([Number(p.codigo)]);
            const prod = dados && dados.get(Number(p.codigo));
            if (!prod) return;
            it.produto = prod;
            if (!num(it.quantidade)) it.quantidade = "1";
            it.composicao = composicaoPadrao(it);
            alterado = true;
            desenhar();
            $(`#item_quantidade_${it.uid}`).trigger("focus").trigger("select");
        },
    });
}

function adicionarComponente(it) {
    buscarProduto({
        titulo: "Componente do lote",
        aoSelecionar: async (p) => {
            if (Number(p.codigo) === Number(it.produto.codigo)) { Swal.fire({ icon: "info", title: "Componente inválido", text: "O produto não pode ser componente dele mesmo." }); return; }
            const existente = it.composicao.find((c) => Number(c.subproduto) === Number(p.codigo));
            if (existente) { Swal.fire({ icon: "info", title: "Componente já incluído", text: "Altere a quantidade na linha do componente." }); return; }
            const dados = await dadosProdutos([Number(p.codigo)]);
            const sub = dados && dados.get(Number(p.codigo));
            it.composicao.push({ subproduto: Number(p.codigo), descricao: sub ? sub.descricao : p.descricao, unidade: sub ? sub.unidade : "", controla_lote: sub ? sub.controla_lote : "N", quantidade: num(it.quantidade) || 1, separada: 0, montada: 0 });
            alterado = true;
            atualizarComposicao(it);
        },
    });
}

/* ------------------------------------------------------------------ responsáveis */

function desenharResponsaveis() {
    $("#lista_responsaveis").html(responsaveis.length
        ? responsaveis.map((r) => `<span class="badge badge-light border p-2" data-codigo="${escapar(r.codigo)}">${escapar(r.nome)} <button type="button" class="btn btn-link btn-sm p-0 ml-1 resp-remover" aria-label="Remover ${escapar(r.nome)}"><i class="fas fa-times text-danger"></i></button></span>`).join("")
        : '<span class="text-muted">Nenhum responsável.</span>');
}

/* ------------------------------------------------------------------ gravar */

function validar() {
    const pendencias = [];
    let primeiro = null;
    const marcar = (seletor, texto) => { pendencias.push(texto); if (!primeiro) primeiro = seletor; };
    if (!setorAtual()) marcar("#setor", "Escolha o setor de origem.");
    if (podeData() && !$("#data_abertura").val()) marcar("#data_abertura", "Informe a data de abertura.");
    if (!itens.some((it) => it.produto)) marcar("#btn_adicionar_item", "Informe ao menos um produto a montar.");
    itens.forEach((it, i) => {
        const n = i + 1;
        if (!it.produto) { marcar(`#item_produto_${it.uid}`, `Produto ${n}: escolha o produto (ou remova a linha).`); return; }
        if (it.travado) return;
        const q = num(it.quantidade);
        const nome = `Produto ${n} (${it.produto.descricao})`;
        if (it.produto.ativo === "N") marcar(`#item_produto_${it.uid}`, `${nome}: o produto está inativo.`);
        if (!(q > 0)) marcar(`#item_quantidade_${it.uid}`, `${nome}: a quantidade deve ser maior que zero.`);
        else if (it.produto.fracionavel === "N" && casasDe(q) > 0) marcar(`#item_quantidade_${it.uid}`, `${nome}: a unidade ${it.produto.unidade} não é fracionável; use número inteiro.`);
        else if (casasDe(q) > casas) marcar(`#item_quantidade_${it.uid}`, `${nome}: a quantidade aceita no máximo ${casas} casas decimais.`);
        if (String(it.pedido || "").trim() && !/^\d+$/.test(String(it.pedido).trim())) marcar(`#item_pedido_${it.uid}`, `${nome}: o pedido de venda é o número do pedido.`);
        it.composicao.forEach((c) => { if (!(num(c.quantidade) > 0)) marcar(`#item_quantidade_${it.uid}`, `${nome}: o componente ${c.subproduto} está com quantidade zero (remova-o ou informe a quantidade).`); });
    });
    return { pendencias, primeiro };
}

async function salvar() {
    const { pendencias, primeiro } = validar();
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Confira antes de salvar", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        if (primeiro) $(primeiro).trigger("focus");
        return;
    }
    const corpo = {
        setor: setorAtual(),
        ...(podeData() ? { data_abertura: $("#data_abertura").val(), hora_abertura: $("#hora_abertura").val() } : {}),
        responsaveis: responsaveis.map((r) => r.codigo),
        produtos: itens.filter((it) => it.produto).map((it) => ({
            ...(it.item ? { item: it.item } : {}),
            produto: it.produto.codigo, quantidade: num(it.quantidade), pedido: Number(it.pedido) || 0, sequencia: Number(it.pedido) ? Number(it.sequencia) || 0 : 0, observacao: String(it.observacao || "").trim(),
            ...(it.travado ? {} : { composicao: it.composicao.map((c) => ({ subproduto: c.subproduto, quantidade: num(c.quantidade) })) }),
        })),
    };
    $("#btn_salvar").prop("disabled", true);
    const res = await api_requisicao(modo === "edit" ? "PUT" : "POST", modo === "edit" ? `/lote_montagem/${codigoAtual()}` : "/lote_montagem", corpo);
    $("#btn_salvar").prop("disabled", false);
    if (!res.ok) { avisarErro(res, "Não foi possível gravar o lote"); return; }
    alterado = false;
    const extras = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({ icon: "success", title: "Lote gravado", html: `${escapar(res.dados.message)}${extras ? `<ul class="text-left small mt-2 mb-0">${extras}</ul>` : ""}`, confirmButtonColor: "#375265" });
    location.href = `${base()}/purchase/assembly_batch/view/${res.dados.codigo}`;
}

/* ------------------------------------------------------------------ iniciar (novo e alterar) */

async function carregarSetores() {
    const s = await api_get("/lote_montagem/setores").catch(() => null);
    const setores = s && Array.isArray(s.data) ? s.data : [];
    setores.filter((x) => x.ativo !== "N").forEach((x) => $("#setor").append(new Option(`${x.codigo} - ${x.nome}${x.filial ? ` (empresa ${x.filial})` : ""}`, x.codigo)));
    if (!setores.length) $("#setor").after('<div class="campo-alerta">Nenhum setor disponível para você: confira a Liberação de filial do seu cadastro.</div>');
}

async function iniciarEdicao() {
    await carregarSetores();
    const { dia, hora } = agora();
    $("#data_abertura, #hora_abertura").prop("readonly", !podeData());
    $("#ajuda_data").text(podeData() ? "Você pode alterar a data e a hora de abertura (permissão 063.11)." : "A data e a hora de abertura são as do momento da gravação; alterar exige a permissão 063.11 (Alterar data de abertura do lote).");
    if (modo === "edit") {
        const r = await api_requisicao("GET", `/lote_montagem/${codigoAtual()}`);
        if (!r.ok) { avisarErro(r, "Não foi possível abrir o lote"); return; }
        const d = r.dados;
        if (d.situacao !== "A") {
            await Swal.fire({ icon: "info", title: "Lote finalizado", text: `O lote ${d.codigo} está finalizado: só é possível alterar um lote aberto (reabra o lote, se precisar).` });
            location.href = `${base()}/purchase/assembly_batch/view/${d.codigo}`;
            return;
        }
        if (d.origem && !$("#setor").find(`option[value="${d.origem}"]`).length) $("#setor").append(new Option(`${d.origem} - ${d.setor_nome || ""} (inativo)`, d.origem));
        $("#setor").val(d.origem || "");
        if (d.produtos.some((p) => p.produzindo)) $("#setor").prop("disabled", true).after('<div class="ajuda">O setor não muda: o lote já tem produção.</div>');
        $("#data_abertura").val(d.data_abertura || dia);
        $("#hora_abertura").val(d.hora_abertura || hora);
        await dadosProdutos(d.produtos.map((p) => p.produto), d.produtos.filter((p) => p.pedido && p.sequencia).map((p) => `${p.pedido}:${p.sequencia}`));
        itens = d.produtos.map((p) => itemVazio({
            item: p.item, produto: { codigo: p.produto, descricao: p.descricao, unidade: p.unidade, ativo: p.ativo, controla_lote: p.controla_lote, fracionavel: p.fracionavel },
            quantidade: String(p.quantidade).replace(".", ","), pedido: p.pedido ? String(p.pedido) : "", sequencia: Number(p.sequencia) || 0, observacao: p.observacao, travado: p.travado, criar_montagem: p.criar_montagem, produzindo: p.produzindo, produzido: p.produzido,
            composicao: p.composicao.map((c) => ({ ...c, quantidade: c.quantidade })),
        }));
        responsaveis = d.responsaveis.slice();
        iniciarHistorico({ tabela: "cad_lote", registroId: d.codigo });
    } else {
        $("#data_abertura").val(dia);
        $("#hora_abertura").val(hora);
        itens = [itemVazio()];
    }
    desenhar();
    desenharResponsaveis();

    $("#setor").on("change", async () => {
        alterado = true;
        const codigos = itens.filter((it) => it.produto).map((it) => it.produto.codigo);
        if (codigos.length) { await dadosProdutos(codigos); desenhar(); }
    });
    $("#data_abertura, #hora_abertura").on("change", () => { alterado = true; });
    $("#btn_adicionar_responsavel").on("click", () => buscarColaborador({
        titulo: "Responsável pelo lote",
        aoSelecionar: (c) => {
            if (responsaveis.some((r) => Number(r.codigo) === Number(c.codigo))) { Swal.fire({ icon: "info", title: "Responsável já incluído", text: "Este responsável já está na lista." }); return; }
            responsaveis.push({ codigo: Number(c.codigo), nome: nomeColaborador(c) });
            alterado = true;
            desenharResponsaveis();
        },
    }));
    $("#lista_responsaveis").on("click", ".resp-remover", function () {
        const codigo = Number($(this).closest("[data-codigo]").data("codigo"));
        responsaveis = responsaveis.filter((r) => Number(r.codigo) !== codigo);
        alterado = true;
        desenharResponsaveis();
    });
    $("#btn_adicionar_item").on("click", () => {
        const it = itemVazio();
        itens.push(it);
        desenhar();
        escolherProduto(it);
    });
    $("#lista_itens")
        .on("click", ".item-buscar, .item-produto", function () { escolherProduto(linhaDe(this)); })
        .on("keydown", ".item-produto", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherProduto(linhaDe(this)); } })
        .on("click", ".item-remover", function () {
            const it = linhaDe(this);
            itens = itens.filter((x) => x !== it);
            alterado = true;
            desenhar();
        })
        .on("input", ".item-quantidade", function () {
            const it = linhaDe(this);
            const antes = num(it.quantidade);
            it.quantidade = $(this).val();
            const depois = num(it.quantidade);
            // Composição proporcional à quantidade (como a engenharia × quantidade do desktop)
            if (antes > 0 && depois > 0) it.composicao.forEach((c) => { c.quantidade = n7(num(c.quantidade) * depois / antes); });
            else if (depois > 0) it.composicao = composicaoPadrao(it);
            alterado = true;
            atualizarComposicao(it);
        })
        .on("input", ".item-pedido", function () {
            // Outro pedido digitado à mão: deixa de ser o item do pedido que veio das necessidades
            const it = linhaDe(this);
            if (String(Number($(this).val()) || "") !== String(Number(it.pedido) || "")) it.sequencia = 0;
            it.pedido = $(this).val();
            alterado = true;
        })
        .on("input", ".item-obs", function () { linhaDe(this).observacao = $(this).val(); alterado = true; })
        .on("input", ".comp-quantidade", function () {
            const it = linhaDe(this);
            it.composicao[Number($(this).closest("tr").data("i"))].quantidade = $(this).val();
            alterado = true;
        })
        .on("click", ".comp-remover", function () {
            const it = linhaDe(this);
            it.composicao.splice(Number($(this).closest("tr").data("i")), 1);
            alterado = true;
            atualizarComposicao(it);
        })
        .on("click", ".comp-adicionar", function () { adicionarComponente(linhaDe(this)); })
        .on("click", ".comp-engenharia", function () {
            const it = linhaDe(this);
            it.composicao = composicaoPadrao(it);
            alterado = true;
            atualizarComposicao(it);
        });
    $("#btn_trazer_necessidades").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        if (!setorAtual()) {
            Swal.fire({ icon: "info", title: "Escolha o setor de origem", text: "As necessidades trazidas são dos pedidos do setor do lote." });
            $("#setor").trigger("focus");
            return;
        }
        abrirTrazerNecessidades({ setor: setorAtual(), setorNome: $("#setor option:selected").text(), aoTrazer: acrescentarNecessidades });
    });
    await trazerDaTela();
    $("#btn_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#setor").trigger("focus");
}

/* ------------------------------------------------------------------ itens das Necessidades de montagem */

/**
 * Acrescenta itens de pedido ao formulário, como o "Enviar" da Necessidade de montagem do desktop: o mesmo produto do
 * mesmo pedido e item (não travado) tem a quantidade atualizada para a nova; os demais entram como produtos novos, com
 * a composição do item do pedido (ou da engenharia) × quantidade.
 */
async function acrescentarNecessidades(lista) {
    const dados = await dadosProdutos([...new Set(lista.map((x) => Number(x.produto)))], lista.map((x) => `${x.pedido}:${x.sequencia}`));
    if (!dados) return;
    itens = itens.filter((it) => it.produto || it.item); // a linha vazia do lote novo sai
    let novos = 0;
    let atualizados = 0;
    let travados = 0;
    for (const x of lista) {
        const prod = dados.get(Number(x.produto));
        if (!prod) continue;
        const quantidade = String(x.quantidade).replace(".", ",");
        const igual = itens.find((it) => it.produto && Number(it.produto.codigo) === Number(x.produto) && Number(it.pedido) === Number(x.pedido) && Number(it.sequencia) === Number(x.sequencia));
        if (igual && igual.travado) travados++;
        if (igual && !igual.travado) {
            igual.quantidade = quantidade;
            igual.composicao = composicaoPadrao(igual);
            atualizados++;
            continue;
        }
        const it = itemVazio({ produto: prod, quantidade, pedido: String(x.pedido), sequencia: Number(x.sequencia) });
        it.composicao = composicaoPadrao(it);
        itens.push(it);
        novos++;
    }
    alterado = true;
    desenhar();
    const partes = [novos ? `${novos} ${novos === 1 ? "produto incluído" : "produtos incluídos"}` : "", atualizados ? `${atualizados} com a quantidade atualizada` : "",
        travados ? `${travados} já com produção (incluído de novo como outro item)` : ""].filter(Boolean);
    toastr["success"](`Necessidades trazidas: ${partes.join(", ")}. Revise e salve o lote.`);
}

/** Itens enviados pela tela Necessidades de montagem ("Gerar lote" / "Acrescentar a um lote aberto"). */
async function trazerDaTela() {
    if (!/[?&]necessidades=1\b/.test(location.search)) return;
    let pacote = null;
    try {
        pacote = JSON.parse(sessionStorage.getItem(CHAVE_LOTE) || "null");
        sessionStorage.removeItem(CHAVE_LOTE);
    } catch (e) { pacote = null; }
    history.replaceState(null, "", location.pathname);
    if (!pacote || !Array.isArray(pacote.itens) || !pacote.itens.length) return;
    if (modo === "edit" && Number(pacote.lote) !== codigoAtual()) return;
    if (modo === "create" && pacote.setor) {
        if (!$("#setor").find(`option[value="${pacote.setor}"]`).length) {
            Swal.fire({ icon: "warning", title: "Setor indisponível", text: "O setor dos itens está inativo ou não está liberado para você: escolha o setor do lote." });
        } else $("#setor").val(String(pacote.setor));
    }
    if (modo === "edit" && setorAtual() !== Number(pacote.setor)) {
        await Swal.fire({ icon: "warning", title: "Lote de outro setor", text: "Os itens são de pedidos de outro setor: nada foi acrescentado." });
        return;
    }
    await acrescentarNecessidades(pacote.itens);
}

/* ------------------------------------------------------------------ visualizar */

const campo = (rotulo, valor, classe = "col-12 col-sm-6 col-lg-3") => `<div class="${classe}"><div class="form-group"><label>${rotulo}</label><div>${valor || '<span class="text-muted">—</span>'}</div></div></div>`;

async function iniciarVisualizacao() {
    const r = await api_requisicao("GET", `/lote_montagem/${codigoAtual()}`);
    if (!r.ok) {
        $("#dados_lote").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o lote agora.")}</div>`);
        return;
    }
    const d = r.dados;
    const produzido = d.produtos.reduce((t, p) => t + p.produzido, 0);
    $("#lote_subtitulo").text(Number(d.origem) ? `${d.setor_nome || ""}${d.filial ? ` · empresa ${d.filial}` : ""}` : "Sem setor (lote automático do faturamento)");
    $("#selos_lote").html(seloSituacao(d.situacao) + seloAutomatico(d));
    const avisos = {
        A: produzido > 0
            ? "Aberto, com produção parcial (feita pelo SAX desktop): ao finalizar, só o que falta produzir é movimentado."
            : "Aberto: o estoque ainda não foi movimentado. Finalize para dar entrada nos produtos montados e baixar os componentes.",
        F: `Finalizado em ${dataBr(d.data_fechamento)} ${escapar(d.hora_fechamento || "")}: o estoque já foi movimentado. Para alterar, reabra o lote (a reabertura não estorna o estoque).`,
    };
    if (d.automatico) avisos[d.situacao] = `Lote gerado automaticamente (${escapar(d.automatico_origem || "rotina automática")}): pela tela ele pode ser consultado e impresso, mas não alterado, finalizado, reaberto nem excluído — quem faz isso é a rotina que o criou.`;
    if (avisos[d.situacao]) $("#aviso_situacao").removeClass("d-none").html(avisos[d.situacao]);
    $("#dados_lote").html(`<div class="row">
        ${campo("Nº do lote", `<span class="grid-numero">${escapar(d.codigo)}</span>`)}
        ${campo("Situação", seloSituacao(d.situacao))}
        ${campo("Abertura", `${dataBr(d.data_abertura)} ${escapar(d.hora_abertura || "")}`)}
        ${campo("Finalização", d.data_fechamento ? `${dataBr(d.data_fechamento)} ${escapar(d.hora_fechamento || "")}` : "")}
        ${campo("Setor de origem", Number(d.origem) ? `${escapar(d.origem)} - ${escapar(d.setor_nome || "")}${d.setor_ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}` : "Sem setor (automático do faturamento)")}
        ${campo("Empresa", d.filial ? escapar(d.filial) : "")}
        ${campo("Usuário", escapar(d.usuario_nome || ""))}
        ${campo("Responsáveis", escapar(d.responsaveis.map((x) => x.nome).join(", ")))}
        ${d.fatur_entrada || d.fatur_saida ? campo("Faturamentos (desktop)", [d.fatur_entrada ? `entrada ${d.fatur_entrada}` : "", d.fatur_saida ? `saída ${d.fatur_saida}` : ""].filter(Boolean).join(" · ")) : ""}
    </div>`);
    $("#resumo_itens").text(`· ${d.produtos.length} ${d.produtos.length === 1 ? "produto" : "produtos"}`);
    $("#itens_lote").html(d.produtos.length ? d.produtos.map((p) => `
        <div class="mb-3">
            <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
                <div><b>${escapar(p.item)}. <a ${linkPermitido(`${base()}/general/products/view/${p.produto}`, "produto")}>${escapar(p.produto)} - ${escapar(p.descricao)}</a></b>${p.ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}
                    <div class="grid-subtitulo">${[p.criar_montagem ? '<span class="badge badge-info">Criar Montagem</span>' : "", p.pedido ? `Pedido ${escapar(p.pedido)}` : "", p.observacao ? escapar(p.observacao) : ""].filter(Boolean).join(" · ")}</div></div>
                <div class="text-right"><b>${qtd(p.quantidade)} ${escapar(p.unidade)}</b><div class="grid-subtitulo">produzido ${qtd(p.produzido)}</div></div>
            </div>
            ${p.composicao.length ? `<div class="table-responsive"><table class="table table-sm mb-0 mt-1"><thead><tr><th>Componente</th><th class="text-right">Quantidade</th><th class="text-right">Separado</th><th class="text-right">Montado</th>${d.ver_custo ? '<th class="text-right">Custo</th>' : ""}</tr></thead><tbody>
                ${p.composicao.map((c) => `<tr><td>${escapar(c.subproduto)} - ${escapar(c.descricao)}${c.controla_lote === "S" ? ' <span class="badge badge-light border">lote/série</span>' : ""}</td>
                    <td class="text-right text-nowrap">${qtd(c.quantidade)} ${escapar(c.unidade)}</td><td class="text-right">${qtd(c.separada)}</td><td class="text-right">${qtd(c.montada)}</td>
                    ${d.ver_custo ? `<td class="text-right">${moeda(c.quantidade * (c.custo_medio || 0))}</td>` : ""}</tr>`).join("")}
            </tbody></table></div>` : '<div class="small text-muted">Sem composição.</div>'}
        </div>`).join("") : '<p class="text-muted">O lote não tem produtos.</p>');
    const entradas = d.movimentos.filter((m) => m.ent_sai === "E").length;
    $("#movimentos_lote").html(d.movimentos.length
        ? `<p class="mb-2">${entradas} entrada(s) do produto montado e ${d.movimentos.length - entradas} saída(s) de componentes.</p><button type="button" class="btn btn-sm btn-light border mb-2" id="btn_ver_movimentos"><i class="fas fa-exchange-alt mr-1"></i>Ver os movimentos</button>`
        : `<p class="text-muted mb-2">${d.situacao === "A" ? "Os movimentos são gerados ao finalizar o lote." : "Nenhum movimento de estoque encontrado para este lote."}</p>`);
    $("#btn_ver_movimentos").on("click", () => mostrarMovimentacao(d));
    $("#menu_mais_acoes").html(menuAcoes({ ...d, qtde_produzida: produzido }));
    const recarregar = () => { location.reload(); };
    ligarAcoes({ registro: () => ({ ...d, qtde_produzida: produzido }), aoMudar: recarregar, aoExcluir: () => { location.href = `${base()}/purchase/assembly_batch`; } });
    if (d.situacao === "A") $("#btn_editar, #btn_finalizar").removeClass("d-none");
    $("#btn_finalizar").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        finalizar({ ...d, qtde_produzida: produzido }, recarregar);
    });
    iniciarHistorico({ tabela: "cad_lote", registroId: d.codigo });
}

export function iniciarFormulario(m) {
    modo = m;
    $(modo === "view" ? iniciarVisualizacao : iniciarEdicao);
}
