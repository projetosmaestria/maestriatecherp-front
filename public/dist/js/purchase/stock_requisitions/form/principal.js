import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { menuAcoes, ligarAcoes, efetuar, avisarErro } from "../utils/acoes.js";
import { seloSituacao, qtd, dataBr, SITUACOES } from "../utils/listagem.js";

/*
 * Compras e Estoque > Requisições: um módulo para os três modos (create, edit e view).
 * Novo/alterar (CadRequisicoes.pas): setor requisitante, data, requerente (padrão o usuário, busca compartilhada
 * helpers/buscas/colaborador.js), centro de custo, pedido (opcional, gravado na requisição) e o histórico; produtos
 * pela busca compartilhada (helpers/buscas/produto.js), cada um com a unidade (a sugerida é a de fator 1) e a
 * quantidade. O setor da baixa, o saldo e os lotes/séries ficam para o Efetuar (utils/acoes.js). "Trazer itens do
 * pedido". A API confere tudo de novo.
 * Visualizar: os dados, os produtos com os lotes baixados, Efetuar, "Mais ações" e o histórico de alterações.
 */

let modo = "create";
let alterado = false;
let itens = [];
let casas = 7;
let sequencia = 0;

const num = (v) => {
    const t = String(v ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!t) return 0;
    const n = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : 0;
};
const casasDe = (n) => { const s = String(n); return s.includes(".") ? s.split(".")[1].length : 0; };
const codigoAtual = () => Number($("#id").val()) || 0;
const setorAtual = () => Number($("#destino").val()) || 0;
const pendente = (s) => s === "A" || s === "R";
const itemVazio = (extra = {}) => ({ uid: ++sequencia, produto: null, unidade: "", quantidade: "", ...extra });
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/* ------------------------------------------------------------------ linhas */

/** Unidades do produto; sem nenhuma cadastrada, a sigla do item (ou UND) com fator 1, como a API aceita. */
const unidadesDe = (it) => (it.produto && (it.produto.unidades || []).length ? it.produto.unidades : it.produto ? [{ sigla: it.unidade || "UND", fator_qtde: 1, fracionavel: "S" }] : []);
const unidadeDe = (it) => unidadesDe(it).find((u) => u.sigla === it.unidade) || null;

function linhaHtml(it, n) {
    const nome = it.produto ? `${it.produto.codigo} - ${it.produto.descricao}` : "";
    const u = unidadeDe(it);
    const opcoes = it.produto ? unidadesDe(it).map((x) => `<option value="${escapar(x.sigla)}"${x.sigla === it.unidade ? " selected" : ""}>${escapar(x.sigla)}${Number(x.fator_qtde) !== 1 ? ` (fator ${qtd(x.fator_qtde)})` : ""}</option>`).join("") : "";
    const notas = [];
    if (it.produto && it.produto.referencia) notas.push(`Ref. ${escapar(it.produto.referencia)}`);
    if (it.produto && it.produto.ativo === "N") notas.push('<span class="badge badge-light border">Produto inativo: não pode ser requisitado</span>');
    if (it.produto && it.produto.controla_lote === "S") notas.push('<span class="text-muted">Controla lote/série: os lotes são escolhidos ao efetuar</span>');
    return `
        <div class="item-req" data-uid="${it.uid}">
            <div class="d-flex flex-wrap align-items-center justify-content-between mb-1" style="gap:.5rem">
                <strong>Produto ${n + 1}</strong>
                <button type="button" class="btn btn-sm btn-light border item-remover" title="Remover esta linha"><i class="fas fa-trash-alt text-danger mr-1"></i>Remover</button>
            </div>
            <div class="row">
                <div class="col-12 col-lg-6">
                    <div class="form-group">
                        <label class="obrigatorio" for="item_produto_${it.uid}">Produto</label>
                        <div class="input-group">
                            <span id="item_produto_${it.uid}" class="form-control text-truncate item-produto" tabindex="0" role="button" title="${escapar(nome)}">${nome ? escapar(nome) : '<span class="text-muted">Escolher o produto</span>'}</span>
                            <div class="input-group-append"><button type="button" class="btn btn-default item-buscar" title="Escolher o produto"><i class="fa fa-search"></i></button></div>
                        </div>
                        ${notas.length ? `<div class="ajuda">${notas.join(" · ")}</div>` : ""}
                    </div>
                </div>
                <div class="col-6 col-lg-2">
                    <div class="form-group">
                        <label for="item_unidade_${it.uid}" class="obrigatorio">Unidade</label>
                        <select id="item_unidade_${it.uid}" class="form-control item-unidade"${it.produto ? "" : " disabled"}>${opcoes}</select>
                    </div>
                </div>
                <div class="col-6 col-lg-4">
                    <div class="form-group">
                        <label for="item_quantidade_${it.uid}" class="obrigatorio">Quantidade</label>
                        <input type="text" id="item_quantidade_${it.uid}" class="form-control text-right item-quantidade" inputmode="decimal" autocomplete="off" value="${escapar(it.quantidade)}">
                        ${u ? `<div class="ajuda">${u.fracionavel === "N" ? "Só números inteiros (unidade não fracionável)." : `Até ${casas} casas decimais.`}</div>` : ""}
                    </div>
                </div>
            </div>
        </div>`;
}

function resumo() {
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "produto" : "produtos"}` : "");
}

function desenhar() {
    $("#lista_itens").html(itens.length ? itens.map(linhaHtml).join("") : '<p class="text-muted mb-2">Nenhum produto. Use "Adicionar produto" ou traga os itens do pedido.</p>');
    resumo();
}

const linhaDe = (el) => itens.find((it) => it.uid === Number($(el).closest(".item-req").data("uid")));

/** Dados dos produtos (unidades, lote, inativo) e as casas da empresa do setor requisitante. */
async function dadosProdutos(codigos) {
    if (!codigos.length) return new Map();
    const r = await api_get("/requisicoes/produtos", { setor: setorAtual(), produtos: codigos.join(",") }).catch(() => null);
    if (!r || !Array.isArray(r.data)) {
        Swal.fire("Produtos da requisição", "Não foi possível consultar os produtos agora. Tente novamente.", "error");
        return null;
    }
    if (r.casas !== undefined) casas = Number(r.casas);
    return new Map(r.data.map((p) => [Number(p.codigo), p]));
}

function escolherProduto(it) {
    buscarProduto({
        titulo: "Produto da requisição",
        aoSelecionar: async (p) => {
            const repetido = itens.find((x) => x !== it && x.produto && Number(x.produto.codigo) === Number(p.codigo));
            if (repetido) {
                Swal.fire({ icon: "info", title: "Produto já incluído", text: `O produto ${p.codigo} já está na linha ${itens.indexOf(repetido) + 1}: altere a quantidade lá.` });
                return;
            }
            const dados = await dadosProdutos([Number(p.codigo)]);
            const prod = dados && dados.get(Number(p.codigo));
            if (!prod) return;
            it.produto = prod;
            it.unidade = prod.unidade_padrao ? prod.unidade_padrao.sigla : "UND";
            alterado = true;
            desenhar();
            $(`#item_quantidade_${it.uid}`).trigger("focus");
        },
    });
}

function escolherPedido() {
    abrirBusca({
        titulo: "Pedido de venda",
        endpoint: "/requisicoes/pedidos",
        params: {},
        placeholder: "Nº do pedido ou cliente",
        item: (o) => ({
            codigo: o.codigo,
            titulo: `Pedido ${o.codigo} - ${o.cliente_nome || ""}`,
            subtitulo: [o.vendedor_nome, o.data ? dataBr(o.data) : ""].filter(Boolean).join(" · "),
            detalhes: [{ icone: "fa-boxes", texto: `${o.itens} ${Number(o.itens) === 1 ? "produto" : "produtos"}` }, { icone: "fa-building", texto: `Empresa ${o.filial}` }],
            selo: { texto: o.situacao, cor: "light" },
        }),
        aoSelecionar: (o) => {
            $("#pedido").val(o.codigo);
            $("#pedido_texto").val(`Pedido ${o.codigo} - ${o.cliente_nome || ""}`);
            if (!$("#historico").val().trim()) $("#historico").val(`Pedido: ${o.codigo}`);
            alterado = true;
        },
        temValor: () => !!$("#pedido").val(),
        aoLimpar: () => { $("#pedido").val(""); $("#pedido_texto").val(""); alterado = true; },
    });
}

async function trazerItensPedido() {
    const pedido = Number($("#pedido").val()) || 0;
    if (!pedido) { Swal.fire({ icon: "info", title: "Escolha o pedido", text: "Escolha primeiro o pedido no campo Pedido de venda." }); return; }
    const r = await api_get(`/requisicoes/pedidos/${pedido}/itens`).catch(() => null);
    if (!r || !Array.isArray(r.data)) { Swal.fire("Itens do pedido", "Não foi possível consultar os itens do pedido agora. Tente novamente.", "error"); return; }
    if (!r.data.length) { Swal.fire({ icon: "info", title: "Itens do pedido", text: "O pedido não tem produtos." }); return; }
    if (itens.some((it) => it.produto)) {
        const c = await Swal.fire({ icon: "question", title: "Trazer os itens do pedido?", text: "Os produtos da lista serão trocados pelos itens do pedido.", showCancelButton: true, confirmButtonText: "Trazer", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
        if (!c.isConfirmed) return;
    }
    itens = r.data.map((p) => {
        const valida = !(p.unidades || []).length || p.unidades.some((u) => u.sigla === p.unidade);
        return itemVazio({ produto: p, unidade: valida ? p.unidade : (p.unidade_padrao || {}).sigla || "UND", quantidade: String(p.quantidade) });
    });
    alterado = true;
    desenhar();
    // Só preenche o histórico vazio: o que o usuário já digitou fica
    if (!$("#historico").val().trim()) $("#historico").val(r.pedido && r.pedido.historico ? r.pedido.historico : `Pedido: ${pedido}`);
    if (r.ignorados && r.ignorados.length) Swal.fire({ icon: "info", title: "Itens em outra unidade", html: `O mesmo produto aparece no pedido em outra unidade e ficou de fora (inclua à mão, se precisar):<ul class="text-left small mb-0">${r.ignorados.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
}

/* ------------------------------------------------------------------ gravar */

function validar() {
    const pendencias = [];
    let primeiro = null;
    const marcar = (seletor, texto) => { pendencias.push(texto); if (!primeiro) primeiro = seletor; };
    if (!setorAtual()) marcar("#destino", "Escolha o setor requisitante.");
    if (!$("#data_mov").val()) marcar("#data_mov", "Informe a data.");
    if (!$("#requerente").val()) marcar("#btn_requerente", "Escolha o requerente.");
    if (!$("#historico").val().trim()) marcar("#historico", "Informe o histórico.");
    if (!itens.some((it) => it.produto)) marcar("#btn_adicionar_item", "Informe ao menos um produto.");
    itens.forEach((it, i) => {
        const n = i + 1;
        if (!it.produto) { marcar(`#item_produto_${it.uid}`, `Produto ${n}: escolha o produto (ou remova a linha).`); return; }
        const q = num(it.quantidade);
        const u = unidadeDe(it);
        const nome = `Produto ${n} (${it.produto.descricao})`;
        if (it.produto.ativo === "N") marcar(`#item_produto_${it.uid}`, `${nome}: o produto está inativo.`);
        if (!u) marcar(`#item_unidade_${it.uid}`, `${nome}: escolha a unidade.`);
        if (!(q > 0)) marcar(`#item_quantidade_${it.uid}`, `${nome}: a quantidade deve ser maior que zero.`);
        else if (u && u.fracionavel === "N" && casasDe(q) > 0) marcar(`#item_quantidade_${it.uid}`, `${nome}: a unidade ${u.sigla} não é fracionável; use número inteiro.`);
        else if (casasDe(q) > casas) marcar(`#item_quantidade_${it.uid}`, `${nome}: a quantidade aceita no máximo ${casas} casas decimais.`);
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
    const corpo = {
        data_mov: $("#data_mov").val(), requerente: Number($("#requerente").val()) || 0, centro_custo: Number($("#centro_custo").val()) || 0,
        destino: setorAtual(), pedido: Number($("#pedido").val()) || 0, historico: $("#historico").val().trim(),
        itens: itens.filter((it) => it.produto).map((it) => ({ produto: it.produto.codigo, quantidade: num(it.quantidade), unidade: it.unidade })),
    };
    $("#btn_salvar").prop("disabled", true);
    const res = await api_requisicao(modo === "edit" ? "PUT" : "POST", modo === "edit" ? `/requisicoes/${codigoAtual()}` : "/requisicoes", corpo);
    $("#btn_salvar").prop("disabled", false);
    if (!res.ok) { avisarErro(res, "Não foi possível gravar a requisição"); return; }
    alterado = false;
    const extras = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({ icon: "success", title: "Requisição gravada", html: `${escapar(res.dados.message)}${extras ? `<ul class="text-left small mt-2 mb-0">${extras}</ul>` : ""}`, confirmButtonColor: "#1e1d3f" });
    location.href = `${base()}/purchase/stock_requisitions/view/${res.dados.codigo}`;
}

/* ------------------------------------------------------------------ iniciar (novo e alterar) */

async function carregarListas() {
    const [s, c] = await Promise.all([api_get("/requisicoes/setores").catch(() => null), api_get("/requisicoes/centros_custo").catch(() => null)]);
    const setores = s && Array.isArray(s.data) ? s.data : [];
    setores.filter((x) => x.ativo !== "N").forEach((x) => $("#destino").append(new Option(`${x.codigo} - ${x.nome}`, x.codigo)));
    if (!setores.length) $("#destino").after('<div class="campo-alerta">Nenhum setor disponível para você: confira a Liberação de filial do seu cadastro.</div>');
    (c && Array.isArray(c.data) ? c.data : []).filter((x) => x.ativo !== "N").forEach((x) => $("#centro_custo").append(new Option(`${x.codigo} - ${x.nome}`, x.codigo)));
}

/** Valor gravado que ficou inativo: entra na lista marcado, para o usuário ver e trocar. */
function garantirOpcao($select, codigo, nome) {
    if (codigo && !$select.find(`option[value="${codigo}"]`).length) $select.append(new Option(`${codigo} - ${nome || ""} (inativo)`, codigo));
    $select.val(codigo || "");
}

async function iniciarEdicao() {
    await carregarListas();
    if (modo === "edit") {
        const r = await api_requisicao("GET", `/requisicoes/${codigoAtual()}`);
        if (!r.ok) { avisarErro(r, "Não foi possível abrir a requisição"); return; }
        const d = r.dados;
        if (!pendente(d.situacao)) {
            await Swal.fire({ icon: "info", title: "Requisição não está em aberto", text: `A requisição ${d.codigo} está ${(SITUACOES[d.situacao] || d.situacao).toLowerCase()}: só é possível alterar uma requisição em aberto ou aguardando entrada de saldo.` });
            location.href = `${base()}/purchase/stock_requisitions/view/${d.codigo}`;
            return;
        }
        garantirOpcao($("#destino"), d.destino, d.destino_nome);
        if (d.centro_custo) garantirOpcao($("#centro_custo"), d.centro_custo, d.centro_custo_nome);
        $("#data_mov").val(d.data_mov);
        $("#requerente").val(d.requerente || "");
        $("#requerente_texto").val(d.requerente ? `${d.requerente} - ${d.requerente_nome || ""}` : "");
        if (d.pedido) { $("#pedido").val(d.pedido); $("#pedido_texto").val(`Pedido ${d.pedido}${d.pedido_dados && d.pedido_dados.cliente_nome ? ` - ${d.pedido_dados.cliente_nome}` : ""}`); }
        $("#historico").val(d.historico);
        if (d.situacao === "R") $("#aviso_situacao").removeClass("d-none").text(`Aguardando entrada de saldo desde ${dataBr(d.data_aguardando)}: alterar não muda a situação.`);
        const dados = await dadosProdutos(d.itens.map((it) => it.produto));
        itens = d.itens.map((it) => itemVazio({
            produto: (dados && dados.get(it.produto)) || { codigo: it.produto, descricao: it.descricao, unidades: it.unidades, ativo: it.ativo, controla_lote: it.controla_lote },
            unidade: it.unidade, quantidade: String(it.quantidade),
        }));
        iniciarHistorico({ tabela: "movinterno", registroId: d.codigo });
    } else {
        $("#data_mov").val(hojeIso());
        $("#requerente").val($("#usuario_codigo").val());
        $("#requerente_texto").val($("#usuario_codigo").val() ? `${$("#usuario_codigo").val()} - ${$("#usuario_nome").val()}` : "");
        itens = [itemVazio()];
    }
    desenhar();

    $("#destino").on("change", async () => {
        alterado = true;
        // As casas decimais são as da empresa do setor requisitante
        const codigos = itens.filter((it) => it.produto).map((it) => it.produto.codigo);
        if (codigos.length) await dadosProdutos(codigos);
        desenhar();
    });
    $("#centro_custo, #data_mov").on("change", () => { alterado = true; });
    $("#historico").on("input", () => { alterado = true; $("#historico_alerta").addClass("d-none"); });
    $("#btn_requerente").on("click", () => buscarColaborador({
        titulo: "Requerente",
        aoSelecionar: (c) => { $("#requerente").val(c.codigo); $("#requerente_texto").val(textoColaborador(c)); alterado = true; },
    }));
    $("#btn_pedido").on("click", escolherPedido);
    $("#btn_itens_pedido").on("click", trazerItensPedido);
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
        .on("change", ".item-unidade", function () {
            linhaDe(this).unidade = $(this).val();
            alterado = true;
            desenhar();
        })
        .on("input", ".item-quantidade", function () {
            linhaDe(this).quantidade = $(this).val();
            alterado = true;
        });
    $("#btn_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#destino").trigger("focus");
}

/* ------------------------------------------------------------------ visualizar */

const campo = (rotulo, valor, classe = "col-12 col-sm-6 col-lg-3") => `<div class="${classe}"><div class="form-group"><label>${rotulo}</label><div>${valor || '<span class="text-muted">—</span>'}</div></div></div>`;

async function iniciarVisualizacao() {
    const r = await api_requisicao("GET", `/requisicoes/${codigoAtual()}`);
    if (!r.ok) {
        $("#dados_req").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar a requisição agora.")}</div>`);
        return;
    }
    const d = r.dados;
    $("#req_subtitulo").text(d.destino_nome || "");
    $("#selos_req").html(seloSituacao(d.situacao));
    const quem = escapar(d.responsavel_nome || "");
    const avisos = {
        A: "Em aberto: o estoque ainda não foi movimentado. Efetue para escolher o setor da baixa (e os lotes) e tirar os produtos do estoque, ou cancele.",
        R: `Aguardando entrada de saldo desde ${dataBr(d.data_aguardando)}: o estoque ainda não foi movimentado. Efetue quando houver saldo, volte para em aberto ou cancele.`,
        E: `Efetuada em ${dataBr(d.data_efetuacao)} por ${quem}: os produtos saíram do estoque de ${escapar(d.origem_nome || "")}. Para desfazer, use Estornar.`,
        C: `Cancelada em ${dataBr(d.data_efetuacao)} por ${quem}: o estoque não foi movimentado.`,
        X: `Estornada em ${dataBr(d.data_efetuacao)} por ${quem}: o estoque voltou para ${escapar(d.origem_nome || "o setor da baixa")} (o motivo está no histórico).`,
    };
    if (avisos[d.situacao]) $("#aviso_situacao").removeClass("d-none").html(avisos[d.situacao]);
    $("#dados_req").html(`<div class="row">
        ${campo("Nº da requisição", `<span class="grid-numero">${escapar(d.codigo)}</span>`)}
        ${campo("Data", dataBr(d.data_mov))}
        ${campo("Situação", `${seloSituacao(d.situacao)}${d.situacao === "R" && d.data_aguardando ? ` <small class="text-muted">desde ${dataBr(d.data_aguardando)}</small>` : ""}`)}
        ${campo(d.situacao === "C" ? "Cancelada por" : "Responsável", !pendente(d.situacao) && d.responsavel_nome ? `${quem}${d.data_efetuacao ? ` <small class="text-muted">em ${dataBr(d.data_efetuacao)}</small>` : ""}` : "")}
        ${campo("Setor requisitante", `${escapar(d.destino)} - ${escapar(d.destino_nome || "")}${d.destino_ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}`)}
        ${campo("Setor da baixa", d.origem ? `${escapar(d.origem)} - ${escapar(d.origem_nome || "")}` : '<span class="text-muted">escolhido ao efetuar</span>')}
        ${campo("Requerente", `${escapar(d.requerente_nome || "")}${d.requerente_ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}`)}
        ${campo("Centro de custo", escapar(d.centro_custo_nome || ""))}
        ${campo("Pedido", d.pedido ? `${escapar(d.pedido)}${d.pedido_dados && d.pedido_dados.cliente_nome ? ` · ${escapar(d.pedido_dados.cliente_nome)}` : ""}` : "")}
        ${campo("Histórico", d.historico ? `<span style="white-space:pre-wrap">${escapar(d.historico)}</span>` : "", "col-12 col-lg-9")}
    </div>`);
    const comValor = d.ver_custo && !pendente(d.situacao);
    const total = comValor ? d.itens.reduce((s, it) => s + (Number(it.valor_custo) || 0), 0) : 0;
    $("#resumo_itens").text(`· ${d.itens.length} ${d.itens.length === 1 ? "produto" : "produtos"}`);
    $("#itens_req").html(d.itens.length ? `<div class="table-responsive"><table class="table table-sm mb-2"><thead><tr><th>Item</th><th>Produto</th><th class="text-right">Quantidade</th><th>Lotes/séries</th>${comValor ? '<th class="text-right">Valor pelo custo</th>' : ""}</tr></thead><tbody>
        ${d.itens.map((it) => `<tr><td class="grid-numero">${escapar(it.item)}</td>
            <td><a ${linkPermitido(`${base()}/general/products/view/${it.produto}`, "produto")}>${escapar(it.produto)} - ${escapar(it.descricao)}</a>${it.ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}</td>
            <td class="text-right text-nowrap">${qtd(it.quantidade)} ${escapar(it.unidade)}${it.fator !== 1 ? `<div class="grid-subtitulo">= ${qtd(it.quantidade_base)} ${escapar(it.unidade_base)}</div>` : ""}</td>
            <td>${(it.lotes || []).map((l) => `${escapar([l.lote, l.serie].filter(Boolean).join(" / "))} (${qtd(l.quantidade)})${l.validade ? ` <small class="text-muted">val. ${dataBr(l.validade)}</small>` : ""}`).join("<br>") || (it.controla_lote === "S" && pendente(d.situacao) ? '<span class="text-muted">escolhidos ao efetuar</span>' : '<span class="text-muted">—</span>')}</td>
            ${comValor ? `<td class="text-right">${moeda(it.valor_custo)}</td>` : ""}</tr>`).join("")}
        ${comValor ? `<tr class="font-weight-bold"><td colspan="4" class="text-right">Total</td><td class="text-right">${moeda(total)}</td></tr>` : ""}
        </tbody></table></div>` : '<p class="text-muted">A requisição não tem produtos.</p>');
    $("#menu_mais_acoes").html(menuAcoes(d));
    const recarregar = () => { location.reload(); };
    ligarAcoes({ registro: () => d, aoMudar: recarregar });
    if (pendente(d.situacao)) $("#btn_editar, #btn_efetuar").removeClass("d-none");
    $("#btn_efetuar").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        efetuar(d, recarregar);
    });
    iniciarHistorico({ tabela: "movinterno", registroId: d.codigo });
}

export function iniciarFormulario(m) {
    modo = m;
    $(modo === "view" ? iniciarVisualizacao : iniciarEdicao);
}
