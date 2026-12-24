import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda, janela, tabela } from "../../helpers/acoes_registro.js";
import { abrirIbsCbs, linhaIbsCbs } from "./utils/ibscbs_nota.js";
import { comConfirmacaoSped } from "../../accounting/tax_mirror/utils/acoes.js";

/*
 * Gerenciador de faturamentos > Mais ações > Alterar tributos (033.19; api/docs/faturamento_saida/04_alterar_tributos.md).
 * Os campos vêm do catálogo da API, só os que a situação da nota permite mudar. Um produto aberto por vez:
 *   Calcular      a API devolve as bases e os valores com o que foi digitado (só dos impostos que dependem da mudança)
 *   Salvar        a API simula a gravação, a tela mostra o antes e depois (totais, produtos, parcelas) e só então grava
 *   Recalcular    a nota inteira pelas regras fiscais, com a mesma comparação
 * A mesma tela altera a cópia da nota no espelho fiscal (033.35), sem parcelas nem IBS/CBS; com o SPED Fiscal do mês já
 * gerado, a API pede confirmação antes de gravar.
 */

const id = $("#id").val();
const espelho = $("#espelho").val() === "S";
const rota = (fim = "") => `/faturamentos/${encodeURIComponent(id)}${espelho ? "/espelho" : ""}/tributos${fim}`;
const NUMEROS = ["percentual", "valor", "numero"];
// Impostos que abrem fechados quando o produto não tem valor neles
const RECOLHIDOS = ["st", "subtr", "fcp", "fcpst", "difal", "mono", "creditos"];

let nota = null;
let mudancas = new Map(); // item → { campo: valor } (e ibscbs)
let totais = {}; // nota de complemento
let calcular = new Set(); // itens com CST ou alíquota mudados depois do último cálculo
let aberto = null;
let ocupado = false;

const num = (v) => Number(v) || 0;
const lerNum = (v) => { const t = String(v ?? "").trim(); return t === "" ? 0 : Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t); };
const fmt = (v, tipo) => num(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: tipo === "valor" ? 2 : 7 });
const itemDe = (n) => nota.itens.find((i) => i.item === Number(n));
const campoDe = (chave) => nota.catalogo.flatMap((g) => g.campos).find((c) => c.chave === chave);
const valorAtual = (i, chave) => { const m = mudancas.get(i.item) || {}; return m[chave] !== undefined ? m[chave] : i.valores[chave]; };
const igual = (campo, a, b) => (NUMEROS.includes(campo.tipo) ? Math.abs(num(a) - num(b)) < 0.0000001 : String(a ?? "") === String(b ?? ""));
const alterou = () => mudancas.size > 0 || Object.keys(totais).length > 0;

/* ------------------------------------------------------------------ desenho */

const caixa = (rotulo, valor) => `<div class="col-6 col-md-3 col-lg-2 mb-2"><div class="small text-muted">${escapar(rotulo)}</div><div class="grid-numero font-weight-bold">${valor}</div></div>`;

function desenharTotais() {
    if (nota.totais_complemento.length) {
        const digitaveis = nota.totais_complemento.map((t) => `<div class="col-6 col-md-4 col-lg-3"><div class="form-group"><label for="total_${t.chave}">${escapar(t.rotulo)}</label>
            <input type="text" inputmode="decimal" autocomplete="off" class="form-control text-right" id="total_${t.chave}" data-total="${t.chave}" value="${fmt(totais[t.chave] ?? t.valor, "valor")}"></div></div>`).join("");
        $("#totais_nota").html(digitaveis + caixa("Total da nota", moeda(nota.totais.find((t) => t.campo === "total_nf").valor)));
        return;
    }
    const lista = nota.totais.filter((t) => num(t.valor) || t.campo === "total_nf");
    $("#totais_nota").html(lista.map((t) => caixa(t.rotulo, moeda(t.valor))).join(""));
}

function resumoDoItem(i) {
    const v = (k) => valorAtual(i, k);
    const partes = [
        v("cst") ? `CST ${escapar(v("cst"))}` : "sem CST", `ICMS ${moeda(v("valor_icms"))}`, num(v("valor_st")) ? `ST ${moeda(v("valor_st"))}` : "",
        num(v("valor_ipi")) ? `IPI ${moeda(v("valor_ipi"))}` : "", `PIS ${moeda(v("valor_pis"))}`, `COFINS ${moeda(v("valor_cofins"))}`,
    ];
    return partes.filter(Boolean).join(" · ");
}

const selosDoItem = (i) => `${mudancas.has(i.item) ? '<span class="badge badge-warning">Alterado</span> ' : ""}${calcular.has(i.item) ? '<span class="badge badge-info">Falta calcular</span> ' : ""}${i.digitado ? '<span class="badge badge-light border" title="Item sem regra fiscal: os impostos foram digitados ou vieram do documento">Digitado</span>' : ""}`;

function controle(i, c) {
    const liberado = nota.editavel.pode && nota.editavel.campos.includes(c.chave);
    const valor = valorAtual(i, c.chave);
    const atributos = `id="c_${i.item}_${c.chave}" data-campo="${c.chave}"${liberado ? "" : " disabled"}`;
    const mudou = !igual(c, valor, i.valores[c.chave]) ? " border-warning" : "";
    if (c.tipo === "sn" || c.tipo === "opcao") {
        const opcoes = c.tipo === "sn" ? [["S", "Sim"], ["N", "Não"]] : Object.entries(c.opcoes);
        const vazio = opcoes.some(([k]) => k === valor) ? "" : '<option value="" selected disabled>Escolha</option>';
        return `<select class="form-control${mudou}" ${atributos}>${vazio}${opcoes.map(([k, t]) => `<option value="${escapar(k)}"${k === valor ? " selected" : ""}>${escapar(t)}</option>`).join("")}</select>`;
    }
    if (c.largo) return `<textarea rows="2" maxlength="${c.maximo}" class="form-control${mudou}" ${atributos}>${escapar(valor)}</textarea>`;
    const numero = NUMEROS.includes(c.tipo);
    const maximo = c.tipo === "cst" ? 4 : c.tipo === "cst2" ? 2 : c.tipo === "texto" ? c.maximo : 0;
    return `<input type="text" autocomplete="off" inputmode="${numero ? "decimal" : c.tipo === "texto" ? "text" : "numeric"}"${maximo ? ` maxlength="${maximo}"` : ""} class="form-control${numero ? " text-right" : ""}${mudou}" ${atributos} value="${escapar(numero ? fmt(valor, c.tipo) : valor)}">`;
}

function blocoGrupo(i, g) {
    const temValor = g.campos.some((c) => NUMEROS.includes(c.tipo) && num(valorAtual(i, c.chave)));
    const fechado = nota.editavel.so_pis_cofins ? g.grupo !== "pis_cofins" : RECOLHIDOS.includes(g.grupo) && !temValor;
    return `<details class="border-top pt-2 mb-2"${fechado ? "" : " open"}><summary class="font-weight-bold mb-2">${escapar(g.rotulo)}</summary>
        <div class="form-row">${g.campos.map((c) => `<div class="form-group ${c.largo ? "col-12" : "col-6 col-md-3 col-lg-2"}"><label for="c_${i.item}_${c.chave}">${escapar(c.rotulo)}</label>${controle(i, c)}</div>`).join("")}</div></details>`;
}

function blocoIbsCbs(i) {
    const novo = (mudancas.get(i.item) || {}).ibscbs;
    const v = i.ibscbs_novo || i.ibscbs_valores;
    const valores = v ? `Base ${moeda(v.base)} · IBS estadual ${moeda(v.ibs_estadual)} · IBS municipal ${moeda(v.ibs_municipal)} · CBS ${moeda(v.cbs)}` : "Sem IBS/CBS neste produto.";
    const atual = i.ibscbs ? `CST ${escapar(i.ibscbs.cst)} · ${escapar(i.ibscbs.classificacao)}` : "";
    return `<div class="border-top pt-2 mb-2"><div class="font-weight-bold mb-1">IBS e CBS</div>
        <div class="d-flex justify-content-between align-items-center flex-wrap" style="gap:.5rem"><div><div>${novo ? linhaIbsCbs(novo) : atual}</div><div class="grid-subtitulo">${valores}</div></div>
        ${nota.editavel.ibscbs ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-ibscbs="${i.item}"><i class="fas fa-pen mr-1"></i>Alterar IBS/CBS</button>` : ""}</div></div>`;
}

function editorDoItem(i) {
    const podeCalcular = nota.editavel.pode;
    return `<div class="card-body pt-0">
        ${nota.catalogo.map((g) => blocoGrupo(i, g)).join("")}${espelho ? "" : blocoIbsCbs(i)}
        ${podeCalcular ? `<div class="d-flex flex-wrap justify-content-end" style="gap:.5rem">
            <button type="button" class="btn btn-outline-secondary" data-desfazer="${i.item}"${mudancas.has(i.item) ? "" : " disabled"}><i class="fas fa-undo mr-1"></i>Desfazer</button>
            <button type="button" class="btn btn-primary" data-calcular="${i.item}"><i class="fas fa-calculator mr-1"></i>Calcular</button></div>` : ""}</div>`;
}

const cartaoDoItem = (i) => `<div class="card mb-2 border" data-cartao="${i.item}">
    <button type="button" class="btn btn-link btn-block text-left text-reset p-3" data-abrir="${i.item}" aria-expanded="${aberto === i.item}">
        <span class="d-flex justify-content-between flex-wrap" style="gap:.25rem .75rem"><span class="grid-titulo">${i.item}. ${escapar(i.descricao)}</span><span data-selos>${selosDoItem(i)}</span></span>
        <span class="grid-subtitulo d-block">${i.cfop ? `CFOP ${escapar(i.cfop)} · ` : ""}${num(i.quantidade).toLocaleString("pt-BR")} un. · ${moeda(i.total - i.desconto)}</span>
        <span class="grid-subtitulo d-block" data-resumo>${resumoDoItem(i)}</span>
    </button>${aberto === i.item ? editorDoItem(i) : ""}</div>`;

const redesenhar = (n) => $(`[data-cartao="${n}"]`).replaceWith(cartaoDoItem(itemDe(n)));
function atualizarCabecalho(i) {
    const $c = $(`[data-cartao="${i.item}"]`);
    $c.find("[data-selos]").html(selosDoItem(i));
    $c.find("[data-resumo]").html(resumoDoItem(i));
    $c.find("[data-desfazer]").prop("disabled", !mudancas.has(i.item));
}

function desenhar() {
    const e = nota.editavel;
    $("#titulo_nota").text(`NF ${nota.numero}`);
    $("#subtitulo_nota").text(`Série ${nota.serie} · empresa ${nota.filial} · ${nota.entrada ? "entrada" : "saída"}`);
    const alerta = (cor, icone, texto) => `<div class="alert alert-${cor}"><i class="fas ${icone} mr-1"></i>${escapar(texto)}</div>`;
    $("#aviso_nota").html([
        e.motivo ? alerta(e.pode ? "info" : "warning", "fa-info-circle", e.motivo) : "",
        ...(e.pode ? nota.avisos || [] : []).map((a) => alerta("warning", "fa-exclamation-triangle", a)),
    ].join(""));
    desenharTotais();
    $("#card_itens").toggleClass("d-none", !nota.itens.length);
    $("#total_itens").text(`(${nota.itens.length})`);
    $("#ajuda_itens").toggleClass("d-none", !e.pode);
    $("#lista_itens").html(nota.itens.map(cartaoDoItem).join(""));
    $("#btnRecalcular").toggleClass("d-none", !nota.itens.length || !e.pode);
    $("#btnSalvar").toggleClass("d-none", !e.pode);
    $("#btnVoltar").text(e.pode ? "Cancelar" : "Voltar");
    $("#carregando").addClass("d-none");
    $("#conteudo").removeClass("d-none");
}

async function carregar() {
    const r = await api_requisicao("GET", rota("/edicao"));
    if (!r.ok) {
        $("#carregando").html('<p class="mb-0">Não foi possível abrir os tributos desta nota.</p>');
        avisarErroApi(r, "Não foi possível abrir os tributos da nota");
        return;
    }
    nota = r.dados;
    mudancas = new Map();
    totais = {};
    calcular = new Set();
    aberto = nota.itens.length === 1 ? nota.itens[0].item : null;
    desenhar();
}

/* ------------------------------------------------------------------ edição */

function guardar(i, chave, valor) {
    const m = { ...(mudancas.get(i.item) || {}) };
    if (igual(campoDe(chave), valor, i.valores[chave])) delete m[chave];
    else m[chave] = valor;
    if (Object.keys(m).length) mudancas.set(i.item, m);
    else mudancas.delete(i.item);
}

$("#lista_itens").on("click", "[data-abrir]", function () {
    const n = Number($(this).data("abrir"));
    const anterior = aberto;
    aberto = aberto === n ? null : n;
    if (anterior && anterior !== n) redesenhar(anterior);
    redesenhar(n);
    $(`[data-abrir="${n}"]`).trigger("focus");
    if (aberto) $(`[data-cartao="${n}"]`)[0].scrollIntoView({ block: "nearest" });
});

$("#lista_itens").on("change", "[data-campo]", function () {
    const i = itemDe($(this).closest("[data-cartao]").data("cartao"));
    const c = campoDe($(this).data("campo"));
    let valor = String($(this).val() ?? "").trim();
    if (NUMEROS.includes(c.tipo)) {
        valor = lerNum(valor);
        if (!Number.isFinite(valor) || valor < 0) {
            toastr.warning(`${c.rotulo}: informe um número maior ou igual a zero.`);
            $(this).val(fmt(valorAtual(i, c.chave), c.tipo));
            return;
        }
        $(this).val(fmt(valor, c.tipo));
    }
    guardar(i, c.chave, valor);
    $(this).toggleClass("border-warning", !igual(c, valor, i.valores[c.chave]));
    if (!mudancas.has(i.item)) calcular.delete(i.item);
    else if (!c.calculado && !c.largo && c.tipo !== "texto" && !c.chave.startsWith("creditar_")) calcular.add(i.item);
    atualizarCabecalho(i);
});

$("#lista_itens").on("click", "[data-desfazer]", function () {
    const i = itemDe($(this).data("desfazer"));
    mudancas.delete(i.item);
    calcular.delete(i.item);
    delete i.ibscbs_novo;
    redesenhar(i.item);
});

$("#lista_itens").on("click", "[data-ibscbs]", function () {
    const i = itemDe($(this).data("ibscbs"));
    abrirIbsCbs({
        titulo: `IBS/CBS do item ${i.item}`, descricao: i.descricao, valor: (mudancas.get(i.item) || {}).ibscbs || i.ibscbs,
        aoAplicar: async (valor) => {
            if (!valor) return;
            mudancas.set(i.item, { ...(mudancas.get(i.item) || {}), ibscbs: valor });
            calcular.add(i.item);
            await calcularItens([i.item]);
        },
    });
});

/** Manda à API o CST, as alíquotas e o IBS/CBS digitados e recebe as bases e os valores. Devolve false se não calculou. */
async function calcularItens(itens) {
    const envio = itens.map((n) => {
        const m = mudancas.get(n) || {};
        return { item: n, ...Object.fromEntries(Object.entries(m).filter(([k]) => k === "ibscbs" || !campoDe(k).calculado)) };
    }).filter((x) => Object.keys(x).length > 1);
    if (!envio.length) { toastr.info("Mude o CST ou uma alíquota do produto para calcular."); return false; }
    const r = await api_requisicao("POST", rota("/calcular"), { itens: envio });
    if (!r.ok) { avisarErroApi(r, "Não foi possível calcular os tributos"); return false; }
    r.dados.itens.forEach((x) => {
        const i = itemDe(x.item);
        Object.entries(x.valores).forEach(([k, v]) => guardar(i, k, v));
        if (x.ibscbs_valores) i.ibscbs_novo = x.ibscbs_valores;
    });
    itens.forEach((n) => { calcular.delete(n); redesenhar(n); });
    (r.dados.avisos || []).forEach((a) => toastr.warning(escapar(a)));
    return true;
}

$("#lista_itens").on("click", "[data-calcular]", async function () {
    if (ocupado) return;
    ocupado = true;
    const $b = $(this).prop("disabled", true);
    if (await calcularItens([Number($b.data("calcular"))])) toastr.success("Bases e valores calculados. Confira antes de salvar.");
    $b.prop("disabled", false);
    ocupado = false;
});

$("#totais_nota").on("change", "[data-total]", function () {
    const chave = $(this).data("total");
    const original = nota.totais_complemento.find((t) => t.chave === chave).valor;
    const valor = lerNum($(this).val());
    if (!Number.isFinite(valor) || valor < 0) {
        toastr.warning("Informe um número maior ou igual a zero.");
        $(this).val(fmt(totais[chave] ?? original, "valor"));
        return;
    }
    $(this).val(fmt(valor, "valor"));
    if (Math.abs(valor - original) < 0.005) delete totais[chave];
    else totais[chave] = valor;
});

/* ------------------------------------------------------------------ comparação e gravação */

const linhas = (lista) => lista.map((m) => `<tr><td>${escapar(m.rotulo)}</td><td class="text-right grid-numero">${escapar(m.antes) || "—"}</td><td class="text-right grid-numero font-weight-bold">${escapar(m.depois) || "—"}</td></tr>`);
const comparar = (lista) => tabela([["Campo"], ["Antes", 1], ["Depois", 1]], linhas(lista), "");

/** Antes e depois da API; aoGravar() devolve true quando gravou. */
function mostrarComparacao({ titulo, descricao, dados, aoGravar }) {
    const { diferencas: d, parcelas, avisos, impedimento } = dados;
    const $m = janela(titulo, descricao, "modal-lg");
    const alerta = (cor, icone, texto) => `<div class="alert alert-${cor} py-2"><i class="fas ${icone} mr-1"></i>${escapar(texto)}</div>`;
    $m.find(".modal-body").html(`
        ${impedimento ? alerta("danger", "fa-ban", impedimento) : ""}${avisos.map((a) => alerta("warning", "fa-exclamation-triangle", a)).join("")}
        ${d.totais.length ? `<h6>Totais da nota</h6>${comparar(d.totais)}` : '<p class="text-muted">Os totais da nota não mudam.</p>'}
        ${parcelas.length ? `<h6 class="mt-3">Parcelas a receber</h6>${tabela([["Parcela"], ["Antes", 1], ["Depois", 1]], parcelas.map((p) => `<tr><td>${escapar(p.documento || p.parcela)}</td><td class="text-right grid-numero">${moeda(p.antes)}</td><td class="text-right grid-numero font-weight-bold">${moeda(p.depois)}</td></tr>`), "")}` : ""}
        ${d.itens.map((i) => `<h6 class="mt-3">${i.item}. ${escapar(i.descricao)}</h6>${comparar(i.mudancas)}`).join("")}`);
    $m.find("[data-dismiss=modal].btn").text("Voltar");
    if (impedimento) return;
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary" id="btnGravar"><i class="fas fa-save mr-1"></i>Gravar</button>');
    $m.find("#btnGravar").on("click", async function () {
        const $b = $(this).prop("disabled", true);
        if (await aoGravar()) $m.modal("hide");
        else $b.prop("disabled", false);
    });
}

/** Grava e recarrega a nota; devolve false se a API recusou ou se o usuário não confirmou o SPED já gerado. */
async function gravar(metodo, url, corpo, erro) {
    const dados = await comConfirmacaoSped(metodo, url, corpo, erro);
    if (!dados) return false;
    toastr.success(escapar(dados.message));
    await carregar();
    return true;
}

$("#btnSalvar").on("click", async function () {
    if (ocupado) return;
    if (!alterou()) { toastr.info("Nada foi alterado."); return; }
    ocupado = true;
    const $b = $(this).prop("disabled", true);
    try {
        if (calcular.size) {
            const pendentes = [...calcular];
            const { isConfirmed, isDenied } = await Swal.fire({
                icon: "question", title: "Calcular antes de salvar?", showDenyButton: true, showCancelButton: true,
                text: `O CST ou as alíquotas ${pendentes.length === 1 ? `do item ${pendentes[0]}` : `dos itens ${pendentes.join(", ")}`} mudaram depois do último cálculo.`,
                confirmButtonText: "Calcular", denyButtonText: "Usar os valores digitados", cancelButtonText: "Cancelar", confirmButtonColor: "#375265", denyButtonColor: "#6c757d",
            });
            if (!isConfirmed && !isDenied) return;
            if (isConfirmed && !(await calcularItens(pendentes))) return;
        }
        const corpo = { versao: nota.versao, itens: [...mudancas].map(([item, m]) => ({ item, ...m })), ...(Object.keys(totais).length ? { totais } : {}) };
        const r = await api_requisicao("PUT", rota(), { ...corpo, simular: true });
        if (!r.ok) { avisarErroApi(r, "Não foi possível conferir a alteração"); return; }
        if (!r.dados.diferencas.itens.length && !r.dados.diferencas.totais.length) { toastr.info("Nada foi alterado."); return; }
        mostrarComparacao({
            titulo: "Conferir a alteração", descricao: `NF ${escapar(nota.numero)} · nada foi gravado ainda`, dados: r.dados,
            aoGravar: () => gravar("PUT", rota(), corpo, "Não foi possível alterar os tributos"),
        });
    } finally {
        $b.prop("disabled", false);
        ocupado = false;
    }
});

$("#btnRecalcular").on("click", async function () {
    if (ocupado) return;
    if (!nota.editavel.recalcular) {
        Swal.fire({ icon: "info", title: "Recálculo indisponível", text: nota.editavel.motivo_recalcular, confirmButtonText: "Entendi" });
        return;
    }
    if (alterou()) {
        const { isConfirmed } = await Swal.fire({
            icon: "question", title: "Descartar o que foi digitado?", text: "O recálculo pelas regras vale para a nota inteira e não usa as alterações que ainda não foram salvas.",
            showCancelButton: true, confirmButtonText: "Recalcular", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
        });
        if (!isConfirmed) return;
    }
    ocupado = true;
    const $b = $(this).prop("disabled", true);
    const corpo = { versao: nota.versao };
    const r = await api_requisicao("POST", rota("/recalcular"), corpo);
    $b.prop("disabled", false);
    ocupado = false;
    if (!r.ok) { avisarErroApi(r, "Não foi possível recalcular os tributos"); return; }
    if (!r.dados.diferencas.itens.length && !r.dados.diferencas.totais.length) { toastr.info(escapar(r.dados.message)); return; }
    mostrarComparacao({
        titulo: "Recalcular pelas regras", descricao: `NF ${escapar(nota.numero)} · nada foi gravado ainda. Os impostos digitados são trocados pelos das regras fiscais.`, dados: r.dados,
        aoGravar: () => gravar("POST", rota("/recalcular"), { ...corpo, gravar: true }, "Não foi possível recalcular os tributos"),
    });
});

window.addEventListener("beforeunload", (e) => {
    if (nota && alterou()) { e.preventDefault(); e.returnValue = ""; }
});

carregar();
