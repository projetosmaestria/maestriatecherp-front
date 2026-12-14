import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { escapar, base, moeda } from "../../../helpers/acoes_registro.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarProduto } from "../../../helpers/buscas/produto.js";
import { buscarColaborador, textoColaborador } from "../../../helpers/buscas/colaborador.js";
import { distribuirLotes, lotesConferem, resumoLotes } from "../../../helpers/buscas/lote_serie.js";
import { menuAcoes, ligarAcoes, efetuar, avisarErro, comConfirmacaoDeSaldo } from "../utils/acoes.js";
import { seloSituacao, qtd, dataBr, SITUACOES } from "../utils/listagem.js";

/*
 * Compras e Estoque > Transferências entre setores: um módulo para os três modos (create, edit e view).
 * Novo/alterar (CadTransferenciaEntreSetores.pas): setores de origem e de destino, data, requerente (padrão o usuário,
 * busca compartilhada helpers/buscas/colaborador.js), OP (obrigatória sem a 053.12), pedido, centro de custo e o
 * histórico; produtos pela busca compartilhada (helpers/buscas/produto.js), cada um com a unidade (a sugerida é a de
 * fator 1), a quantidade, o estoque real e o reservado em orçamentos na origem, e os lotes/séries escolhidos no setor de
 * origem (helpers/buscas/lote_serie.js). "Trazer itens da OP" (empenho disponível) e "Trazer itens do pedido" (com os
 * lotes separados). A API confere tudo de novo; o saldo insuficiente pede confirmação (ou o aviso da permissão 053.07).
 * Visualizar: os dados, os produtos com os lotes, Efetuar, "Mais ações" e o histórico de alterações.
 */

let modo = "create";
let alterado = false;
let itens = [];
let casas = 7;
let sequencia = 0;
let registro = null;

const num = (v) => {
    const t = String(v ?? "").trim().replace(/[^\d,.-]/g, "");
    if (!t) return 0;
    const n = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : 0;
};
const casasDe = (n) => { const s = String(n); return s.includes(".") ? s.split(".")[1].length : 0; };
const origemAtual = () => Number($("#origem").val()) || 0;
/** Foco no campo; nos selects com select2 (origem e destino), na caixa visível dele. */
const focar = (seletor) => {
    const $c = $(seletor);
    if ($c.hasClass("select2-hidden-accessible")) $c.next(".select2-container").find(".select2-selection").trigger("focus");
    else $c.trigger("focus");
};
const codigoAtual = () => Number($("#id").val()) || 0;
const opObrigatoria = () => $("#op_obrigatoria").val() === "S";
const itemVazio = (extra = {}) => ({ uid: ++sequencia, produto: null, unidade: "", quantidade: "", lotes: [], ordem_producao: 0, disponivel_op: null, ...extra });
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Lotes vindos da API (lote_serie) no formato do modal e da gravação (lote_serie_id). */
const lotesDaApi = (lotes) => (lotes || []).map((l) => ({ lote_serie_id: Number(l.lote_serie_id || l.lote_serie) || 0, lote: l.lote || "", serie: l.serie || "", validade: l.validade || "", quantidade: Number(l.quantidade) || 0 }));

/* ------------------------------------------------------------------ linhas */

/** Unidades do produto; sem nenhuma cadastrada, a sigla do item (ou UND) com fator 1, como a API aceita. */
const unidadesDe = (it) => (it.produto && (it.produto.unidades || []).length ? it.produto.unidades : it.produto ? [{ sigla: it.unidade || "UND", fator_qtde: 1, fracionavel: "S" }] : []);
const unidadeDe = (it) => unidadesDe(it).find((u) => u.sigla === it.unidade) || null;
const fatorDe = (it) => { const u = unidadeDe(it); return u ? Number(u.fator_qtde) || 1 : 1; };

function saldoHtml(it) {
    if (!it.produto) return "";
    if (!origemAtual()) return '<span class="text-muted">Escolha o setor de origem para ver o estoque.</span>';
    const p = it.produto.posicao;
    if (!p) return "";
    const base = it.produto.unidade_base || it.unidade;
    const q = num(it.quantidade) * fatorDe(it);
    const depois = p.real - q;
    const partes = [`Estoque real na origem: <b>${qtd(p.real)}</b> ${escapar(base)}`];
    if (q > 0) partes.push(`→ <b class="${depois < 0 ? "text-danger" : ""}">${qtd(depois)}</b> ${escapar(base)}${depois < 0 ? " (insuficiente)" : ""}`);
    if (p.saldo !== p.real) partes.push(`<span class="text-muted">(saldo físico ${qtd(p.saldo)})</span>`);
    if (p.reservado > 0) partes.push(`<span class="${q > 0 && depois < p.reservado ? "text-warning" : "text-muted"}">· reservado em orçamentos: ${qtd(p.reservado)}</span>`);
    if (it.disponivel_op !== null && it.disponivel_op !== undefined) partes.push(`<span class="text-muted">· disponível na OP: ${qtd(it.disponivel_op)}</span>`);
    return partes.join(" ");
}

function lotesHtml(it) {
    if (!it.produto || it.produto.controla_lote !== "S") return "";
    const q = num(it.quantidade);
    const ok = lotesConferem(it.lotes, q);
    const texto = it.lotes.length ? escapar(resumoLotes(it.lotes)) : "Nenhum lote escolhido";
    return `<div class="form-group">
        <label>Lotes/séries (do setor de origem)</label>
        <div class="d-flex flex-wrap align-items-center" style="gap:.5rem">
            <button type="button" class="btn btn-sm ${ok ? "btn-light border" : "btn-outline-warning"} item-lotes"><i class="fas fa-layer-group mr-1"></i>Escolher lotes</button>
            <span class="small ${ok ? "text-muted" : "text-warning"}">${texto}${it.lotes.length && !ok ? " · a soma é diferente da quantidade" : ""}</span>
        </div>
    </div>`;
}

function linhaHtml(it, n) {
    const nome = it.produto ? `${it.produto.codigo} - ${it.produto.descricao}` : "";
    const u = unidadeDe(it);
    const opcoes = it.produto ? unidadesDe(it).map((x) => `<option value="${escapar(x.sigla)}"${x.sigla === it.unidade ? " selected" : ""}>${escapar(x.sigla)}${Number(x.fator_qtde) !== 1 ? ` (fator ${qtd(x.fator_qtde)})` : ""}</option>`).join("") : "";
    return `
        <div class="item-transf" data-uid="${it.uid}">
            <div class="d-flex flex-wrap align-items-center justify-content-between mb-1" style="gap:.5rem">
                <strong>Produto ${n + 1}${it.ordem_producao ? ` <small class="text-muted">(OP ${escapar(it.ordem_producao)})</small>` : ""}</strong>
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
                        ${it.produto && (it.produto.referencia || it.produto.ativo === "N") ? `<div class="ajuda">${it.produto.referencia ? `Ref. ${escapar(it.produto.referencia)}` : ""}${it.produto.ativo === "N" ? ' <span class="badge badge-light border">Produto inativo: não pode ser transferido</span>' : ""}</div>` : ""}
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
            <div class="item-saldo mb-2">${saldoHtml(it)}</div>
            <div class="item-lotes-area">${lotesHtml(it)}</div>
        </div>`;
}

function resumo() {
    $("#resumo_itens").text(itens.length ? `· ${itens.length} ${itens.length === 1 ? "produto" : "produtos"}` : "");
}

function desenhar() {
    $("#lista_itens").html(itens.length ? itens.map(linhaHtml).join("") : '<p class="text-muted mb-2">Nenhum produto. Use "Adicionar produto" ou traga os itens da OP ou do pedido.</p>');
    resumo();
}

function atualizarLinha(it) {
    const $l = $(`.item-transf[data-uid="${it.uid}"]`);
    $l.find(".item-saldo").html(saldoHtml(it));
    $l.find(".item-lotes-area").html(lotesHtml(it));
    resumo();
}

const linhaDe = (el) => itens.find((it) => it.uid === Number($(el).closest(".item-transf").data("uid")));

/** Dados dos produtos na origem atual (unidades, estoque real, reservado, lote, inativo). */
async function dadosProdutos(codigos) {
    if (!codigos.length) return new Map();
    const r = await api_get("/transferencia_setores/produtos", { origem: origemAtual(), produtos: codigos.join(","), transferencia: codigoAtual() }).catch(() => null);
    if (!r || !Array.isArray(r.data)) {
        Swal.fire("Produtos da transferência", "Não foi possível consultar os produtos agora. Tente novamente.", "error");
        return null;
    }
    if (r.casas !== undefined) casas = Number(r.casas);
    return new Map(r.data.map((p) => [Number(p.codigo), p]));
}

async function escolherProduto(it) {
    if (!origemAtual()) {
        await Swal.fire({ icon: "info", title: "Escolha o setor de origem", text: "Escolha primeiro o setor de origem: o estoque e os lotes dependem dele." });
        focar("#origem");
        return;
    }
    buscarProduto({
        titulo: "Produto da transferência",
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
            it.lotes = [];
            alterado = true;
            desenhar();
            $(`#item_quantidade_${it.uid}`).trigger("focus");
        },
    });
}

async function escolherLotes(it) {
    const q = num(it.quantidade);
    if (!(q > 0)) {
        await Swal.fire({ icon: "info", title: "Informe a quantidade", text: "Digite a quantidade antes de escolher os lotes." });
        $(`#item_quantidade_${it.uid}`).trigger("focus");
        return;
    }
    const lotes = await distribuirLotes({ produto: { codigo: it.produto.codigo, descricao: it.produto.descricao }, quantidade: q, unidade: it.unidade, setor: origemAtual(), entSai: "S", lotes: it.lotes });
    if (!lotes) return;
    it.lotes = lotes;
    alterado = true;
    atualizarLinha(it);
}

/** Troca da origem: estoque e lotes mudam; os lotes escolhidos são apagados. */
async function trocarOrigem() {
    const comLotes = itens.filter((it) => it.lotes.length).length;
    itens.forEach((it) => { it.lotes = []; });
    const codigos = itens.filter((it) => it.produto).map((it) => it.produto.codigo);
    if (codigos.length) {
        const dados = await dadosProdutos(codigos);
        if (dados) itens.forEach((it) => { if (it.produto && dados.get(it.produto.codigo)) it.produto = dados.get(it.produto.codigo); });
    }
    desenhar();
    if (comLotes) toastr["info"]("O setor de origem mudou: escolha de novo os lotes dos produtos que controlam lote/série.");
}

/** Substitui a lista pelos itens trazidos (OP ou pedido), depois de confirmar quando já há produtos. */
async function substituirItens(novos, origemTexto) {
    if (itens.some((it) => it.produto)) {
        const c = await Swal.fire({ icon: "question", title: `Trazer os itens ${origemTexto}?`, text: "Os produtos da lista serão trocados pelos itens trazidos.", showCancelButton: true, confirmButtonText: "Trazer", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
        if (!c.isConfirmed) return false;
    }
    itens = novos;
    alterado = true;
    desenhar();
    return true;
}

function escolherOp() {
    abrirBusca({
        titulo: "Ordem de produção",
        endpoint: "/transferencia_setores/ops",
        params: {},
        placeholder: "Código da produção, nº da OP ou produto",
        item: (o) => ({
            codigo: o.codigo,
            titulo: `OP ${o.cod_producao || o.codigo} - ${o.produto_descricao || ""}`,
            subtitulo: `Produto ${o.produto} · quantidade ${qtd(o.quantidade)}`,
            detalhes: [{ icone: "fa-calendar", texto: o.inicio ? `Início ${dataBr(o.inicio)}` : "" }, { icone: "fa-flag-checkered", texto: o.previsao ? `Previsão ${dataBr(o.previsao)}` : "" }],
            selo: o.situacao === "E" ? { texto: "Encerrada", cor: "secondary" } : { texto: "Aberta", cor: "success" },
        }),
        aoSelecionar: (o) => {
            $("#producao").val(o.codigo);
            $("#producao_texto").val(`OP ${o.cod_producao || o.codigo} - ${o.produto_descricao || ""}`);
            $("#historico").val(`Ordem de Produção: ${o.cod_producao || o.codigo}, Produto: ${o.produto}/${o.produto_descricao || ""}`);
            alterado = true;
        },
        temValor: () => !!$("#producao").val(),
        aoLimpar: () => { $("#producao").val(""); $("#producao_texto").val(""); alterado = true; },
    });
}

async function trazerItensOp() {
    const op = Number($("#producao").val()) || 0;
    if (!op) { Swal.fire({ icon: "info", title: "Escolha a ordem de produção", text: "Escolha primeiro a OP no campo Ordem de produção." }); return; }
    if (!origemAtual()) { Swal.fire({ icon: "info", title: "Escolha o setor de origem", text: "Escolha primeiro o setor de origem." }); return; }
    const r = await api_get(`/transferencia_setores/ops/${op}/itens`, { origem: origemAtual(), transferencia: codigoAtual() }).catch(() => null);
    if (!r || !Array.isArray(r.data)) { Swal.fire("Itens da OP", "Não foi possível consultar o empenho da OP agora. Tente novamente.", "error"); return; }
    if (!r.data.length) { Swal.fire({ icon: "info", title: "Itens da OP", text: "A OP não tem itens disponíveis para transferir (empenho já transferido ou sem empenho)." }); return; }
    // Quantidade disponível na unidade de fator 1 (como o desktop)
    const novos = r.data.map((p) => itemVazio({ produto: p, unidade: (p.unidades.find((u) => Number(u.fator_qtde) === 1) || p.unidade_padrao || {}).sigla || "UND", quantidade: String(p.disponivel), ordem_producao: op, disponivel_op: p.disponivel }));
    if (!(await substituirItens(novos, "da OP"))) return;
    if (r.op && r.op.historico) $("#historico").val(r.op.historico);
    if (r.indisponiveis && r.indisponiveis.length) Swal.fire({ icon: "info", title: "Itens indisponíveis", html: `Estes produtos da OP já foram transferidos e ficaram de fora:<ul class="text-left small mb-0">${r.indisponiveis.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>` });
    else if (novos.some((it) => it.produto.controla_lote === "S")) toastr["info"]("Escolha os lotes dos produtos que controlam lote/série.");
}

function escolherPedido() {
    abrirBusca({
        titulo: "Pedido de venda",
        endpoint: "/transferencia_setores/pedidos",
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
    if (!origemAtual()) { Swal.fire({ icon: "info", title: "Escolha o setor de origem", text: "Escolha primeiro o setor de origem." }); return; }
    const r = await api_get(`/transferencia_setores/pedidos/${pedido}/itens`, { origem: origemAtual() }).catch(() => null);
    if (!r || !Array.isArray(r.data)) { Swal.fire("Itens do pedido", "Não foi possível consultar os itens do pedido agora. Tente novamente.", "error"); return; }
    if (!r.data.length) { Swal.fire({ icon: "info", title: "Itens do pedido", text: "O pedido não tem produtos." }); return; }
    const novos = r.data.map((p) => {
        const valida = !(p.unidades || []).length || p.unidades.some((u) => u.sigla === p.unidade);
        return itemVazio({ produto: p, unidade: valida ? p.unidade : (p.unidade_padrao || {}).sigla || "UND", quantidade: String(p.quantidade), lotes: lotesDaApi(p.lotes) });
    });
    if (!(await substituirItens(novos, "do pedido"))) return;
    $("#historico").val(r.pedido && r.pedido.historico ? r.pedido.historico : `Pedido: ${pedido}`);
}

/* ------------------------------------------------------------------ gravar */

function validar() {
    const pendencias = [];
    let primeiro = null;
    const marcar = (seletor, texto) => { pendencias.push(texto); if (!primeiro) primeiro = seletor; };
    if (!origemAtual()) marcar("#origem", "Escolha o setor de origem.");
    if (!$("#destino").val()) marcar("#destino", "Escolha o setor de destino.");
    if (origemAtual() && String(origemAtual()) === String($("#destino").val())) marcar("#destino", "Os setores de origem e de destino devem ser diferentes.");
    // Setor inativo só aparece para consulta ("Mostrar setores"): não pode ser origem nem destino (a API também recusa)
    [["#origem", "origem"], ["#destino", "destino"]].forEach(([id, rotulo]) => {
        const s = setorInativo($(id).val());
        if (s) marcar(id, `O setor de ${rotulo} ${s.codigo} - ${s.nome} está inativo: escolha um setor ativo. Setores inativos só aparecem na lista para consulta.`);
    });
    if (!$("#data_mov").val()) marcar("#data_mov", "Informe a data.");
    if (!$("#requerente").val()) marcar("#btn_requerente", "Escolha o requerente.");
    if (opObrigatoria() && !$("#producao").val()) marcar("#btn_producao", "Escolha a ordem de produção (obrigatória para você).");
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
        if (it.produto.controla_lote === "S" && q > 0 && !lotesConferem(it.lotes, q)) marcar(`#item_quantidade_${it.uid}`, `${nome}: escolha os lotes/séries da quantidade ${qtd(q)}.`);
    });
    return { pendencias, primeiro };
}

async function salvar() {
    const { pendencias, primeiro } = validar();
    $("#historico_alerta").toggleClass("d-none", !!$("#historico").val().trim()).text($("#historico").val().trim() ? "" : "Informe o histórico.");
    if (pendencias.length) {
        await Swal.fire({ icon: "warning", title: "Confira antes de salvar", html: `<ul class="text-left mb-0">${pendencias.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        if (primeiro) focar(primeiro);
        return;
    }
    const corpo = {
        data_mov: $("#data_mov").val(), requerente: Number($("#requerente").val()) || 0, centro_custo: Number($("#centro_custo").val()) || 0,
        origem: origemAtual(), destino: Number($("#destino").val()) || 0, pedido: Number($("#pedido").val()) || 0, producao: Number($("#producao").val()) || 0,
        historico: $("#historico").val().trim(),
        itens: itens.filter((it) => it.produto).map((it) => ({
            produto: it.produto.codigo, quantidade: num(it.quantidade), unidade: it.unidade, ordem_producao: it.ordem_producao || 0,
            ...(it.produto.controla_lote === "S" ? { lotes: it.lotes.map((l) => ({ lote_serie_id: l.lote_serie_id, lote: l.lote, serie: l.serie, quantidade: l.quantidade })) } : {}),
        })),
    };
    $("#btn_salvar").prop("disabled", true);
    const res = await comConfirmacaoDeSaldo(modo === "edit" ? "PUT" : "POST", modo === "edit" ? `/transferencia_setores/${codigoAtual()}` : "/transferencia_setores", corpo);
    $("#btn_salvar").prop("disabled", false);
    if (!res) return;
    if (!res.ok) { avisarErro(res, "Não foi possível gravar a transferência"); return; }
    alterado = false;
    const extras = (res.dados.avisos || []).map((a) => `<li>${escapar(a)}</li>`).join("");
    await Swal.fire({ icon: "success", title: "Transferência gravada", html: `${escapar(res.dados.message)}${extras ? `<ul class="text-left small mt-2 mb-0">${extras}</ul>` : ""}`, confirmButtonColor: "#1e1d3f" });
    location.href = `${base()}/purchase/stock_transfers/view/${res.dados.codigo}`;
}

/* ------------------------------------------------------------------ iniciar (novo e alterar) */

// Todos os setores liberados (com o ativo); "Mostrar setores" escolhe ativos (padrão), inativos ou todos
let setoresTodos = [];
const setorInativo = (codigo) => (codigo ? setoresTodos.find((x) => String(x.codigo) === String(codigo) && x.ativo === "N") : null);

/** Remonta origem e destino pela situação escolhida, mantendo o setor já escolhido (marcado se ficou fora do filtro). */
function preencherSetores() {
    const situacao = $("#setores_situacao").val() || "";
    const lista = setoresTodos.filter((x) => !situacao || (x.ativo === "N" ? "N" : "S") === situacao);
    ["#origem", "#destino"].forEach((id) => {
        const atual = $(id).val() || "";
        $(id).html('<option value="">Selecione</option>')
            .append(lista.map((x) => new Option(`${x.codigo} - ${x.nome}${x.ativo === "N" ? " (inativo)" : ""}`, x.codigo)));
        if (atual) {
            const s = setoresTodos.find((x) => String(x.codigo) === String(atual));
            garantirOpcao($(id), atual, s ? s.nome : "");
        }
        $(id).trigger("change.select2");
    });
}

async function carregarListas() {
    const [s, c] = await Promise.all([api_get("/transferencia_setores/setores").catch(() => null), api_get("/transferencia_setores/centros_custo").catch(() => null)]);
    const setores = s && Array.isArray(s.data) ? s.data : [];
    setoresTodos = setores;
    preencherSetores();
    // Origem e destino com digitação para achar o setor (create e edit)
    $("#origem, #destino").select2({ theme: "bootstrap4", language: "pt-BR", width: "100%", placeholder: "Selecione" });
    $("#setores_situacao").on("change", preencherSetores);
    if (!setores.length) $("#origem").after('<div class="campo-alerta">Nenhum setor disponível para você: confira a Liberação de filial do seu cadastro.</div>');
    (c && Array.isArray(c.data) ? c.data : []).filter((x) => x.ativo !== "N").forEach((x) => $("#centro_custo").append(new Option(`${x.codigo} - ${x.nome}`, x.codigo)));
    // Centro de custo também com digitação para achar
    $("#centro_custo").select2({ theme: "bootstrap4", language: "pt-BR", width: "100%" });
    return setores;
}

/** Setor gravado que ficou inativo: entra na lista marcado, para o usuário ver e trocar. */
function garantirOpcao($select, codigo, nome) {
    if (codigo && !$select.find(`option[value="${codigo}"]`).length) $select.append(new Option(`${codigo} - ${nome || ""} (inativo)`, codigo));
    $select.val(codigo || "").trigger("change.select2");
}

async function iniciarEdicao() {
    await carregarListas();
    if (opObrigatoria()) { $("#producao_rotulo").addClass("obrigatorio"); $("#producao_ajuda").text("Obrigatória para você. Com a OP, cada produto tem de estar no empenho dela e a quantidade não passa do disponível."); }
    if (modo === "edit") {
        const r = await api_requisicao("GET", `/transferencia_setores/${codigoAtual()}`);
        if (!r.ok) { avisarErro(r, "Não foi possível abrir a transferência"); return; }
        const d = r.dados;
        if (d.situacao !== "A") {
            await Swal.fire({ icon: "info", title: "Transferência não está em aberto", text: `A transferência ${d.codigo} está ${(SITUACOES[d.situacao] || d.situacao).toLowerCase()}: só é possível alterar uma transferência em aberto.` });
            location.href = `${base()}/purchase/stock_transfers/view/${d.codigo}`;
            return;
        }
        garantirOpcao($("#origem"), d.origem, d.origem_nome);
        garantirOpcao($("#destino"), d.destino, d.destino_nome);
        if (d.centro_custo && !$("#centro_custo").find(`option[value="${d.centro_custo}"]`).length) $("#centro_custo").append(new Option(d.centro_custo_nome || d.centro_custo, d.centro_custo));
        $("#centro_custo").val(d.centro_custo || "").trigger("change.select2");
        $("#data_mov").val(d.data_mov);
        $("#requerente").val(d.requerente || "");
        $("#requerente_texto").val(d.requerente ? `${d.requerente} - ${d.requerente_nome || ""}` : "");
        if (d.producao) { $("#producao").val(d.producao); $("#producao_texto").val(d.op ? `OP ${d.op.cod_producao || d.op.codigo} - ${d.op.produto_descricao || ""}` : `OP ${d.producao}`); }
        if (d.pedido) { $("#pedido").val(d.pedido); $("#pedido_texto").val(`Pedido ${d.pedido}${d.pedido_dados && d.pedido_dados.cliente_nome ? ` - ${d.pedido_dados.cliente_nome}` : ""}`); }
        $("#historico").val(d.historico);
        const dados = await dadosProdutos(d.itens.map((it) => it.produto));
        itens = d.itens.map((it) => itemVazio({
            produto: (dados && dados.get(it.produto)) || { codigo: it.produto, descricao: it.descricao, unidades: it.unidades, ativo: it.ativo, controla_lote: it.controla_lote },
            unidade: it.unidade, quantidade: String(it.quantidade), lotes: lotesDaApi(it.lotes), ordem_producao: it.ordem_producao,
        }));
        iniciarHistorico({ tabela: "movinterno", registroId: d.codigo });
    } else {
        $("#data_mov").val(hojeIso());
        $("#requerente").val($("#usuario_codigo").val());
        $("#requerente_texto").val($("#usuario_codigo").val() ? `${$("#usuario_codigo").val()} - ${$("#usuario_nome").val()}` : "");
        itens = [itemVazio()];
    }
    desenhar();

    $("#origem").on("change", () => { alterado = true; trocarOrigem(); });
    $("#destino, #centro_custo, #data_mov").on("change", () => { alterado = true; });
    $("#historico").on("input", () => { alterado = true; $("#historico_alerta").addClass("d-none"); });
    $("#btn_requerente").on("click", () => buscarColaborador({
        titulo: "Requerente",
        aoSelecionar: (c) => { $("#requerente").val(c.codigo); $("#requerente_texto").val(textoColaborador(c)); alterado = true; },
    }));
    $("#btn_producao").on("click", escolherOp);
    $("#btn_pedido").on("click", escolherPedido);
    $("#btn_itens_op").on("click", trazerItensOp);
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
            const it = linhaDe(this);
            it.unidade = $(this).val();
            alterado = true;
            desenhar();
        })
        .on("input", ".item-quantidade", function () {
            const it = linhaDe(this);
            it.quantidade = $(this).val();
            alterado = true;
            atualizarLinha(it);
        })
        .on("click", ".item-lotes", function () { escolherLotes(linhaDe(this)); });
    $("#btn_salvar").on("click", salvar);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    focar("#origem");
}

/* ------------------------------------------------------------------ visualizar */

const campo = (rotulo, valor, classe = "col-12 col-sm-6 col-lg-3") => `<div class="${classe}"><div class="form-group"><label>${rotulo}</label><div>${valor || '<span class="text-muted">—</span>'}</div></div></div>`;

async function iniciarVisualizacao() {
    const r = await api_requisicao("GET", `/transferencia_setores/${codigoAtual()}`);
    if (!r.ok) {
        $("#dados_transf").html(`<div class="alert alert-warning mb-0">${r.status === 403 ? r.mensagem : escapar(r.mensagem || "Não foi possível carregar a transferência agora.")}</div>`);
        return;
    }
    const d = r.dados;
    registro = d;
    $("#transf_subtitulo").text(`${d.origem_nome || ""} → ${d.destino_nome || ""}`);
    $("#selos_transf").html(seloSituacao(d.situacao));
    const avisos = {
        A: "Em aberto: o estoque ainda não foi movimentado. Efetue para tirar os produtos da origem e colocar no destino, ou cancele.",
        E: `Efetuada em ${dataBr(d.data_efetuacao)} por ${escapar(d.responsavel_nome || "")}: os produtos já saíram da origem e entraram no destino. Para desfazer, use Estornar.`,
        C: `Cancelada em ${dataBr(d.data_efetuacao)} por ${escapar(d.responsavel_nome || "")}: o estoque não foi movimentado.`,
        X: `Estornada em ${dataBr(d.data_efetuacao)} por ${escapar(d.responsavel_nome || "")}: o estoque voltou para a origem (o motivo está no histórico).`,
    };
    if (avisos[d.situacao]) $("#aviso_situacao").removeClass("d-none").html(avisos[d.situacao]);
    $("#dados_transf").html(`<div class="row">
        ${campo("Nº da transferência", `<span class="grid-numero">${escapar(d.codigo)}</span>`)}
        ${campo("Data", dataBr(d.data_mov))}
        ${campo("Situação", seloSituacao(d.situacao))}
        ${campo(d.situacao === "C" ? "Cancelada por" : "Responsável", d.responsavel_nome ? `${escapar(d.responsavel_nome)}${d.data_efetuacao ? ` <small class="text-muted">em ${dataBr(d.data_efetuacao)}</small>` : ""}` : "")}
        ${campo("Setor de origem", `${escapar(d.origem)} - ${escapar(d.origem_nome || "")}${d.origem_ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}`)}
        ${campo("Setor de destino", `${escapar(d.destino)} - ${escapar(d.destino_nome || "")}${d.destino_ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}`)}
        ${campo("Requerente", escapar(d.requerente_nome || ""))}
        ${campo("Centro de custo", escapar(d.centro_custo_nome || ""))}
        ${campo("Ordem de produção", d.op ? escapar(`${d.op.cod_producao || d.op.codigo} - ${d.op.produto_descricao || ""}`) : d.producao ? escapar(d.producao) : "")}
        ${campo("Pedido", d.pedido ? `${escapar(d.pedido)}${d.pedido_dados && d.pedido_dados.cliente_nome ? ` · ${escapar(d.pedido_dados.cliente_nome)}` : ""}` : "")}
        ${campo("Histórico", d.historico ? `<span style="white-space:pre-wrap">${escapar(d.historico)}</span>` : "", "col-12 col-lg-6")}
    </div>`);
    const total = d.ver_custo ? d.itens.reduce((s, it) => s + (Number(it.valor_custo) || 0), 0) : 0;
    $("#resumo_itens").text(`· ${d.itens.length} ${d.itens.length === 1 ? "produto" : "produtos"}`);
    $("#itens_transf").html(d.itens.length ? `<div class="table-responsive"><table class="table table-sm mb-2"><thead><tr><th>Item</th><th>Produto</th><th class="text-right">Quantidade</th><th>Lotes/séries</th>${d.posicao ? '<th class="text-right">Estoque real na origem</th>' : ""}${d.ver_custo ? '<th class="text-right">Valor pelo custo</th>' : ""}</tr></thead><tbody>
        ${d.itens.map((it) => {
            const pos = d.posicao && d.posicao[it.produto];
            const falta = pos && it.quantidade_base > pos.real + 1e-7;
            return `<tr><td class="grid-numero">${escapar(it.item)}</td>
                <td><a ${linkPermitido(`${base()}/general/products/view/${it.produto}`, "produto")}>${escapar(it.produto)} - ${escapar(it.descricao)}</a>${it.ativo === "N" ? ' <span class="badge badge-light border">inativo</span>' : ""}${it.ordem_producao ? `<div class="grid-subtitulo">OP ${escapar(it.ordem_producao)}</div>` : ""}</td>
                <td class="text-right text-nowrap">${qtd(it.quantidade)} ${escapar(it.unidade)}${it.fator !== 1 ? `<div class="grid-subtitulo">= ${qtd(it.quantidade_base)} ${escapar(it.unidade_base)}</div>` : ""}</td>
                <td>${(it.lotes || []).map((l) => `${escapar([l.lote, l.serie].filter(Boolean).join(" / "))} (${qtd(l.quantidade)})${l.validade ? ` <small class="text-muted">val. ${dataBr(l.validade)}</small>` : ""}`).join("<br>") || (it.controla_lote === "S" ? '<span class="text-warning">Sem lotes escolhidos</span>' : '<span class="text-muted">—</span>')}</td>
                ${d.posicao ? `<td class="text-right ${falta ? "text-danger" : ""}">${pos ? `${qtd(pos.real)} ${escapar(it.unidade_base)}${falta ? " (insuficiente)" : ""}` : "—"}</td>` : ""}
                ${d.ver_custo ? `<td class="text-right">${moeda(it.valor_custo)}</td>` : ""}</tr>`;
        }).join("")}
        ${d.ver_custo ? `<tr class="font-weight-bold"><td colspan="${d.posicao ? 5 : 4}" class="text-right">Total</td><td class="text-right">${moeda(total)}</td></tr>` : ""}
        </tbody></table></div>` : '<p class="text-muted">A transferência não tem produtos.</p>');
    $("#menu_mais_acoes").html(menuAcoes(d));
    const recarregar = () => { location.reload(); };
    ligarAcoes({ registro: () => d, aoMudar: recarregar });
    if (d.situacao === "A") $("#btn_editar, #btn_efetuar").removeClass("d-none");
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
