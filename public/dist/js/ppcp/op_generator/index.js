import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { irParaEtapa, escapar, numero, plural } from "../utils/etapas.js";
import { criarEscolhaPedido, andamentoOrdens, rotuloPedido } from "../utils/escolha_pedido.js";
import * as calculo from "./calculo.js";
import { desenharArvore, atualizarValores, textoRoteiro } from "./arvore.js";

/*
 * PPCP > Gerador de OPs (424.02): 1. escolher o pedido de venda, 2. conferir a árvore da estrutura (o que gerar,
 * quantidades, roteiro, tempos e datas) e 3. ver as ordens geradas. A gravação é POST /prod_engenharia/gerar_op, tudo
 * ou nada. As contas ficam em calculo.js e o desenho da árvore em arvore.js.
 */
const AZUL = "#1e1d3f";
const area = $("#arvore_ordens");
const cadastros = { celulas: [], maquinas: [], recursos: [] };
let pedido = null;
let raizes = [];
let alterado = false;

const base = () => window.base_url || "";
const desenhar = () => { calculo.calcularDatas(raizes); desenharArvore(area, raizes, cadastros); atualizarResumo(); };
const recalcular = () => { calculo.calcularDatas(raizes); atualizarValores(area, raizes, cadastros); };
const noDe = (el) => calculo.acharNo(raizes, $(el).closest("[data-no]").attr("data-no"));
const opDe = (no, el) => no.operations[Number($(el).closest("[data-op]").attr("data-op"))];

function atualizarResumo() {
    const total = calculo.produtosParaGerar(raizes).length;
    let componentes = 0;
    calculo.percorrer(raizes, (no) => { if (no.level > 0) componentes += 1; });
    $("#resumo_arvore").text(`${plural(raizes.length, "produto no pedido", "produtos no pedido")} · ${plural(componentes, "componente", "componentes")} na estrutura`);
    $("#btnGerar").prop("disabled", !total).html(`<i class="fas fa-industry mr-1"></i> ${total ? `Gerar ${plural(total, "ordem", "ordens")}` : "Gerar ordens"}`);
    $("#btnAbrirTudo").text(raizes.some((no) => no.expanded) ? "Recolher estrutura" : "Abrir estrutura");
}

async function carregarEstrutura(no) {
    const r = await api_requisicao("GET", `/prod_engenharia/arvore/${encodeURIComponent(no.prodId)}`, null, { silencioso: true });
    no.erro = !r.ok || !r.dados || r.dados.success === false;
    if (no.erro) { no.checked = false; return; }
    Object.assign(no, { children: r.dados.data || [], operations: r.dados.operations || [], roteiro: r.dados.roteiro || null, roteiros: r.dados.roteiros || [], checked: !no.temOp });
    calculo.prepararFilhos(no, calculo.paraCampo(new Date()));
}

async function abrirPedido(escolhido) {
    if (andamentoOrdens(escolhido).completo) {
        const r = await Swal.fire({
            icon: "question", title: "Pedido com todas as ordens geradas", text: "Todos os produtos deste pedido já têm ordem de produção. Deseja gerar de novo?",
            showCancelButton: true, confirmButtonColor: AZUL, confirmButtonText: "Continuar", cancelButtonText: "Cancelar",
        });
        if (!r.isConfirmed) return;
    }
    Swal.fire({ title: "Carregando o pedido", text: "Buscando a estrutura e o roteiro de cada produto.", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const [r] = await Promise.all([api_requisicao("GET", `/pedido/${encodeURIComponent(escolhido.codigo)}?tela=ppcp`, null, { silencioso: true }), carregarCadastros()]);
    if (!r.ok) { avisarErroApi(r, "Não foi possível abrir o pedido"); return; }
    if (!r.dados || !r.dados.codigo) { Swal.fire({ icon: "warning", title: "Pedido não encontrado", text: "O pedido foi excluído ou é de outro vendedor. Atualize a lista e escolha de novo.", confirmButtonColor: AZUL }); return; }
    const itens = (r.dados && r.dados.produtos) || [];
    if (!itens.length) { Swal.fire({ icon: "warning", title: "Pedido sem produtos", text: "Este pedido não tem produtos para gerar ordem de produção.", confirmButtonColor: AZUL }); return; }
    pedido = escolhido;
    alterado = false;
    raizes = itens.map((item, i) => {
        const p = item.produto || {};
        const codigo = p.codigo ?? item.produto_id;
        return {
            code: String(i + 1), level: 0, prodId: codigo, codigo_sax: codigo, itemId: item.codigo, sequencia: item.sequencia, name: p.descricao || "Item sem descrição",
            marca_nome: p.marca_nome || "", num_original: p.num_original || "", unit: item.unidade || "UN", qty: Number(item.quantidade) || 1, qty_unitaria: 1,
            children: [], operations: [], temOp: !!item.tem_op, checked: !item.tem_op, expanded: false, opsExpanded: false,
        };
    });
    await Promise.all(raizes.map(carregarEstrutura));
    Swal.close();
    $("#pedido_escolhido").html(rotuloPedido(pedido));
    desenhar();
    irParaEtapa(2);
}

let cadastrosCarregados = null;
function carregarCadastros() {
    cadastrosCarregados = cadastrosCarregados || Promise.all(Object.keys(cadastros).map(async (nome) => {
        const r = await api_requisicao("GET", `/prod_engenharia/${nome}`, null, { silencioso: true });
        if (r.ok) cadastros[nome] = r.dados.data || []; else cadastrosCarregados = null; // falhou: tenta de novo no próximo pedido
    }));
    return cadastrosCarregados;
}

async function voltarAosPedidos() {
    if (alterado) {
        const r = await Swal.fire({
            icon: "question", title: "Trocar de pedido?", text: "As quantidades, os tempos e as datas alterados aqui serão perdidos.",
            showCancelButton: true, confirmButtonColor: AZUL, confirmButtonText: "Trocar de pedido", cancelButtonText: "Continuar aqui",
        });
        if (!r.isConfirmed) return;
    }
    pedido = null; raizes = []; alterado = false;
    area.empty();
    irParaEtapa(1);
}

async function trocarRoteiro(no) {
    const atual = no.roteiro ? String(no.roteiro.codigo) : "";
    const cartoes = no.roteiros.map((r) => `
        <label class="tn-opcao"><input type="radio" name="roteiro_escolhido" value="${escapar(r.codigo)}"${String(r.codigo) === atual ? " checked" : ""}>
            <span><strong>${escapar(textoRoteiro(r))}</strong>${r.padrao ? " (padrão)" : ""}<br><small>${plural(r.etapas, "etapa", "etapas")} · ${escapar(r.tempo_total)}${r.setor ? ` · setor ${escapar(r.setor)}` : ""}</small></span></label>`).join("");
    const escolha = await Swal.fire({
        title: "Trocar roteiro", html: `<p class="small text-left">Vale só para esta ordem de ${escapar(no.name)}. O que foi alterado nas operações dela será descartado.</p>${cartoes}`,
        showCancelButton: true, confirmButtonColor: AZUL, confirmButtonText: "Usar este roteiro", cancelButtonText: "Cancelar",
        preConfirm: () => $('input[name="roteiro_escolhido"]:checked').val() || Swal.showValidationMessage("Escolha um roteiro."),
    });
    if (!escolha.isConfirmed || String(escolha.value) === atual) return;
    const r = await api_requisicao("GET", `/prod_engenharia/roteiro/${encodeURIComponent(escolha.value)}/etapas?produto=${encodeURIComponent(no.prodId)}`);
    if (!r.ok) { avisarErroApi(r, "Não foi possível trocar o roteiro"); return; }
    Object.assign(no, { operations: r.dados.operations || [], roteiro: r.dados.roteiro || null, roteiros: r.dados.roteiros || no.roteiros, opsExpanded: true });
    alterado = true;
    desenhar();
}

/** Célula → máquina → recurso: ao trocar um, o seguinte assume o primeiro vinculado ativo. */
function mudarVinculo(op, campo, valor) {
    op[campo] = parseInt(valor, 10) || null;
    const primeiro = (lista, chave, codigo) => { const x = codigo ? lista.find((i) => String(i[chave]) === String(codigo) && i.ATIVO !== "N") : null; return x ? x.CODIGO : null; };
    if (campo === "cod_celula_ter") op.cod_maquina = primeiro(cadastros.maquinas, "CELULA_TRAB", op.cod_celula_ter);
    if (campo !== "resource") op.resource = primeiro(cadastros.recursos.filter((r) => r.TIPO !== "O"), "COD_TIPO", op.cod_maquina); // no tipo operador (O), COD_TIPO é o código do operador
}

function conferir(produtos) {
    const problemas = [];
    calculo.percorrer(raizes, (no) => {
        if (!no.checked || !calculo.temFilhos(no)) return;
        if (!(no.qty > 0)) problemas.push({ no, texto: `${no.code} ${no.name}: informe a quantidade` });
        const zerado = no.children.find((f) => !(f.qty > 0));
        if (zerado && no.qty > 0) problemas.push({ no: zerado, texto: `${zerado.code} ${zerado.name}: informe a quantidade` });
    });
    if (!produtos.length || !problemas.length) return true;
    const { no } = problemas[0];
    Swal.fire({ icon: "warning", title: "Confira as quantidades", html: `<ul class="text-left mb-0">${problemas.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`, confirmButtonColor: AZUL })
        .then(() => {
            calculo.percorrer(raizes, (n) => { if (no.code.startsWith(`${n.code}.`)) n.expanded = true; });
            desenhar();
            area.find(`[data-no="${no.code}"] [data-campo="qty"]`).trigger("focus");
        });
    return false;
}

async function gerar() {
    calculo.calcularDatas(raizes);
    const produtos = calculo.produtosParaGerar(raizes);
    if (!produtos.length || !conferir(produtos)) return;
    const quantas = plural(produtos.length, "ordem de produção", "ordens de produção");
    const ok = await Swal.fire({
        icon: "question", title: `Gerar ${quantas}?`, text: "Se alguma for recusada, nenhuma é gerada.",
        showCancelButton: true, confirmButtonColor: AZUL, confirmButtonText: "Gerar", cancelButtonText: "Cancelar",
    });
    if (!ok.isConfirmed) return;
    const r = await api_requisicao("POST", "/prod_engenharia/gerar_op", { pedidoId: pedido.codigo, produtos });
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    if (!r.ok && [409, 422].includes(r.status) && erros.length) {
        Swal.fire({ icon: "warning", title: "Nenhuma ordem foi gerada", html: `<ul class="text-left mb-0">${erros.map((t) => `<li>${escapar(t)}</li>`).join("")}</ul>`, confirmButtonColor: AZUL });
        return;
    }
    if (!r.ok || !r.dados.success) { avisarErroApi(r, "Nenhuma ordem foi gerada"); return; }
    mostrarResultado(r.dados.data || []);
}

function mostrarResultado(ordens) {
    $("#titulo_resultado").text(`${plural(ordens.length, "ordem de produção gerada", "ordens de produção geradas")}`);
    $("#pedido_resultado").html(rotuloPedido(pedido));
    $("#ordens_geradas").html(ordens.map((o) => `
        <li class="tn-resultado">
            <div><div class="grid-titulo">Ordem ${escapar(o.codProducao)} · ${escapar(o.descricao)}</div>
                <div class="grid-subtitulo">Quantidade ${numero(o.quantidade)} · ${o.roteiro ? escapar(textoRoteiro(o.roteiro)) : "sem roteiro"}</div></div>
            <a class="btn btn-sm btn-light border" href="${base()}/ppcp/production_orders/view/${encodeURIComponent(o.producaoId)}">Abrir ordem</a>
        </li>`).join(""));
    alterado = false;
    irParaEtapa(3);
    $("#titulo_resultado").trigger("focus");
}

const escolha = criarEscolhaPedido({ chave: "gerador_ops", aoEscolher: abrirPedido });
$("#btnTrocarPedido, #btnVoltar").on("click", voltarAosPedidos);
$("#btnGerar").on("click", gerar);
$("#btnNovoPedido").on("click", () => { voltarAosPedidos(); escolha.atualizar(); });
$("#btnAbrirTudo").on("click", () => {
    const abrir = !raizes.some((no) => no.expanded);
    calculo.percorrer(raizes, (no) => { no.expanded = abrir; });
    desenhar();
});

area
    .on("click", ".tn-no-abrir", function () { const no = noDe(this); no.expanded = !no.expanded; desenhar(); area.find(`[data-no="${no.code}"] .tn-no-abrir`).trigger("focus"); })
    .on("click", ".btn-ops", function () { const no = noDe(this); no.opsExpanded = !no.opsExpanded; desenhar(); area.find(`[data-no="${no.code}"] .btn-ops`).trigger("focus"); })
    .on("click", ".btn-editar-op", function () {
        const no = noDe(this); const op = opDe(no, this); const i = no.operations.indexOf(op);
        op.editando = !op.editando;
        desenhar();
        area.find(`[data-no="${no.code}"] [data-op="${i}"]`).find(op.editando ? ".campo-op" : ".btn-editar-op").first().trigger("focus");
    })
    .on("click", ".btn-trocar-roteiro", function () { trocarRoteiro(noDe(this)); })
    .on("click", ".btn-repetir", async function () { const no = noDe(this); $(this).prop("disabled", true).text("Carregando"); await carregarEstrutura(no); desenhar(); })
    .on("change", ".chk-no", function () { const no = noDe(this); calculo.marcar(no, this.checked); alterado = true; desenhar(); area.find(`[data-no="${no.code}"] .chk-no`).trigger("focus"); })
    .on("input", '.campo-no[data-campo="qty"]', function () { calculo.mudarQuantidade(noDe(this), Number(this.value) || 0); alterado = true; recalcular(); })
    .on("change", '.campo-no[type="datetime-local"]', function () {
        calculo[this.dataset.campo === "startDate" ? "mudarInicio" : "mudarFim"](noDe(this), this.value);
        alterado = true; recalcular();
    })
    .on("input", '.campo-op[data-campo="time"]', function () {
        this.value = calculo.mascaraTempo(this.value);
        opDe(noDe(this), this).time = calculo.mascaraTempo(this.value, true);
        alterado = true; recalcular();
    })
    .on("change", '.campo-op[data-campo="time"]', function () { this.value = calculo.mascaraTempo(this.value, true); })
    .on("change", '.campo-op[type="datetime-local"]', function () { const no = noDe(this); calculo.mudarDataOperacao(no, opDe(no, this), this.dataset.campo, this.value); alterado = true; recalcular(); })
    .on("change", "select.campo-op", function () {
        const no = noDe(this); const op = opDe(no, this); const { campo } = this.dataset;
        mudarVinculo(op, campo, this.value);
        alterado = true;
        const i = no.operations.indexOf(op);
        desenhar();
        area.find(`[data-no="${no.code}"] [data-op="${i}"] [data-campo="${campo}"]`).trigger("focus");
    });

window.addEventListener("beforeunload", (e) => { if (alterado) e.preventDefault(); });
