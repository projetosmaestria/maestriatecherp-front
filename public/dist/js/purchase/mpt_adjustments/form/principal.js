import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { linkPermitido, avisoPermissao } from "../../../helpers/permissao.js";
import { escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { menuAcoes, ligarAcoes, estornarAcerto, mostrarMovimentos } from "../utils/acoes.js";
import { seloEntSai, seloSituacao, quantidadeHtml, origemHtml, qtd, dataBr } from "../utils/listagem.js";

/*
 * Compras > Estoque > Acertos MPT: um módulo para os modos da tela (create e view; não há edição, como no desktop:
 * a correção é o estorno).
 *
 * Novo acerto (CadAcertoSaldo.pas): cliente ou fornecedor (buscas compartilhadas de helpers/buscas), data (sem ser
 * futura), histórico obrigatório e várias linhas de produto (helpers/buscas/produto.js), cada uma com entrada/saída e a
 * quantidade na unidade base, mostrando o saldo MPT antes e depois. "Acertar também o estoque" grava junto um acerto de
 * estoque no mesmo sentido, no setor escolhido (049.02). Cada linha vira um movimento, tudo numa gravação.
 * Visualizar: os dados gravados (com a nota, quando veio de uma), o saldo atual, o estorno, "Mais ações" e o histórico.
 */

let alterado = false;
let itens = [];
let casas = 7;
let terceiro = null;
let sequencia = 0;

const num = (v) => {
    const t = String(v ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!t) return 0;
    const n = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : 0;
};
const casasDe = (n) => { const s = String(n); return s.includes(".") ? s.split(".")[1].length : 0; };
const tipo = () => ($("#cli_for").val() === "F" ? "F" : "C");
const nomeTipo = () => (tipo() === "F" ? "fornecedor" : "cliente");
const hoje = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const itemVazio = () => ({ uid: ++sequencia, produto: null, ent_sai: "E", quantidade: "" });

/* ------------------------------------------------------------------ linhas */

function saldoHtml(it) {
    if (!it.produto) return "";
    if (!terceiro) return `<span class="text-muted">Escolha o ${nomeTipo()} para ver o saldo.</span>`;
    const antes = Number(it.produto.saldo) || 0;
    const q = num(it.quantidade);
    const depois = antes + (it.ent_sai === "S" ? -q : q);
    const sigla = escapar(it.produto.unidade.sigla);
    return `Saldo MPT do ${nomeTipo()}: <b>${qtd(antes)}</b> ${sigla}${q > 0 ? ` → <b class="${depois < 0 ? "text-danger" : ""}">${qtd(depois)}</b> ${sigla}${depois < 0 ? " (ficaria negativo)" : ""}` : ""}`;
}

function avisosHtml(it) {
    const p = it.produto;
    if (!p) return "";
    const partes = [];
    if (p.mov_saldo !== "S") partes.push('O produto não tem "Movimenta M.P.T." marcado no cadastro: as notas não movimentam o saldo dele. O acerto é aceito.');
    if (p.ativo === "N") partes.push('<span class="badge badge-light border">Produto inativo</span> o acerto é aceito, confira se é o produto certo.');
    if (p.controla_lote === "S" && $("#acertar_estoque").is(":checked")) partes.push('<span class="text-danger">O produto controla lote/série: desmarque "Acertar também o estoque" e acerte o estoque dele na tela Acertos de estoque.</span>');
    return partes.length ? `<div class="campo-alerta mb-2">${partes.join("<br>")}</div>` : "";
}

function linhaHtml(it, n) {
    const u = it.produto ? it.produto.unidade : null;
    const nome = it.produto ? `${it.produto.codigo} - ${it.produto.descricao}` : "";
    return `
        <div class="item-acerto" data-uid="${it.uid}">
            <div class="d-flex flex-wrap align-items-center justify-content-between mb-1" style="gap:.5rem">
                <strong>Produto ${n + 1}</strong>
                <button type="button" class="btn btn-sm btn-light border item-remover" title="Remover esta linha"><i class="fas fa-trash-alt text-danger mr-1"></i>Remover</button>
            </div>
            <div class="row">
                <div class="col-12 col-lg-5">
                    <div class="form-group">
                        <label class="obrigatorio" for="item_produto_${it.uid}">Produto</label>
                        <div class="input-group">
                            <span id="item_produto_${it.uid}" class="form-control text-truncate item-produto" tabindex="0" role="button" title="${escapar(nome)}">${nome ? escapar(nome) : '<span class="text-muted">Escolher o produto</span>'}</span>
                            <div class="input-group-append"><button type="button" class="btn btn-default item-buscar" title="Escolher o produto"><i class="fa fa-search"></i></button></div>
                        </div>
                        ${it.produto && it.produto.referencia ? `<div class="ajuda">Ref. ${escapar(it.produto.referencia)}</div>` : ""}
                    </div>
                </div>
                <div class="col-12 col-sm-6 col-lg-3">
                    <div class="form-group">
                        <label for="item_es_${it.uid}" class="obrigatorio">Entrada ou saída</label>
                        <select id="item_es_${it.uid}" class="form-control item-es" data-segmentos>
                            <option value="E"${it.ent_sai === "E" ? " selected" : ""}>Entrada</option>
                            <option value="S"${it.ent_sai === "S" ? " selected" : ""}>Saída</option>
                        </select>
                    </div>
                </div>
                <div class="col-12 col-sm-6 col-lg-4">
                    <div class="form-group">
                        <label for="item_quantidade_${it.uid}" class="obrigatorio">Quantidade${u ? ` (${escapar(u.sigla)})` : ""}</label>
                        <input type="text" id="item_quantidade_${it.uid}" class="form-control text-right item-quantidade" inputmode="decimal" autocomplete="off" value="${escapar(it.quantidade)}">
                        ${u ? `<div class="ajuda">Unidade base do produto${u.fracionavel === "N" ? "; só números inteiros" : ""}.</div>` : ""}
                    </div>
                </div>
            </div>
            <div class="item-saldo mb-2">${saldoHtml(it)}</div>
            <div class="item-avisos">${avisosHtml(it)}</div>
        </div>`;
}

function resumo() {
    const comQtd = itens.filter((it) => it.produto && num(it.quantidade) > 0).length;
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "linha" : "linhas"}, ${comQtd} com quantidade` : "");
}

function desenhar() {
    $("#lista_itens").html(itens.length ? itens.map(linhaHtml).join("") : '<p class="text-muted mb-2">Nenhum produto. Use "Adicionar produto".</p>');
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.getElementById("lista_itens"));
    resumo();
}

function atualizarLinha(it) {
    $(`.item-acerto[data-uid="${it.uid}"] .item-saldo`).html(saldoHtml(it));
    resumo();
}

const linhaDe = (el) => itens.find((it) => it.uid === Number($(el).closest(".item-acerto").data("uid")));

/** Dados dos produtos para o cliente/fornecedor atual (unidade base, saldo MPT, Movimenta M.P.T., lote, inativo). */
async function dadosProdutos(codigos) {
    if (!codigos.length) return new Map();
    const r = await api_get("/acerto_mpt/produtos", { cli_for: tipo(), cod_cli_for: terceiro ? terceiro.codigo : "", produtos: codigos.join(",") }).catch(() => null);
    if (!r || !Array.isArray(r.data)) {
        Swal.fire("Produtos do acerto", "Não foi possível consultar os produtos agora. Tente novamente.", "error");
        return null;
    }
    if (r.casas !== undefined) casas = Number(r.casas);
    return new Map(r.data.map((p) => [Number(p.codigo), p]));
}

/** Recarrega o saldo de todas as linhas (troca de cliente/fornecedor). */
async function atualizarSaldos() {
    const codigos = itens.filter((it) => it.produto).map((it) => it.produto.codigo);
    if (codigos.length) {
        const dados = await dadosProdutos(codigos);
        if (dados) itens.forEach((it) => { if (it.produto && dados.get(it.produto.codigo)) it.produto = dados.get(it.produto.codigo); });
    }
    desenhar();
}

function escolherProduto(it) {
    buscarProduto({
        titulo: "Produto do acerto",
        params: {},
        aoSelecionar: async (p) => {
            if (itens.some((x) => x !== it && x.produto && Number(x.produto.codigo) === Number(p.codigo))) {
                Swal.fire({ icon: "info", title: "Produto repetido", text: "Este produto já está em outra linha: ajuste a quantidade dela." });
                return;
            }
            const dados = await dadosProdutos([Number(p.codigo)]);
            if (!dados || !dados.get(Number(p.codigo))) return;
            it.produto = dados.get(Number(p.codigo));
            alterado = true;
            desenhar();
            $(`#item_quantidade_${it.uid}`).trigger("focus");
        },
    });
}

function escolherTerceiro() {
    const aoSelecionar = (r) => {
        terceiro = { codigo: Number(r.codigo), texto: tipo() === "F" ? textoFornecedor(r) : textoCliente(r) };
        $("#terceiro").text(terceiro.texto).attr("title", terceiro.texto);
        alterado = true;
        atualizarSaldos();
    };
    if (tipo() === "F") buscarFornecedor({ titulo: "Fornecedor do acerto", params: {}, aoSelecionar });
    else buscarCliente({ titulo: "Cliente do acerto", params: {}, aoSelecionar });
}

function trocarTipo() {
    terceiro = null;
    $("#terceiro_rotulo").text(tipo() === "F" ? "Fornecedor" : "Cliente");
    $("#terceiro").html('<span class="text-muted">Escolher</span>').attr("title", "");
    alterado = true;
    atualizarSaldos();
}

let setoresCarregados = false;
async function ligarEstoque() {
    const marcado = $("#acertar_estoque").is(":checked");
    if (marcado) {
        const aviso = avisoPermissao("estoque");
        if (aviso) {
            $("#acertar_estoque").prop("checked", false);
            Swal.fire({ icon: "warning", title: "Acesso Negado", html: aviso });
            return;
        }
    }
    $("#grupo_setor").toggleClass("d-none", !marcado);
    if (marcado && !setoresCarregados) {
        setoresCarregados = true;
        const r = await api_get("/acerto_estoque/setores").catch(() => null);
        const setores = r && Array.isArray(r.data) ? r.data : [];
        setores.forEach((s) => $("#setor").append(new Option(`${s.codigo} - ${s.nome}`, s.codigo)));
        if (setores.length === 1) $("#setor").val(setores[0].codigo);
        if (!setores.length) $("#setor").after('<div class="campo-alerta">Nenhum setor ativo disponível para você: confira a Liberação de filial e os setores do seu cadastro.</div>');
    }
    alterado = true;
    desenhar();
}

/* ------------------------------------------------------------------ gravar */

function validar() {
    const pendencias = [];
    let primeiro = null;
    const marcar = (seletor, texto) => { pendencias.push(texto); if (!primeiro) primeiro = seletor; };
    const estoque = $("#acertar_estoque").is(":checked");
    if (!terceiro) marcar("#terceiro", `Escolha o ${nomeTipo()}.`);
    const data = $("#data").val();
    if (!data) marcar("#data", "Informe a data.");
    else if (data > hoje()) marcar("#data", "A data não pode ser futura.");
    if (!$("#historico").val().trim()) marcar("#historico", "Informe o histórico (o motivo do acerto).");
    if (estoque && !$("#setor").val()) marcar("#setor", "Escolha o setor do estoque (ou desmarque \"Acertar também o estoque\").");
    if (!itens.some((it) => it.produto && num(it.quantidade) > 0)) marcar("#btn_adicionar_item", "Informe ao menos um produto com quantidade maior que zero.");
    itens.forEach((it, i) => {
        const n = i + 1;
        if (!it.produto) { marcar(`#item_produto_${it.uid}`, `Produto ${n}: escolha o produto (ou remova a linha).`); return; }
        const q = num(it.quantidade);
        const u = it.produto.unidade;
        if (!(q > 0)) marcar(`#item_quantidade_${it.uid}`, `Produto ${n} (${it.produto.descricao}): a quantidade deve ser maior que zero.`);
        else if (u.fracionavel === "N" && casasDe(q) > 0) marcar(`#item_quantidade_${it.uid}`, `Produto ${n} (${it.produto.descricao}): a unidade ${u.sigla} não é fracionável; use número inteiro.`);
        else if (casasDe(q) > casas) marcar(`#item_quantidade_${it.uid}`, `Produto ${n} (${it.produto.descricao}): a quantidade aceita no máximo ${casas} casas decimais.`);
        if (estoque && it.produto.controla_lote === "S") marcar(`#item_produto_${it.uid}`, `Produto ${n} (${it.produto.descricao}): controla lote/série; acerte o estoque dele na tela Acertos de estoque.`);
    });
    return { pendencias, primeiro };
}

async function salvar() {
    const { pendencias, primeiro } = validar();
    $("#historico_alerta").toggleClass("d-none", !!$("#historico").val().trim()).text($("#historico").val().trim() ? "" : "Informe o histórico.");
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Confira antes de salvar", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        if (primeiro) $(primeiro).trigger("focus");
        return;
    }
    const estoque = $("#acertar_estoque").is(":checked");
    const avisos = [
        ...itens.filter((it) => it.ent_sai === "S" && (Number(it.produto.saldo) || 0) - num(it.quantidade) < 0)
            .map((it) => `${it.produto.codigo} - ${it.produto.descricao}: a saída deixa o saldo MPT do ${nomeTipo()} negativo.`),
        ...itens.filter((it) => it.produto.mov_saldo !== "S").map((it) => `${it.produto.codigo} - ${it.produto.descricao}: o produto não movimenta M.P.T. nas notas.`),
    ];
    const confirmacao = await Swal.fire({
        icon: avisos.length ? "warning" : "question",
        title: itens.length === 1 ? "Gravar o acerto?" : `Gravar ${itens.length} acertos?`,
        html: `${itens.length === 1 ? "Será gravado 1 movimento" : `Será gravado um movimento para cada um dos ${itens.length} produtos`} no saldo MPT de ${escapar(terceiro.texto)}${estoque ? `, com o acerto de estoque no setor ${escapar($("#setor option:selected").text())}` : ""}. O acerto não pode ser alterado nem excluído depois: a correção é o estorno.
            ${avisos.length ? `<ul class="text-left small mt-2 mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : ""}`,
        showCancelButton: true,
        confirmButtonText: "Gravar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#375265",
    });
    if (!confirmacao.isConfirmed) return;
    const corpo = {
        cli_for: tipo(),
        cod_cli_for: terceiro.codigo,
        data: $("#data").val(),
        historico: $("#historico").val().trim(),
        acertar_estoque: estoque,
        ...(estoque ? { setor: Number($("#setor").val()) } : {}),
        itens: itens.map((it) => ({ produto: it.produto.codigo, ent_sai: it.ent_sai, quantidade: num(it.quantidade) })),
    };
    $("#btn_salvar").prop("disabled", true);
    const res = await api_requisicao("POST", "/acerto_mpt", corpo);
    $("#btn_salvar").prop("disabled", false);
    if (!res.ok) {
        avisarErroApi(res, "Não foi possível gravar o acerto");
        return;
    }
    alterado = false;
    const extras = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({
        icon: "success",
        title: "Acerto gravado",
        html: `${escapar(res.dados.message)}${extras ? `<ul class="text-left small mt-2 mb-0">${extras}</ul>` : ""}`,
        confirmButtonColor: "#375265",
    });
    try {
        const salvos = JSON.parse(sessionStorage.getItem("acertos_mpt_filtros") || "null") || {};
        sessionStorage.setItem("acertos_mpt_filtros", JSON.stringify({ ...salvos, cli_for: tipo(), visao: "movimentos" }));
    } catch (e) { /* armazenamento indisponível */ }
    location.href = `${base()}/purchase/mpt_adjustments?tipo=${tipo()}`;
}

function iniciarCriacao() {
    $("#data").val(hoje()).attr("max", hoje());
    itens = [itemVazio()];
    desenhar();
    $("#terceiro_rotulo").text(tipo() === "F" ? "Fornecedor" : "Cliente");

    $("#cli_for").on("change", trocarTipo);
    $("#terceiro, #btn_buscar_terceiro").on("click", escolherTerceiro);
    $("#terceiro").on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); escolherTerceiro(); } });
    $("#data, #historico").on("input change", () => { alterado = true; $("#historico_alerta").addClass("d-none"); });
    $("#acertar_estoque").on("change", ligarEstoque);
    $("#setor").on("change", () => { alterado = true; });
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
        .on("change", ".item-es", function () {
            const it = linhaDe(this);
            it.ent_sai = $(this).val() === "S" ? "S" : "E";
            alterado = true;
            atualizarLinha(it);
        })
        .on("input", ".item-quantidade", function () {
            const it = linhaDe(this);
            it.quantidade = $(this).val();
            alterado = true;
            atualizarLinha(it);
        });
    $("#btn_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#terceiro").trigger("focus");
}

/* ------------------------------------------------------------------ visualizar */

const campo = (rotulo, valor, classe = "col-12 col-sm-6 col-lg-3") => `<div class="${classe}"><div class="form-group"><label>${rotulo}</label><div>${valor || '<span class="text-muted">—</span>'}</div></div></div>`;

async function iniciarVisualizacao() {
    const codigo = $("#id").val();
    const r = await api_requisicao("GET", `/acerto_mpt/${codigo}`);
    if (!r.ok) {
        $("#dados_acerto").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o movimento agora.")}</div>`);
        return;
    }
    const d = r.dados;
    const rotuloTerceiro = d.cli_for === "F" ? "Fornecedor" : "Cliente";
    $("#acerto_subtitulo").text(`${d.ent_sai === "S" ? "Saída" : "Entrada"} de ${qtd(d.quantidade)} ${d.unidade} · ${d.produto} - ${d.produto_descricao} · ${rotuloTerceiro.toLowerCase()} ${d.terceiro_nome}`);
    $("#selos_acerto").html(`<div class="d-flex flex-wrap align-items-center" style="gap:.25rem">${seloEntSai(d.ent_sai)} ${d.estornado_por || d.estorno_de ? seloSituacao(d) : ""}</div>`);
    const linkTerceiro = `<a ${linkPermitido(`${base()}/general/${d.cli_for === "F" ? "providers" : "clients"}/view/${d.cod_cli_for}`, d.cli_for === "F" ? "fornecedor" : "cliente")}>${escapar(d.cod_cli_for)} - ${escapar(d.terceiro_nome)}</a>${d.terceiro_doc ? `<div class="ajuda">${escapar(d.terceiro_doc)}</div>` : ""}`;
    const produto = `<a ${linkPermitido(`${base()}/general/products/view/${d.produto}`, "produto")}>${escapar(d.produto)} - ${escapar(d.produto_descricao)}</a>${d.produto_ativo === "N" ? ' <span class="badge badge-light border">Inativo</span>' : ""}${d.mov_saldo !== "S" ? '<div class="ajuda">O produto não tem "Movimenta M.P.T." marcado.</div>' : ""}`;
    $("#dados_acerto").html(`<div class="row">
        ${campo("Nº do movimento", `<span class="grid-numero">${escapar(d.codigo)}</span>`)}
        ${campo("Data", `${dataBr(d.data)} ${escapar(d.hora || "")}`)}
        ${campo("Origem", origemHtml(d) + (d.transacao ? `<div class="ajuda">Transação ${escapar(d.transacao)}</div>` : ""))}
        ${campo("Responsável", escapar(d.responsavel_nome || ""))}
        ${campo(rotuloTerceiro, linkTerceiro, "col-12 col-lg-6")}
        ${campo("Produto", produto, "col-12 col-lg-6")}
        ${campo("Entrada ou saída", seloEntSai(d.ent_sai))}
        ${campo("Quantidade", quantidadeHtml(d))}
        ${campo(`Saldo atual do ${rotuloTerceiro.toLowerCase()} no produto`, `<b class="${Number(d.saldo_atual) < 0 ? "text-danger" : ""}">${qtd(d.saldo_atual)}</b> ${escapar(d.unidade || "")} <a href="#" id="ver_movimentos" class="small ml-1">ver movimentos</a>`)}
        ${d.origem === "nota" && d.ver_unitario ? campo("Valor unitário na nota", moeda(d.valor_unitario)) : ""}
        ${d.ver_custos ? campo("Custo médio gravado", `${moeda(d.custo_medio)} <small class="text-muted">por unidade base</small>`) + campo("Valor (custo médio)", moeda(d.valor_medio)) : ""}
        ${campo("Histórico", d.historico ? `<span style="white-space:pre-wrap">${escapar(d.historico)}</span>` : "", "col-12")}
    </div>`);
    $("#ver_movimentos").on("click", (e) => { e.preventDefault(); mostrarMovimentos(d); });
    if (d.estornado_por || d.estorno_de) {
        const outro = d.estornado_por || d.estorno_de;
        $("#aviso_estorno").removeClass("d-none").html(`<div><i class="fas fa-undo mr-1"></i> ${d.estornado_por
            ? `Este acerto foi estornado pelo <a href="${base()}/purchase/mpt_adjustments/view/${escapar(outro)}">acerto ${escapar(outro)}</a>: o saldo já foi devolvido.`
            : `Este acerto é o estorno do <a href="${base()}/purchase/mpt_adjustments/view/${escapar(outro)}">acerto ${escapar(outro)}</a>.`}</div>`);
    }
    $("#menu_mais_acoes").html(menuAcoes(d));
    const irPara = (novo) => { location.href = `${base()}/purchase/mpt_adjustments/view/${novo}`; };
    ligarAcoes({ registro: () => d, aoEstornar: irPara });
    if (d.pode_estornar) $("#btn_estornar").removeClass("d-none");
    $("#btn_estornar").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        estornarAcerto(d, irPara);
    });
    iniciarHistorico({ tabela: "mvto_saldos", registroId: d.codigo });
}

export function iniciarFormulario(m) {
    $(m === "view" ? iniciarVisualizacao : iniciarCriacao);
}
