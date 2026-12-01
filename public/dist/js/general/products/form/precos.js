import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar } from "../utils/listagem.js";
import { lerNumero, formatarNumero } from "./numeros.js";

/*
 * Bloco de preços do cadastro de produtos, como a aba "Definição de preços" do SAX desktop: uma tabela de preço por vez
 * (escolhida numa busca, porque há bases com mais de 50 tabelas), os custos no topo e o demonstrativo do cálculo até o
 * preço de venda, com LBV e LBC. Digitar o preço recalcula LBV e LBC; digitar LBV, LBC ou a margem adicional recalcula
 * o preço. Cada edição é simulada na API (POST /produto/:id/precos/:tabela/simular), pelo mesmo serviço que grava, e as
 * edições de cada tabela vão juntas com o produto ao salvar (precos_edicoes).
 * Produto novo (sem custo médio, como o desktop, não há cálculo pela margem): preço e promoção da tabela escolhida.
 * Sem a 009.17 nem a 009.22 o bloco fica só para consulta; sem a 009.11 custos, margens e LBV/LBC não aparecem.
 */

const POR_PAGINA = 8;
let cfg = { produto: "novo", modo: "create", leitura: false, bloqueado: false, verCustos: true, casas: 4, alterou: () => {}, url: "", nome: "produto", corpo: () => ({}) };
let atual = null;            // resposta da API da tabela escolhida
let tabelaAtual = null;      // { codigo, nome }
const edicoes = new Map();   // tabela -> [{ campo, valor, unidade }]
const novos = new Map();     // produto novo: tabela -> { preco, promocao, valid_prom, promocional, nome }
let pagina = { offset: 0, texto: "", total: 0 };
let requisicao = 0;
let temporizador = null;

const novo = () => cfg.modo === "create";
const podeEditar = () => !cfg.leitura && !cfg.bloqueado;
const dinheiro = (v) => (v === null || v === undefined ? "—" : formatarNumero(v, Math.max(2, cfg.casas), 2));
const percentual = (v) => (v === null || v === undefined ? "—" : formatarNumero(v, 4, 2));
const dataBr = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");
// O cadastro de grades usa o mesmo bloco com outra rota (url) e manda o custo médio digitado na simulação (corpo)
const urlProduto = () => cfg.url || `/produto/${encodeURIComponent(cfg.produto)}/precos`;
const deste = () => (cfg.nome === "grade" ? "desta grade" : "deste produto");

async function chamar(metodo, endpoint, corpo) {
    try {
        const r = await fetch(api_url + endpoint, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
        const dados = await r.json().catch(() => null);
        return { ok: r.ok, status: r.status, dados, mensagem: (dados && (dados.message || dados.erro)) || "" };
    } catch (e) {
        return { ok: false, status: 0, dados: null, mensagem: "" };
    }
}

// ---------- Estrutura do bloco ----------

function campo(id, valor, { tipo = "dinheiro", editavel = true, rotulo = "" } = {}) {
    const dis = podeEditar() && editavel ? "" : "disabled";
    return `<input type="text" inputmode="decimal" class="form-control form-control-sm text-right pr-campo" id="${id}" data-tipo="${tipo}"
        aria-label="${escapar(rotulo)}" value="${valor}" ${dis}>`;
}

function estrutura() {
    return `
        <div class="row align-items-end">
            <div class="col-12 col-md-7">
                <div class="form-group mb-2">
                    <label for="pr_tabela_texto">Tabela de preço</label>
                    <div class="input-group">
                        <input type="text" class="form-control campo-busca" id="pr_tabela_texto" readonly placeholder="Escolha a tabela de preço">
                        <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="pr_buscar_tabela" title="Buscar tabela de preço"><i class="fas fa-search"></i></button></div>
                    </div>
                    <div class="ajuda" id="pr_tabela_ajuda">As alterações valem só para a tabela escolhida; troque a tabela para ver ou alterar outra.</div>
                </div>
            </div>
            <div class="col-12 col-md-5" id="pr_custos"></div>
        </div>
        <div id="pr_avisos_tabela"></div>
        <div id="pr_corpo"></div>
        <div id="pr_outras" class="mt-3"></div>`;
}

function custosHtml(d) {
    if (novo()) return cfg.nome === "grade" ? '<div class="ajuda mb-2">Grade nova: informe o preço de venda; as margens (LBV e LBC) são calculadas depois de gravar o custo médio da grade.</div>' : '<div class="ajuda mb-2">Produto novo ainda não tem custo médio: as margens (LBV e LBC) passam a ser calculadas depois da primeira compra.</div>';
    if (cfg.verCustos === false || (d && d.custos_ocultos)) return '<div class="ajuda mb-2">Custos, margens, LBV e LBC só com a permissão "Visualizar custos" (009.11).</div>';
    return `<div class="pr-custos">
        <div><span class="pr-rotulo">Último custo</span><span class="grid-numero" id="pr_ult_custo">${dinheiro(d ? d.ult_custo : null)}</span></div>
        <div class="pr-destaque"><span class="pr-rotulo">Custo médio <i class="fas fa-info-circle text-muted" title="O preço de venda é calculado a partir do custo médio"></i></span><span class="grid-numero" id="pr_custo_medio">${dinheiro(d ? d.custo : null)}</span></div>
    </div>`;
}

/** Linha do demonstrativo: rótulo, valor em R$ e as colunas % sobre a venda e % sobre o custo. */
function linhaDemo(sinal, rotulo, valor, venda = "", custo = "", classe = "") {
    return `<div class="pr-linha ${classe}${venda === "" && custo === "" ? " pr-simples" : ""}">
        <div class="pr-nome"><span class="pr-sinal">${sinal}</span>${rotulo}</div>
        <div class="pr-valor">${valor}</div>
        <div class="pr-perc">${venda === "" ? "" : `<span class="pr-rotulo-col">% venda</span>${venda}`}</div>
        <div class="pr-perc">${custo === "" ? "" : `<span class="pr-rotulo-col">% custo</span>${custo}`}</div>
    </div>`;
}

function corpoEdicao(r) {
    const d = r.demonstrativo;
    const ocultos = !!r.custos_ocultos;
    const calcula = d.calcula && !ocultos;
    const base = d.unidades.find((u) => u.base) || { sigla: "", item: 0 };
    const mostrar = (v) => (ocultos ? "—" : dinheiro(v));
    const ajustes = Object.entries(r.ajustes_custo || {}).map(([k, t]) => `<option value="${k}" ${d.regra.produto === k ? "selected" : ""}>${escapar(t)}</option>`).join("");
    const regraTabela = r.tabela.ajuste_custo === "L" ? "mantém o preço e recalcula o lucro" : "mantém o lucro e recalcula o preço";
    const outrasUnidades = d.unidades.filter((u) => !u.base);
    const formula = d.modo === "CUSTO"
        ? "Preço = custo médio + margem adicional + lucro sobre (custo + margem adicional)"
        : "Preço = custo médio ÷ (1 − (LBV + margem adicional) ÷ 100)";
    return `
        <div class="pr-demo" role="group" aria-label="Cálculo do preço de venda">
            <div class="pr-linha pr-cabecalho"><div class="pr-nome">Cálculo do preço${base.sigla ? ` (${escapar(base.sigla)})` : ""}</div><div class="pr-valor">Valor (R$)</div><div class="pr-perc">% sobre a venda</div><div class="pr-perc">% sobre o custo</div></div>
            ${linhaDemo("", "Custo médio", mostrar(d.custo), "", "", "pr-base")}
            ${linhaDemo("+", `Margem adicional${d.margem_adicional.composicao ? ' <small class="text-muted">(margens ligadas)</small>' : ""}`, mostrar(d.margem_adicional.valor),
                ocultos ? "—" : campo("pr_margem_adicional", percentual(d.margem_adicional.venda), { tipo: "perc", editavel: calcula && !d.margem_adicional.composicao, rotulo: "Margem adicional sobre a venda" }),
                ocultos ? "—" : percentual(d.margem_adicional.custo))}
            ${linhaDemo("=", "Ponto de equilíbrio", mostrar(d.ponto_equilibrio), "", "", "pr-subtotal")}
            ${linhaDemo("+", 'Lucro bruto <small class="text-muted">(LBV · LBC)</small>', mostrar(d.lucro.valor),
                ocultos ? "—" : campo("pr_lbv", percentual(d.lucro.lbv), { tipo: "perc", editavel: calcula, rotulo: "LBV (lucro bruto sobre a venda)" }) + '<span class="pr-sigla">LBV</span>',
                ocultos ? "—" : campo("pr_lbc", percentual(d.lucro.lbc), { tipo: "perc", editavel: calcula, rotulo: "LBC (lucro bruto sobre o custo)" }) + '<span class="pr-sigla">LBC</span>')}
            ${linhaDemo("", "Margem total", mostrar(d.margem_total.valor), ocultos ? "—" : percentual(d.margem_total.venda), ocultos ? "—" : percentual(d.margem_total.custo), "pr-discreta")}
            ${linhaDemo("=", '<b>Preço de venda</b>', campo("pr_preco", dinheiro(d.preco), { rotulo: "Preço de venda" }), "", "", "pr-total")}
            ${linhaDemo("−", "Desconto máximo", campo("pr_desc_valor", dinheiro(d.desconto.valor), { rotulo: "Desconto máximo em reais" }),
                campo("pr_desc_perc", percentual(d.desconto.perc), { tipo: "perc", rotulo: "Desconto máximo em %" }), "")}
            ${linhaDemo("=", "Preço mínimo", dinheiro(d.preco_minimo), "", "", "pr-subtotal")}
        </div>
        <div class="campo-alerta${d.abaixo_equilibrio ? "" : " d-none"}" id="pr_alerta_pe">O preço de venda está abaixo do ponto de equilíbrio (${mostrar(d.ponto_equilibrio)}).</div>
        <div class="ajuda" id="pr_formula">${calcula ? escapar(formula) + (d.modo === "CUSTO" ? " (parâmetro do sistema \"Cálculo do preço de venda pelas margens\")" : "") : (ocultos ? "" : "Sem custo médio o preço não é calculado pela margem: informe o preço de venda.")}</div>
        <div id="pr_avisos" class="text-warning small"></div>

        <div class="row mt-2">
            <div class="col-12 col-md-6">
                <div class="form-group mb-2">
                    <label for="pr_ajuste_custo">Quando o custo médio mudar</label>
                    <select class="form-control form-control-sm" id="pr_ajuste_custo" ${podeEditar() ? "" : "disabled"}>${ajustes}</select>
                    <div class="ajuda">"Conforme a tabela": a tabela ${escapar(r.tabela.nome)} ${regraTabela}.</div>
                </div>
            </div>
        </div>

        ${promocaoHtml(d, ocultos)}
        ${outrasUnidades.length ? unidadesHtml(d, outrasUnidades) : ""}`;
}

function promocaoHtml(d, ocultos) {
    const p = d.promocao;
    const dis = podeEditar() ? "" : "disabled";
    return `<div class="pr-promocao mt-2">
        <div class="custom-control custom-switch mb-2">
            <input type="checkbox" class="custom-control-input" id="pr_promocional" ${p.ativa ? "checked" : ""} ${dis}>
            <label class="custom-control-label" for="pr_promocional">Preço promocional ativo nesta tabela</label>
        </div>
        <div class="row ${p.ativa ? "" : "pr-apagado"}" id="pr_promocao_campos">
            <div class="col-6 col-md-3"><div class="form-group mb-2"><label for="pr_promocao">Preço promocional</label>${campo("pr_promocao", p.valor ? dinheiro(p.valor) : "", { rotulo: "Preço promocional" })}</div></div>
            <div class="col-6 col-md-3"><div class="form-group mb-2"><label for="pr_validade">Válido até</label>
                <input type="date" class="form-control form-control-sm" id="pr_validade" value="${p.validade || ""}" ${dis}></div></div>
            <div class="col-12 col-md-6"><div class="ajuda mt-md-4" id="pr_promocao_info">${promocaoInfo(p, ocultos)}</div></div>
        </div>
        <div class="campo-alerta${p.abaixo_equilibrio ? "" : " d-none"}" id="pr_alerta_pe_promo">O preço promocional está abaixo do ponto de equilíbrio.</div>
    </div>`;
}

function promocaoInfo(p, ocultos) {
    const partes = [];
    if (p.valor > 0 && !ocultos) partes.push(`LBV ${percentual(p.lbv)}% · LBC ${percentual(p.lbc)}%`);
    if (p.indeterminada) partes.push("sem validade: vale por tempo indeterminado");
    if (!p.ativa && p.valor > 0) partes.push("desligada: as vendas não usam este preço");
    return partes.join(" · ");
}

function unidadesHtml(d, outras) {
    return `<div class="mt-2">
        <label class="d-block mb-1">Preço e desconto máximo das outras unidades</label>
        <div class="pr-unidades">${outras.map((u) => `
            <div class="pr-unidade" data-unidade="${u.item}">
                <div class="pr-nome"><b>${escapar(u.sigla)}</b> <small class="text-muted">fator de valor ${formatarNumero(u.fator, 6, 0)}</small></div>
                <div><span class="pr-rotulo-col">Preço</span><span class="grid-numero" data-un="preco">${dinheiro(u.preco)}</span></div>
                <div><span class="pr-rotulo-col">Desc. máx. %</span>${campo(`pr_un_perc_${u.item}`, percentual(u.desconto_perc), { tipo: "perc", rotulo: `Desconto máximo em % da unidade ${u.sigla}` })}</div>
                <div><span class="pr-rotulo-col">Desc. máx. R$</span>${campo(`pr_un_valor_${u.item}`, dinheiro(u.desconto_valor), { rotulo: `Desconto máximo em reais da unidade ${u.sigla}` })}</div>
                <div><span class="pr-rotulo-col">Preço mínimo</span><span class="grid-numero" data-un="minimo">${dinheiro(u.preco_minimo)}</span></div>
            </div>`).join("")}
        </div>
        <div class="ajuda">O preço de cada unidade é o preço de venda × o fator de valor (card Unidades de medida).</div>
    </div>`;
}

function corpoNovo(t) {
    const v = novos.get(t.codigo) || { preco: "", promocao: "", valid_prom: "", promocional: false };
    const dis = podeEditar() ? "" : "disabled";
    return `<div class="row">
            <div class="col-6 col-md-3"><div class="form-group mb-2"><label for="pr_preco">Preço de venda</label>${campo("pr_preco", v.preco)}</div></div>
        </div>
        <div class="custom-control custom-switch mb-2">
            <input type="checkbox" class="custom-control-input" id="pr_promocional" ${v.promocional ? "checked" : ""} ${dis}>
            <label class="custom-control-label" for="pr_promocional">Preço promocional ativo nesta tabela</label>
        </div>
        <div class="row ${v.promocional ? "" : "pr-apagado"}" id="pr_promocao_campos">
            <div class="col-6 col-md-3"><div class="form-group mb-2"><label for="pr_promocao">Preço promocional</label>${campo("pr_promocao", v.promocao)}</div></div>
            <div class="col-6 col-md-3"><div class="form-group mb-2"><label for="pr_validade">Válido até</label><input type="date" class="form-control form-control-sm" id="pr_validade" value="${v.valid_prom || ""}" ${dis}></div></div>
            <div class="col-12 col-md-6"><div class="ajuda mt-md-4">Sem validade, a promoção vale por tempo indeterminado.</div></div>
        </div>`;
}

// ---------- Atualização dos valores (sem redesenhar o campo em que o usuário está digitando) ----------

function definir(id, texto) {
    const el = document.getElementById(id);
    if (!el || el === document.activeElement) return;
    el.value = texto;
}

function atualizarValores(r) {
    const d = r.demonstrativo;
    const ocultos = !!r.custos_ocultos;
    const mostrar = (v) => (ocultos ? "—" : dinheiro(v));
    const $demo = $("#pr_corpo .pr-demo");
    const valores = $demo.find(".pr-linha:not(.pr-cabecalho) .pr-valor");
    // ordem das linhas: custo, margem adicional, ponto de equilíbrio, lucro, margem total, preço, desconto, preço mínimo
    [mostrar(d.custo), mostrar(d.margem_adicional.valor), mostrar(d.ponto_equilibrio), mostrar(d.lucro.valor), mostrar(d.margem_total.valor)]
        .forEach((t, i) => $(valores[i]).text(t));
    $(valores[7]).text(dinheiro(d.preco_minimo));
    const percs = $demo.find(".pr-linha.pr-discreta .pr-perc");
    $(percs[0]).html(`<span class="pr-rotulo-col">% venda</span>${ocultos ? "—" : percentual(d.margem_total.venda)}`);
    $(percs[1]).html(`<span class="pr-rotulo-col">% custo</span>${ocultos ? "—" : percentual(d.margem_total.custo)}`);
    if (!ocultos) {
        definir("pr_margem_adicional", percentual(d.margem_adicional.venda));
        definir("pr_lbv", percentual(d.lucro.lbv));
        definir("pr_lbc", percentual(d.lucro.lbc));
        const adCusto = $demo.find(".pr-linha").eq(2).find(".pr-perc").eq(1);
        adCusto.html(`<span class="pr-rotulo-col">% custo</span>${percentual(d.margem_adicional.custo)}`);
    }
    definir("pr_preco", dinheiro(d.preco));
    definir("pr_desc_valor", dinheiro(d.desconto.valor));
    definir("pr_desc_perc", percentual(d.desconto.perc));
    definir("pr_promocao", d.promocao.valor ? dinheiro(d.promocao.valor) : "");
    $("#pr_promocional").prop("checked", d.promocao.ativa);
    $("#pr_promocao_campos").toggleClass("pr-apagado", !d.promocao.ativa);
    $("#pr_promocao_info").text(promocaoInfo(d.promocao, ocultos));
    $("#pr_alerta_pe").toggleClass("d-none", !d.abaixo_equilibrio).text(`O preço de venda está abaixo do ponto de equilíbrio (${mostrar(d.ponto_equilibrio)}).`);
    $("#pr_alerta_pe_promo").toggleClass("d-none", !d.promocao.abaixo_equilibrio);
    d.unidades.filter((u) => !u.base).forEach((u) => {
        const $u = $(`.pr-unidade[data-unidade="${u.item}"]`);
        $u.find("[data-un=preco]").text(dinheiro(u.preco));
        $u.find("[data-un=minimo]").text(dinheiro(u.preco_minimo));
        definir(`pr_un_perc_${u.item}`, percentual(u.desconto_perc));
        definir(`pr_un_valor_${u.item}`, dinheiro(u.desconto_valor));
    });
    $("#pr_avisos").html((d.avisos || []).map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join(""));
    const alterados = new Set(r.alterados || []);
    $("#pr_preco").toggleClass("pr-alterado", alterados.has("preco"));
    $("#pr_lbv").toggleClass("pr-alterado", alterados.has("lbv"));
    $("#pr_lbc").toggleClass("pr-alterado", alterados.has("lbc") || alterados.has("lbv"));
}

function avisosTabela(r) {
    const partes = [];
    if (r.tabela.base) {
        const rb = r.tabela.reajuste_base;
        const reajuste = rb ? (rb.tipo === "VALOR" ? ` (${rb.valor >= 0 ? "+" : ""}${dinheiro(rb.valor)})` : ` (${rb.percentual >= 0 ? "+" : ""}${percentual(rb.percentual)}%)`) : "";
        partes.push(`Esta tabela é calculada a partir da tabela ${escapar(r.tabela.base.nome)}${reajuste}: ao alterar o preço da ${escapar(r.tabela.base.nome)}, esta tabela é atualizada.`);
    }
    if (r.tabela.dependentes && r.tabela.dependentes.length) {
        partes.push(`${r.tabela.dependentes.length === 1 ? "A tabela" : "As tabelas"} ${r.tabela.dependentes.map((t) => escapar(t.nome)).join(", ")} ${r.tabela.dependentes.length === 1 ? "usa" : "usam"} esta como base e ${r.tabela.dependentes.length === 1 ? "acompanha" : "acompanham"} o preço novo ao salvar.`);
    }
    if (r.sem_preco) partes.push(`${cfg.nome === "grade" ? "A grade" : "O produto"} ainda não tem preço nesta tabela: ao salvar com um preço, a linha da tabela é criada.`);
    if (r.margens && r.margens.length) partes.push(`Margens adicionais ligadas: ${r.margens.map((m) => `${escapar(m.nome)} ${percentual(m.perc)}%`).join(", ")} (altere em Compras &gt; Custos e preços &gt; Margem adicional).`);
    $("#pr_avisos_tabela").html(partes.map((p) => `<div class="ajuda mb-1"><i class="fas fa-info-circle mr-1"></i>${p}</div>`).join(""));
}

// ---------- Tabela escolhida ----------

async function carregarTabela(t) {
    tabelaAtual = t;
    $("#pr_tabela_texto").val(`${t.codigo} - ${t.nome}${t.padrao ? " (padrão)" : ""}`);
    destacarOutras();
    if (novo()) {
        $("#pr_corpo").html(corpoNovo(t));
        $("#pr_avisos_tabela").html("");
        return;
    }
    $("#pr_corpo").html('<div class="text-muted py-2"><span class="spinner-border spinner-border-sm mr-2"></span>Calculando…</div>');
    const pendentes = edicoes.get(t.codigo) || [];
    const extra = cfg.corpo() || {};
    const n = ++requisicao;
    const r = pendentes.length || Object.keys(extra).length
        ? await chamar("POST", `${urlProduto()}/${t.codigo}/simular`, { edicoes: pendentes, ...extra })
        : await chamar("GET", `${urlProduto()}/${t.codigo}`);
    if (n !== requisicao) return;
    if (!r.ok || !r.dados) {
        $("#pr_corpo").html(`<div class="campo-alerta">${escapar(r.mensagem || "Não foi possível carregar os preços desta tabela.")}</div>`);
        return;
    }
    atual = r.dados;
    avisosTabela(atual);
    $("#pr_custos").html(custosHtml(atual.demonstrativo && { ...atual.demonstrativo, custos_ocultos: atual.custos_ocultos }));
    $("#pr_corpo").html(corpoEdicao(atual));
    atualizarValores(atual);
}

async function simular() {
    if (!tabelaAtual || novo()) return;
    const n = ++requisicao;
    const r = await chamar("POST", `${urlProduto()}/${tabelaAtual.codigo}/simular`, { edicoes: edicoes.get(tabelaAtual.codigo) || [], ...(cfg.corpo() || {}) });
    if (n !== requisicao) return;
    if (!r.ok || !r.dados) {
        $("#pr_avisos").html(`<div><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(r.mensagem ? r.mensagem.replace(/<[^>]+>/g, " ") : "Não foi possível recalcular.")}</div>`);
        return;
    }
    atual = r.dados;
    atualizarValores(atual);
}

/** Guarda a edição (a última de cada campo vale, na ordem em que o usuário digitou) e recalcula. */
function registrar(campoEditado, valor, unidade, imediato = false) {
    const t = tabelaAtual.codigo;
    const lista = (edicoes.get(t) || []).filter((e) => !(e.campo === campoEditado && String(e.unidade ?? "") === String(unidade ?? "")));
    lista.push(unidade === undefined ? { campo: campoEditado, valor } : { campo: campoEditado, valor, unidade });
    edicoes.set(t, lista);
    cfg.alterou();
    destacarOutras();
    clearTimeout(temporizador);
    temporizador = setTimeout(simular, imediato ? 0 : 450);
}

function ligarEventos() {
    const $b = $("#bloco_precos");
    $b.on("click", "#pr_buscar_tabela, #pr_tabela_texto", buscarTabela);
    if (!podeEditar()) return;
    const MAPA = { pr_preco: "preco", pr_lbv: "lbv", pr_lbc: "lbc", pr_margem_adicional: "margem_adicional", pr_promocao: "promocao", pr_desc_valor: "desconto_valor", pr_desc_perc: "desconto_perc" };
    $b.on("input change", ".pr-campo", function (ev) {
        const id = this.id;
        const valor = lerNumero($(this).val());
        $(this).toggleClass("is-invalid", Number.isNaN(valor) || valor < 0);
        if (Number.isNaN(valor) || valor < 0) return;
        if (novo()) {
            guardarNovo();
            return;
        }
        const base = atual && atual.demonstrativo.unidades.find((u) => u.base);
        const un = id.match(/^pr_un_(perc|valor)_(\d+)$/);
        if (un) registrar(un[1] === "perc" ? "desconto_perc" : "desconto_valor", valor, Number(un[2]), ev.type === "change");
        else if (MAPA[id]) registrar(MAPA[id], valor, MAPA[id].startsWith("desconto") ? (base ? base.item : 0) : undefined, ev.type === "change");
    });
    $b.on("blur", ".pr-campo", function () {
        // ao sair do campo mostra o valor como o cálculo deixou
        if (atual && !novo()) setTimeout(() => atualizarValores(atual), 0);
    });
    $b.on("change", "#pr_validade", function () {
        if (novo()) return guardarNovo();
        registrar("validade_promocao", $(this).val() || "", undefined, true);
    });
    $b.on("change", "#pr_promocional", function () {
        $("#pr_promocao_campos").toggleClass("pr-apagado", !this.checked);
        if (novo()) return guardarNovo();
        registrar("promocional", this.checked ? "S" : "N", undefined, true);
    });
    $b.on("change", "#pr_ajuste_custo", function () { registrar("ajuste_custo", $(this).val(), undefined, true); });
}

function guardarNovo() {
    if (!tabelaAtual) return;
    novos.set(tabelaAtual.codigo, {
        nome: tabelaAtual.nome, preco: $("#pr_preco").val(), promocao: $("#pr_promocao").val(), valid_prom: $("#pr_validade").val(),
        promocional: $("#pr_promocional").is(":checked"),
    });
    cfg.alterou();
    destacarOutras();
}

function buscarTabela() {
    abrirBusca({
        titulo: "Tabela de preço",
        endpoint: urlProduto(),
        placeholder: "Nome ou código da tabela",
        item: (t) => ({
            codigo: t.tabela,
            titulo: `${t.tabela} - ${t.nome}`,
            subtitulo: novo() ? "" : (t.tem_preco ? `Preço ${dinheiro(t.preco)}${t.lbv !== null ? ` · LBV ${percentual(t.lbv)}%` : ""}` : `Sem preço ${deste()}`),
            detalhes: t.promocao_ativa ? [{ icone: "fa-tag", texto: `Promoção ${dinheiro(t.promocao)}${t.validade_promocao ? ` até ${dataBr(t.validade_promocao)}` : ""}` }] : [],
            selo: t.padrao ? { texto: "Padrão", cor: "info" } : t.dependente ? { texto: "Usa tabela base", cor: "secondary" } : null,
        }),
        aoSelecionar: (t) => carregarTabela({ codigo: t.tabela, nome: t.nome, padrao: t.padrao }),
    });
}

// ---------- Outras tabelas do produto ----------

async function carregarOutras() {
    const r = await chamar("GET", `${urlProduto()}?${new URLSearchParams({ offset: pagina.offset, limit: POR_PAGINA, texto: pagina.texto })}`);
    if (!r.ok || !r.dados) return null;
    pagina.total = r.dados.total;
    return r.dados.data || [];
}

function linhaOutra(t) {
    const pendente = (edicoes.get(t.tabela) || []).length || novos.has(t.tabela);
    const preco = novo() ? "" : t.tem_preco ? dinheiro(t.preco) : '<span class="text-muted">sem preço</span>';
    return `<tr class="pr-outra${tabelaAtual && tabelaAtual.codigo === t.tabela ? " selected" : ""}" data-tabela="${t.tabela}" data-nome="${escapar(t.nome)}" data-padrao="${t.padrao ? 1 : 0}" tabindex="0">
        <td><div class="grid-titulo">${escapar(t.nome)}${t.padrao ? ' <span class="badge badge-info">Padrão</span>' : ""}${pendente ? ' <span class="badge badge-warning">alterada</span>' : ""}</div>
            <div class="grid-subtitulo">Tabela ${t.tabela}${t.dependente ? " · usa tabela base" : ""}${t.promocao_ativa ? ` · promoção ${dinheiro(t.promocao)}` : ""}</div></td>
        <td class="text-right grid-numero">${preco}</td>
        ${cfg.verCustos === false || novo() ? "" : `<td class="text-right grid-numero d-none d-sm-table-cell">${t.lbv === null ? "" : percentual(t.lbv) + "%"}</td>`}
    </tr>`;
}

async function desenharOutras() {
    const lista = await carregarOutras();
    if (lista === null) return;
    if (pagina.total <= 1 && !pagina.texto) {
        $("#pr_outras").html("");
        return;
    }
    const ate = Math.min(pagina.offset + POR_PAGINA, pagina.total);
    $("#pr_outras").html(`
        <div class="d-flex flex-wrap align-items-center justify-content-between mb-1" style="gap:.5rem">
            <label class="mb-0" for="pr_outras_busca">${novo() ? "Tabelas de preço" : `Preços ${deste()} nas tabelas`} <small class="text-muted">(${pagina.total})</small></label>
            <input type="search" class="form-control form-control-sm pr-outras-busca" id="pr_outras_busca" placeholder="Buscar tabela" value="${escapar(pagina.texto)}" autocomplete="off">
        </div>
        <table class="table grid-padrao table-sm mb-1"><tbody>${lista.map(linhaOutra).join("") || '<tr><td class="text-muted">Nenhuma tabela encontrada.</td></tr>'}</tbody></table>
        <div class="d-flex align-items-center justify-content-between small text-muted">
            <span>${pagina.total ? `${pagina.offset + 1}–${ate} de ${pagina.total}` : ""} · clique para ver ou alterar</span>
            <span>
                <button type="button" class="btn btn-sm btn-outline-secondary" id="pr_outras_ant" ${pagina.offset ? "" : "disabled"} aria-label="Página anterior"><i class="fas fa-chevron-left"></i></button>
                <button type="button" class="btn btn-sm btn-outline-secondary" id="pr_outras_prox" ${ate < pagina.total ? "" : "disabled"} aria-label="Próxima página"><i class="fas fa-chevron-right"></i></button>
            </span>
        </div>`);
}

function destacarOutras() {
    $("#pr_outras .pr-outra").each(function () {
        const t = Number($(this).data("tabela"));
        $(this).toggleClass("selected", !!tabelaAtual && tabelaAtual.codigo === t);
        const pendente = (edicoes.get(t) || []).length || novos.has(t);
        const $titulo = $(this).find(".grid-titulo");
        if (pendente && !$titulo.find(".badge-warning").length) $titulo.append(' <span class="badge badge-warning">alterada</span>');
    });
}

function ligarOutras() {
    let busca = null;
    const $b = $("#bloco_precos");
    $b.on("input", "#pr_outras_busca", function () {
        clearTimeout(busca);
        const texto = $(this).val().trim();
        busca = setTimeout(async () => {
            pagina = { ...pagina, offset: 0, texto };
            await desenharOutras();
            $("#pr_outras_busca").trigger("focus").val(texto);
        }, 350);
    });
    $b.on("click", "#pr_outras_ant", async () => { pagina.offset = Math.max(0, pagina.offset - POR_PAGINA); await desenharOutras(); });
    $b.on("click", "#pr_outras_prox", async () => { pagina.offset += POR_PAGINA; await desenharOutras(); });
    $b.on("click keydown", ".pr-outra", function (e) {
        if (e.type === "keydown" && e.key !== "Enter") return;
        e.preventDefault();
        carregarTabela({ codigo: Number($(this).data("tabela")), nome: String($(this).data("nome")), padrao: Number($(this).data("padrao")) === 1 });
    });
}

// ---------- Início, nível e coleta ----------

export async function iniciarPrecos({ produto = "novo", modo, alterou, casasValor = 4, bloqueado = false, verCustos = true, url = "", nome = "produto", corpo = null, iniciais = [] }) {
    cfg = { produto: produto || "novo", modo, leitura: modo === "view", bloqueado, verCustos, casas: Math.min(Number(casasValor) || 2, 4), alterou: alterou || (() => {}), url, nome, corpo: corpo || (() => ({})) };
    // Cadastro novo já preenchido (ex.: Duplicar grade): preço e promoção de cada tabela
    if (novo()) (iniciais || []).forEach((p) => novos.set(Number(p.tabela), { preco: p.preco ? formatarNumero(p.preco, 4, 2) : "", promocao: p.promocao ? formatarNumero(p.promocao, 4, 2) : "", valid_prom: p.valid_prom || "", promocional: Number(p.promocao) > 0, nome: p.tabela_nome || "" }));
    $("#bloco_precos").html(estrutura());
    $("#pr_custos").html(custosHtml(null));
    ligarEventos();
    ligarOutras();
    // Começa pela tabela padrão (a primeira da lista)
    const primeira = await carregarOutras();
    await desenharOutras();
    if (primeira && primeira.length) await carregarTabela({ codigo: primeira[0].tabela, nome: primeira[0].nome, padrao: primeira[0].padrao });
    else $("#pr_corpo").html('<p class="text-muted mb-0">Nenhuma tabela de preço ativa liberada para você (Cadastros &gt; Colaboradores &gt; Tabelas de preço).</p>');
}

/** Refaz o cálculo da tabela escolhida (ex.: o custo médio da grade mudou na tela). */
export function recalcularPrecos() {
    if (tabelaAtual && !novo()) carregarTabela(tabelaAtual);
}

/** Nível trocado no formulário: aplica o LBV padrão do nível na tabela escolhida, como o desktop (ComboBoxNiveisChange). */
export function aplicarNivel(sigla) {
    if (novo() || !atual || !podeEditar() || atual.custos_ocultos || !atual.demonstrativo.calcula) return;
    const lbv = (atual.lbv_niveis || {})[sigla];
    if (!(lbv > 0)) return;
    registrar("lbv", lbv, undefined, true);
    toastr["info"](`LBV do nível ${sigla} na tabela ${atual.tabela.nome}: ${percentual(lbv)}%. O preço foi recalculado.`);
}

/** Produto novo: preço e promoção das tabelas preenchidas (gravados pelo serviço de preços como antes). */
export function coletarPrecos(pendencias) {
    if (!novo()) return undefined;
    const lista = [];
    novos.forEach((v, tabela) => {
        const preco = lerNumero(v.preco);
        const promocao = lerNumero(v.promocao);
        if (Number.isNaN(preco) || preco < 0) pendencias.push({ campo: "#pr_preco", texto: `${v.nome}: preço inválido` });
        if (Number.isNaN(promocao) || promocao < 0) pendencias.push({ campo: "#pr_promocao", texto: `${v.nome}: preço promocional inválido` });
        lista.push({ tabela, tabela_nome: v.nome, preco: preco || 0, promocao: promocao || 0, valid_prom: promocao > 0 ? v.valid_prom || null : null, promocional: v.promocional && promocao > 0 ? "S" : "N" });
    });
    return lista;
}

/** Produto existente: as edições de cada tabela, na ordem em que foram feitas (a API refaz a conta e grava). */
export function coletarEdicoesPreco() {
    if (novo()) return undefined;
    const lista = [];
    edicoes.forEach((ed, tabela) => { if (ed.length) lista.push({ tabela, edicoes: ed }); });
    return lista.length ? lista : undefined;
}
