import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { distribuirLotes, lotesConferem, resumoLotes } from "../../../helpers/buscas/lote_serie.js";
import { menuAcoes, ligarAcoes, estornarAcerto } from "../utils/acoes.js";
import { seloEntSai, seloSituacao, quantidadeHtml, qtd, dataBr } from "../utils/listagem.js";

/*
 * Compras > Estoque > Acertos de estoque: um módulo para os modos da tela (create e view; não há edição, como no
 * desktop: a correção é o estorno).
 *
 * Novo acerto (CADACERTOS.pas): setor (ativo, das empresas liberadas), histórico obrigatório e várias linhas de produto
 * (busca compartilhada helpers/buscas/produto.js), cada uma com entrada/saída, quantidade na unidade padrão de entrada
 * (entrada) ou de saída (saída), o saldo no setor antes e depois e os lotes/séries (helpers/buscas/lote_serie.js) do
 * produto que controla. "Carregar grade" acrescenta os produtos de uma grade com a quantidade em branco (os que
 * ficarem sem quantidade não são gravados). Cada linha com quantidade vira um acerto, tudo numa gravação (tudo ou nada).
 * Visualizar: os dados gravados, os lotes, o estorno, "Mais ações" e o histórico de alterações.
 */

let modo = "create";
let alterado = false;
let itens = [];
let casas = 7;
let setores = [];
let sequencia = 0;

const num = (v) => {
    const t = String(v ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!t) return 0;
    const n = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : 0;
};
const casasDe = (n) => { const s = String(n); return s.includes(".") ? s.split(".")[1].length : 0; };
const setorAtual = () => Number($("#setor").val()) || 0;
const itemVazio = (extra = {}) => ({ uid: ++sequencia, produto: null, ent_sai: "E", quantidade: "", lotes: [], da_grade: false, grade: 0, ...extra });

/* ------------------------------------------------------------------ linhas */

function unidade(it) {
    return it.produto ? it.produto.unidades[it.ent_sai] : null;
}

function saldoHtml(it) {
    if (!it.produto) return "";
    if (!setorAtual()) return '<span class="text-muted">Escolha o setor para ver o estoque.</span>';
    const u = unidade(it);
    const antes = Number(it.produto.saldo[it.ent_sai]) || 0;
    const q = num(it.quantidade);
    const depois = antes + (it.ent_sai === "S" ? -q : q);
    return `Estoque no setor: <b>${qtd(antes)}</b> ${escapar(u.sigla)}${q > 0 ? ` → <b class="${depois < 0 ? "text-danger" : ""}">${qtd(depois)}</b> ${escapar(u.sigla)}${depois < 0 ? " (ficaria negativo)" : ""}` : ""}`;
}

function lotesHtml(it) {
    if (!it.produto || it.produto.controla_lote !== "S") return "";
    const q = num(it.quantidade);
    const ok = lotesConferem(it.lotes, q);
    const texto = it.lotes.length ? escapar(resumoLotes(it.lotes)) : "Nenhum lote informado";
    return `<div class="form-group">
        <label>Lotes/séries</label>
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
            <button type="button" class="btn btn-sm ${ok ? "btn-light border" : "btn-outline-warning"} item-lotes"><i class="fas fa-layer-group mr-1"></i>${it.ent_sai === "S" ? "Escolher lotes" : "Informar lotes"}</button>
            <span class="small ${ok ? "text-muted" : "text-warning"}">${texto}${it.lotes.length && !ok ? " · a soma é diferente da quantidade" : ""}</span>
        </div>
    </div>`;
}

function avisosHtml(it) {
    const p = it.produto;
    if (!p) return "";
    const partes = [];
    if (p.ativo === "N") partes.push('<span class="badge badge-light border">Produto inativo</span> o acerto é aceito, confira se é o produto certo.');
    if (p.bloqueio_balanco) partes.push(`<span class="text-danger">${escapar(p.bloqueio_balanco)}</span>`);
    return partes.length ? `<div class="campo-alerta mb-2">${partes.join("<br>")}</div>` : "";
}

function linhaHtml(it, n) {
    const u = unidade(it);
    const nome = it.produto ? `${it.produto.codigo} - ${it.produto.descricao}` : "";
    return `
        <div class="item-acerto" data-uid="${it.uid}">
            <div class="d-flex flex-wrap align-items-center justify-content-between mb-1" style="gap:.5rem">
                <strong>Produto ${n + 1}${it.da_grade ? ' <small class="text-muted">(da grade)</small>' : ""}</strong>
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
                        <label for="item_quantidade_${it.uid}" class="${it.da_grade ? "" : "obrigatorio"}">Quantidade${u ? ` (${escapar(u.sigla)})` : ""}</label>
                        <input type="text" id="item_quantidade_${it.uid}" class="form-control text-right item-quantidade" inputmode="decimal" autocomplete="off" value="${escapar(it.quantidade)}">
                        ${u ? `<div class="ajuda">Unidade padrão de ${it.ent_sai === "S" ? "saída" : "entrada"}${Number(u.fator_qtde) !== 1 ? ` (fator ${qtd(u.fator_qtde)})` : ""}${u.fracionavel === "N" ? "; só números inteiros" : ""}.</div>` : ""}
                    </div>
                </div>
            </div>
            <div class="item-saldo mb-2">${saldoHtml(it)}</div>
            <div class="item-lotes-area">${lotesHtml(it)}</div>
            <div class="item-avisos">${avisosHtml(it)}</div>
        </div>`;
}

function resumo() {
    const comQtd = itens.filter((it) => it.produto && num(it.quantidade) > 0).length;
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "linha" : "linhas"}, ${comQtd} com quantidade` : "");
}

function desenhar() {
    $("#lista_itens").html(itens.length ? itens.map(linhaHtml).join("") : '<p class="text-muted mb-2">Nenhum produto. Use "Adicionar produto" ou "Carregar grade".</p>');
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.getElementById("lista_itens"));
    resumo();
}

/** Atualiza só as partes da linha que dependem da quantidade (sem redesenhar o campo em edição). */
function atualizarLinha(it) {
    const $l = $(`.item-acerto[data-uid="${it.uid}"]`);
    $l.find(".item-saldo").html(saldoHtml(it));
    $l.find(".item-lotes-area").html(lotesHtml(it));
    resumo();
}

const linhaDe = (el) => itens.find((it) => it.uid === Number($(el).closest(".item-acerto").data("uid")));

/** Dados dos produtos no setor atual (unidade padrão, saldo, lote, inativo, balanço). */
async function dadosProdutos(codigos) {
    if (!codigos.length) return new Map();
    const r = await api_get("/acerto_estoque/produtos", { setor: setorAtual(), produtos: codigos.join(",") }).catch(() => null);
    if (!r || !Array.isArray(r.data)) {
        Swal.fire("Produtos do acerto", "Não foi possível consultar os produtos agora. Tente novamente.", "error");
        return null;
    }
    if (r.casas !== undefined) casas = Number(r.casas);
    return new Map(r.data.map((p) => [Number(p.codigo), p]));
}

async function escolherProduto(it) {
    if (!setorAtual()) {
        await Swal.fire({ icon: "info", title: "Escolha o setor", text: "Escolha primeiro o setor do acerto: o estoque e os lotes dependem dele." });
        $("#setor").trigger("focus");
        return;
    }
    buscarProduto({
        titulo: "Produto do acerto",
        params: {},
        aoSelecionar: async (p) => {
            const dados = await dadosProdutos([Number(p.codigo)]);
            if (!dados || !dados.get(Number(p.codigo))) return;
            it.produto = dados.get(Number(p.codigo));
            it.lotes = [];
            alterado = true;
            desenhar();
            $(`#item_quantidade_${it.uid}`).trigger("focus");
        },
    });
}

async function informarLotes(it) {
    const q = num(it.quantidade);
    if (!(q > 0)) {
        await Swal.fire({ icon: "info", title: "Informe a quantidade", text: "Digite a quantidade antes de distribuir nos lotes." });
        $(`#item_quantidade_${it.uid}`).trigger("focus");
        return;
    }
    const lotes = await distribuirLotes({
        produto: { codigo: it.produto.codigo, descricao: it.produto.descricao }, quantidade: q, unidade: unidade(it).sigla,
        setor: setorAtual(), entSai: it.ent_sai, lotes: it.lotes,
    });
    if (!lotes) return;
    it.lotes = lotes;
    alterado = true;
    atualizarLinha(it);
}

/** Troca de setor: o estoque e os lotes (da saída) mudam; os lotes escolhidos são apagados. */
async function trocarSetor() {
    const comLotes = itens.filter((it) => it.lotes.length).length;
    itens.forEach((it) => { it.lotes = []; });
    const codigos = itens.filter((it) => it.produto).map((it) => it.produto.codigo);
    if (codigos.length) {
        const dados = await dadosProdutos(codigos);
        if (dados) itens.forEach((it) => { if (it.produto && dados.get(it.produto.codigo)) it.produto = dados.get(it.produto.codigo); });
    }
    desenhar();
    if (comLotes) toastr["info"]("O setor mudou: informe de novo os lotes dos produtos que controlam lote/série.");
}

function carregarGrade() {
    if (!setorAtual()) {
        Swal.fire({ icon: "info", title: "Escolha o setor", text: "Escolha primeiro o setor do acerto." }).then(() => $("#setor").trigger("focus"));
        return;
    }
    abrirBusca({
        titulo: "Carregar grade",
        endpoint: "/grade/",
        params: {},
        placeholder: "Descrição, referência ou código da grade",
        ordem: { campo: "descricao", ordem: "asc" },
        item: (g) => ({
            titulo: `${g.codigo} - ${String(g.descricao || "").trim()}`,
            subtitulo: [g.grupo_nome, g.marca_nome].filter(Boolean).join(" · "),
            detalhes: [{ icone: "fa-boxes", texto: g.qtd_variacoes ? `${g.qtd_variacoes} produtos` : "" }, { icone: "fa-th", texto: g.eixos || "" }],
            selo: g.ativo === "N" ? { texto: "Inativa", cor: "secondary" } : null,
        }),
        aoSelecionar: async (g) => {
            const r = await api_get(`/acerto_estoque/grade/${g.codigo}`, { setor: setorAtual() }).catch(() => null);
            if (!r || !Array.isArray(r.data)) {
                Swal.fire("Carregar grade", "Não foi possível carregar os produtos da grade agora. Tente novamente.", "error");
                return;
            }
            if (!r.data.length) {
                Swal.fire("Carregar grade", "A grade não tem produtos.", "info");
                return;
            }
            if (r.casas !== undefined) casas = Number(r.casas);
            const ja = new Set(itens.filter((it) => it.produto).map((it) => it.produto.codigo));
            itens = itens.filter((it) => it.produto);
            const novos = r.data.filter((p) => !ja.has(Number(p.codigo)));
            novos.forEach((p) => itens.push(itemVazio({ produto: p, da_grade: true, grade: Number(g.codigo) })));
            alterado = true;
            desenhar();
            toastr["success"](`${novos.length} ${novos.length === 1 ? "produto carregado" : "produtos carregados"} da grade ${r.grade.descricao}${novos.length < r.data.length ? ` (${r.data.length - novos.length} já estavam na lista)` : ""}. Preencha a quantidade dos que vão ser acertados.`);
        },
    });
}

/* ------------------------------------------------------------------ gravar */

function validar() {
    const pendencias = [];
    let primeiro = null;
    const marcar = (seletor, texto) => { pendencias.push(texto); if (!primeiro) primeiro = seletor; };
    if (!setorAtual()) marcar("#setor", "Escolha o setor.");
    if (!$("#historico").val().trim()) marcar("#historico", "Informe o histórico (o motivo do acerto).");
    const validas = itens.filter((it) => !(it.da_grade && !(num(it.quantidade) > 0)));
    if (!validas.some((it) => it.produto && num(it.quantidade) > 0)) marcar("#btn_adicionar_item", "Informe ao menos um produto com quantidade maior que zero.");
    validas.forEach((it) => {
        const n = itens.indexOf(it) + 1;
        if (!it.produto) { marcar(`#item_produto_${it.uid}`, `Produto ${n}: escolha o produto (ou remova a linha).`); return; }
        const q = num(it.quantidade);
        const u = unidade(it);
        if (!(q > 0)) marcar(`#item_quantidade_${it.uid}`, `Produto ${n} (${it.produto.descricao}): a quantidade deve ser maior que zero.`);
        else if (u.fracionavel === "N" && casasDe(q) > 0) marcar(`#item_quantidade_${it.uid}`, `Produto ${n} (${it.produto.descricao}): a unidade ${u.sigla} não é fracionável; use número inteiro.`);
        else if (casasDe(q) > casas) marcar(`#item_quantidade_${it.uid}`, `Produto ${n} (${it.produto.descricao}): a quantidade aceita no máximo ${casas} casas decimais.`);
        if (it.produto.controla_lote === "S" && q > 0 && !lotesConferem(it.lotes, q)) marcar(`#item_quantidade_${it.uid}`, `Produto ${n} (${it.produto.descricao}): informe os lotes/séries da quantidade ${qtd(q)}.`);
        if (it.produto.bloqueio_balanco) marcar(`#item_produto_${it.uid}`, `Produto ${n} (${it.produto.descricao}): ${it.produto.bloqueio_balanco}`);
    });
    return { pendencias, primeiro, validas };
}

async function salvar() {
    const { pendencias, primeiro, validas } = validar();
    $("#historico_alerta").toggleClass("d-none", !!$("#historico").val().trim()).text($("#historico").val().trim() ? "" : "Informe o histórico.");
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Confira antes de salvar", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        if (primeiro) $(primeiro).trigger("focus");
        return;
    }
    const gravar = validas.filter((it) => it.produto && num(it.quantidade) > 0);
    const inativos = gravar.filter((it) => it.produto.ativo === "N");
    const negativos = gravar.filter((it) => it.ent_sai === "S" && (Number(it.produto.saldo.S) || 0) - num(it.quantidade) < 0);
    const avisos = [
        ...inativos.map((it) => `${it.produto.codigo} - ${it.produto.descricao} está inativo.`),
        ...negativos.map((it) => `${it.produto.codigo} - ${it.produto.descricao}: a saída deixa o estoque do setor negativo (a empresa pode não permitir).`),
    ];
    const confirmacao = await Swal.fire({
        icon: avisos.length ? "warning" : "question",
        title: gravar.length === 1 ? "Gravar o acerto?" : `Gravar ${gravar.length} acertos?`,
        html: `${gravar.length === 1 ? "Será gravado 1 acerto" : `Será gravado um acerto para cada um dos ${gravar.length} produtos`} no setor ${escapar($("#setor option:selected").text())}. O acerto não pode ser alterado nem excluído depois: a correção é o estorno.
            ${avisos.length ? `<ul class="text-left small mt-2 mb-0">${avisos.map((a) => `<li>${escapar(a)}</li>`).join("")}</ul>` : ""}`,
        showCancelButton: true,
        confirmButtonText: "Gravar",
        cancelButtonText: "Voltar",
        confirmButtonColor: "#1e1d3f",
    });
    if (!confirmacao.isConfirmed) return;
    const corpo = {
        setor: setorAtual(),
        historico: $("#historico").val().trim(),
        itens: gravar.map((it) => ({
            produto: it.produto.codigo, ent_sai: it.ent_sai, quantidade: num(it.quantidade), da_grade: it.da_grade, grade: it.grade,
            ...(it.produto.controla_lote === "S" ? { lotes: it.lotes } : {}),
        })),
    };
    $("#btn_salvar").prop("disabled", true);
    const res = await api_requisicao("POST", "/acerto_estoque", corpo);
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
        confirmButtonColor: "#1e1d3f",
    });
    const primeiroAcerto = res.dados.acertos && res.dados.acertos[0] ? res.dados.acertos[0].item : "";
    location.href = `${base()}/purchase/stock_adjustments${primeiroAcerto ? `?abrir=${primeiroAcerto}` : ""}`;
}

async function iniciarCriacao() {
    const agora = new Date();
    $("#data").val(`${agora.toLocaleDateString("pt-BR")} ${agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`);
    const r = await api_get("/acerto_estoque/setores").catch(() => null);
    setores = r && Array.isArray(r.data) ? r.data : [];
    setores.forEach((s) => $("#setor").append(new Option(`${s.codigo} - ${s.nome}`, s.codigo)));
    if (!setores.length) {
        $("#setor").after('<div class="campo-alerta">Nenhum setor ativo disponível para você: confira a Liberação de filial e os setores do seu cadastro.</div>');
    } else if (setores.length === 1) {
        $("#setor").val(setores[0].codigo);
    }
    itens = [itemVazio()];
    desenhar();

    $("#setor").on("change", () => { alterado = true; trocarSetor(); });
    $("#historico").on("input", () => { alterado = true; $("#historico_alerta").addClass("d-none"); });
    $("#btn_adicionar_item").on("click", () => {
        const it = itemVazio();
        itens.push(it);
        desenhar();
        escolherProduto(it);
    });
    $("#btn_carregar_grade").on("click", carregarGrade);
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
            it.lotes = [];
            alterado = true;
            desenhar();
        })
        .on("input", ".item-quantidade", function () {
            const it = linhaDe(this);
            it.quantidade = $(this).val();
            alterado = true;
            atualizarLinha(it);
        })
        .on("click", ".item-lotes", function () { informarLotes(linhaDe(this)); });
    $("#btn_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#setor").trigger("focus");
}

/* ------------------------------------------------------------------ visualizar */

const campo = (rotulo, valor, classe = "col-12 col-sm-6 col-lg-3") => `<div class="${classe}"><div class="form-group"><label>${rotulo}</label><div>${valor || '<span class="text-muted">—</span>'}</div></div></div>`;

async function iniciarVisualizacao() {
    const item = $("#id").val();
    const r = await api_requisicao("GET", `/acerto_estoque/${item}`);
    if (!r.ok) {
        $("#dados_acerto").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar o acerto agora.")}</div>`);
        return;
    }
    const d = r.dados;
    $("#acerto_subtitulo").text(`${d.ent_sai === "S" ? "Saída" : "Entrada"} de ${qtd(d.quantidade)} ${d.unidade} · ${d.produto} - ${d.produto_descricao}`);
    $("#selos_acerto").html(`<div class="d-flex flex-wrap align-items-center" style="gap:.25rem">${seloEntSai(d.ent_sai)} ${d.estornado_por || d.estorno_de ? seloSituacao(d) : ""}</div>`);
    const produto = `<a ${linkPermitido(`${base()}/general/products/view/${d.produto}`, "produto")}>${escapar(d.produto)} - ${escapar(d.produto_descricao)}</a>${d.produto_ativo === "N" ? ' <span class="badge badge-light border">Inativo</span>' : ""}${d.produto_referencia ? `<div class="ajuda">Ref. ${escapar(d.produto_referencia)}</div>` : ""}`;
    $("#dados_acerto").html(`<div class="row">
        ${campo("Nº do acerto", `<span class="grid-numero">${escapar(d.item)}</span>`)}
        ${campo("Data", `${dataBr(d.data)} ${escapar(d.hora || "")}`)}
        ${campo("Usuário", escapar(d.usuario_nome || ""))}
        ${campo("Setor", escapar(d.setor_nome))}
        ${campo("Produto", produto, "col-12 col-lg-6")}
        ${campo("Entrada ou saída", seloEntSai(d.ent_sai))}
        ${campo("Quantidade", quantidadeHtml(d))}
        ${campo("Histórico", d.historico ? `<span style="white-space:pre-wrap">${escapar(d.historico)}</span>` : "", "col-12 col-lg-6")}
        ${campo("Estoque atual do produto no setor", `<b>${qtd(d.saldo_atual.saldo)}</b> ${escapar(d.saldo_atual.unidade || "")}`)}
        ${campo("Origem", d.por_grade === "S" ? "Lançado pela grade" : "Lançado por produto")}
        ${d.ver_custos ? campo("Custo médio gravado", `${moeda(d.custo_medio)} <small class="text-muted">por unidade base</small>`) + campo("Último custo gravado", moeda(d.ult_custo)) + campo("Valor (custo médio)", moeda(d.valor_medio)) + campo("Valor (último custo)", moeda(d.valor_ultimo)) : ""}
    </div>`);
    $("#lotes_acerto").html(d.lotes.length
        ? `<div class="table-responsive"><table class="table table-sm mb-2"><thead><tr><th>Lote</th><th>Série</th><th>Validade</th><th class="text-right">Quantidade</th></tr></thead><tbody>
            ${d.lotes.map((l) => `<tr><td>${escapar(l.lote || "—")}</td><td>${escapar(l.serie || "—")}</td><td>${dataBr(l.validade) || "Sem validade"}</td><td class="text-right">${qtd(l.quantidade)} ${escapar(d.unidade)}</td></tr>`).join("")}
            </tbody></table></div>`
        : `<p class="text-muted">${d.controla_lote === "S" ? "Acerto gravado sem lotes (feito pelo SAX desktop pela grade ou antes do controle de lote)." : "O produto não controla lote/série."}</p>`);
    if (d.estornado_por || d.estorno_de) {
        const outro = d.estornado_por || d.estorno_de;
        $("#aviso_estorno").removeClass("d-none").html(`<div><i class="fas fa-undo mr-1"></i> ${d.estornado_por
            ? `Este acerto foi estornado pelo <a href="${base()}/purchase/stock_adjustments/view/${escapar(outro)}">acerto ${escapar(outro)}</a>: o estoque já foi devolvido.`
            : `Este acerto é o estorno do <a href="${base()}/purchase/stock_adjustments/view/${escapar(outro)}">acerto ${escapar(outro)}</a>.`}</div>`);
    }
    $("#menu_mais_acoes").html(menuAcoes(d));
    ligarAcoes({ registro: () => d, aoEstornar: (novo) => { location.href = `${base()}/purchase/stock_adjustments/view/${novo}`; } });
    if (d.pode_estornar) $("#btn_estornar").removeClass("d-none");
    $("#btn_estornar").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        estornarAcerto(d, (novo) => { location.href = `${base()}/purchase/stock_adjustments/view/${novo}`; });
    });
    iniciarHistorico({ tabela: "ace_hist", registroId: d.item });
}

export function iniciarFormulario(m) {
    modo = m;
    $(modo === "view" ? iniciarVisualizacao : iniciarCriacao);
}
