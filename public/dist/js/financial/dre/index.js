import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { listaPaginada, abrirTelaFiltrada, escapar, moeda, dataBr } from "../../helpers/acoes_registro.js";
import { recalcular } from "./calculo.js";
import { configBuscaProjeto, configBuscaCentroCusto, selecaoMultipla, marcarSelecionados, selecionados } from "../../helpers/buscas/financeiro.js";

/*
 * Financeiro > DRE Gerencial: a API apura o modelo no período (GET /dre_modelo/:id/apurar) com as empresas
 * liberadas ao usuário; a tela mostra mês a mês, acumulado e % sobre a receita líquida, deixa digitar as
 * variáveis "digitadas no DRE" (gravadas por modelo, mês e empresa) e abre os títulos que compõem cada linha.
 * Ao escolher o modelo, as empresas, os projetos e os centros de custo vêm dos filtros padrão dele (selo "do modelo").
 */

const CHAVE_FILTROS = "dre_gerencial_filtros";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const TIPOS = { contas: "Contas", variavel: "Variável", formula: "Fórmula", misto: "Misto" };

let opcoes = null;
let dre = null; // última apuração (com os valores digitados ainda não gravados)
let digitados = new Map(); // "variavel|periodo" -> valor
let gerando = false;
let salvandoValores = false;
let abertos = null; // nós da árvore abertos: "b<ordem>" (bloco), "p<ordem>-<parte>" (parte do bloco misto) e "c<ordem>-<conta>" (conta com subcontas)

// O bloco misto junta contas, variáveis e fórmula
const temContas = (l) => l.tipo === "contas" || (l.tipo === "misto" && (l.contas || []).length > 0);
const temVariaveis = (l) => l.tipo === "variavel" || (l.tipo === "misto" && (l.variaveis || []).length > 0);

const rotuloMes = (p) => `${MESES[Number(p.slice(5, 7)) - 1]}/${p.slice(0, 4)}`;
const hojeMes = () => new Date().toISOString().slice(0, 7);

/** Número digitado no formato brasileiro ("1.234,56", "1234,56" ou "1234.56"). */
function lerNumero(texto) {
    const t = String(texto || "").trim().replace(/\s/g, "");
    if (!t) return 0;
    const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
    const n = Number(normal);
    return Number.isFinite(n) ? n : NaN;
}

const formatar = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v) => (v === null || v === undefined ? "" : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);

function lerFiltros() {
    return {
        modelo: $("#modelo").val() || "",
        de: $("#de").val() || "",
        ate: $("#ate").val() || "",
        regime: $("#regime").val(),
        situacao: $("#situacao").val(),
        filial: ($("#filial").val() || []).join(","),
        projeto: ($("#projeto").val() || []).join(","),
        centro_custo: ($("#centro_custo").val() || []).join(","),
        transacoes: ($("#transacoes").val() || []).join(","),
        custo: $("#custo").val(),
        descontar_devolucoes: $("#descontar_devolucoes").is(":checked") ? "S" : "N",
        exibir_zeradas: $("#exibir_zeradas").val() === "S" ? "S" : "N",
    };
}

/** Parâmetros da API (sem os vazios; transações só quando o usuário mudou a escolha padrão). */
function parametros(f = lerFiltros()) {
    const p = {};
    Object.entries(f).forEach(([k, v]) => { if (k !== "modelo" && v !== "" && v !== null) p[k] = v; });
    const todas = opcoes ? opcoes.transacoes.map((t) => t.valor) : [];
    if (!f.transacoes || f.transacoes.split(",").length === todas.length) delete p.transacoes;
    // Contas zeradas: ocultas por padrão (a API só recebe quando é para exibir)
    if (p.exibir_zeradas !== "S") delete p.exibir_zeradas;
    return p;
}

function guardarFiltros() {
    // Projetos e centros de custo vêm da busca na API: guarda também os nomes para mostrar ao voltar
    const dados = { ...lerFiltros(), projetos_itens: selecionados($("#projeto")), centros_itens: selecionados($("#centro_custo")) };
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(dados)); } catch (e) { /* sem armazenamento */ }
}

function aplicarPadrao() {
    const mes = hojeMes();
    $("#de").val(mes);
    $("#ate").val(mes);
    $("#regime").val(opcoes ? opcoes.regime_padrao : "competencia");
    $("#situacao").val(opcoes && opcoes.regime_padrao === "pagamento" ? "pagos" : "todos");
    $("#filial, #projeto, #centro_custo").val([]).trigger("change");
    $(".selo-modelo").addClass("d-none");
    $("#transacoes").val(opcoes ? opcoes.transacoes.map((t) => t.valor) : []).trigger("change");
    $("#custo").val("medio");
    $("#descontar_devolucoes").prop("checked", true);
    $("#exibir_zeradas").val("N").trigger("change");
}

function restaurarFiltros() {
    let f = null;
    try { f = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { f = null; }
    aplicarPadrao();
    if (!f) return;
    if (f.modelo && $(`#modelo option[value="${f.modelo}"]`).length) $("#modelo").val(f.modelo).trigger("change");
    ["de", "ate", "regime", "situacao", "custo"].forEach((c) => { if (f[c]) $("#" + c).val(f[c]); });
    if (f.filial) $("#filial").val(String(f.filial).split(",").filter((c) => $(`#filial option[value="${c}"]`).length)).trigger("change");
    if (Array.isArray(f.projetos_itens)) marcarSelecionados($("#projeto"), f.projetos_itens);
    if (Array.isArray(f.centros_itens)) marcarSelecionados($("#centro_custo"), f.centros_itens);
    if (f.transacoes) $("#transacoes").val(f.transacoes.split(",")).trigger("change");
    $("#descontar_devolucoes").prop("checked", f.descontar_devolucoes !== "N");
    $("#exibir_zeradas").val(f.exibir_zeradas === "S" ? "S" : "N").trigger("change");
}

function ajustarSituacao() {
    // No regime de caixa só entram os títulos pagos (o valor é o pago, com juros e descontos)
    const caixa = $("#regime").val() === "pagamento";
    if (caixa) $("#situacao").val("pagos");
    $("#situacao").prop("disabled", caixa);
    if (window.iniciarSegmentos) window.iniciarSegmentos(document.getElementById("filtros-dre"));
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [];
    if (f.de) partes.push(f.de === f.ate || !f.ate ? rotuloMes(f.de) : `${rotuloMes(f.de)} a ${rotuloMes(f.ate)}`);
    partes.push($("#regime option:selected").text());
    if (f.situacao !== "todos") partes.push($("#situacao option:selected").text().toLowerCase());
    const empresas = f.filial ? f.filial.split(",") : [];
    partes.push(empresas.length === 1 ? $("#filial option:selected").text() : empresas.length ? `${empresas.length} empresas` : "empresas liberadas");
    const projetos = f.projeto ? f.projeto.split(",") : [];
    if (projetos.length === 1) partes.push($("#projeto option:selected").text());
    else if (projetos.length) partes.push(`${projetos.length} projetos`);
    if (f.centro_custo) partes.push(`${f.centro_custo.split(",").length} centro(s) de custo`);
    if (f.exibir_zeradas === "S") partes.push("com contas zeradas");
    $("#resumo_filtros").text(partes.join(" · "));
}

// ---------------------------------------------------------------------------------------------------------------
// Opções e listas

async function carregarOpcoes() {
    const [resp, modelos] = await Promise.all([
        api_requisicao("GET", "/dre_modelo/opcoes"),
        api_get("/dre_modelo/", { ativo: "S", limit: 1000, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
    ]);
    if (!resp.ok) {
        avisarErroApi(resp, "Não foi possível abrir o DRE");
        opcoes = { empresas: [], transacoes: [], regime_padrao: "competencia" };
    } else {
        opcoes = resp.dados;
    }
    const $modelo = $("#modelo").empty().append(new Option("Selecione o modelo", "", true, false));
    ((modelos && modelos.data) || []).forEach((m) => $modelo.append(new Option(m.nome, m.codigo)));
    const $filial = $("#filial").empty();
    opcoes.empresas.forEach((e) => $filial.append(new Option(`${e.codigo} - ${e.nome}${e.ativo === "N" ? " (inativa)" : ""}`, e.codigo)));
    const $tx = $("#transacoes").empty();
    opcoes.transacoes.forEach((t) => $tx.append(new Option(`${String(t.filial).padStart(2, "0")}/${t.codigo} - ${t.nome}`, t.valor)));

    $("#modelo").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR" });
    $("#filial").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: opcoes.todas_liberadas ? "Todas" : "Todas as liberadas", allowClear: true, closeOnSelect: false });
    // Projetos e centros de custo: busca compartilhada (helpers/buscas/financeiro.js), com vários escolhidos
    selecaoMultipla($("#projeto"), configBuscaProjeto(), { placeholder: "Todos" });
    selecaoMultipla($("#centro_custo"), configBuscaCentroCusto(), { placeholder: "Todos" });
    $("#transacoes").select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Nenhuma (CMV zerado)" });
}

/**
 * Filtros padrão do modelo escolhido: preenchem Empresas, Projetos e Centros de custo (o usuário pode trocar depois).
 * Modelo sem filtro padrão não mexe nos filtros; empresa do modelo não liberada ao usuário é ignorada com um aviso.
 */
async function aplicarFiltrosDoModelo(codigo) {
    if (!codigo) return;
    const resp = await api_requisicao("GET", `/dre_modelo/${codigo}/filtros_padrao`);
    if (!resp.ok || !resp.dados || !resp.dados.tem_filtros || $("#modelo").val() !== String(codigo)) return;
    const f = resp.dados;
    const campos = [];
    // Se nenhuma empresa do modelo estiver liberada, o filtro de empresas fica como está (só o aviso)
    if (f.empresas.length) {
        $("#filial").val(f.empresas.map((e) => String(e.codigo)).filter((c) => $(`#filial option[value="${c}"]`).length)).trigger("change");
        campos.push(["filial", f.empresas.length === 1 ? "1 empresa" : `${f.empresas.length} empresas`]);
    }
    if (f.projetos.length) {
        $("#projeto").val([]);
        marcarSelecionados($("#projeto"), f.projetos);
        campos.push(["projeto", f.projetos.length === 1 ? "1 projeto" : `${f.projetos.length} projetos`]);
    }
    if (f.centros_custo.length) {
        $("#centro_custo").val([]);
        marcarSelecionados($("#centro_custo"), f.centros_custo);
        campos.push(["centro_custo", f.centros_custo.length === 1 ? "1 centro de custo" : `${f.centros_custo.length} centros de custo`]);
    }
    const ignoradas = Number(f.empresas_ignoradas) || 0;
    if (!campos.length) {
        if (ignoradas) toastr["info"]("As empresas do filtro padrão deste modelo não estão liberadas para você; os filtros não foram alterados.", "Filtros do modelo");
        return;
    }
    $(".selo-modelo").addClass("d-none");
    campos.forEach(([campo]) => $(`.selo-modelo[data-campo="${campo}"]`).removeClass("d-none"));
    descreverFiltros();
    const aviso = ignoradas ? ` ${ignoradas === 1 ? "1 empresa do modelo não está liberada para você e foi ignorada" : `${ignoradas} empresas do modelo não estão liberadas para você e foram ignoradas`}.` : "";
    toastr["info"](`Filtros padrão do modelo aplicados (${campos.map(([, t]) => t).join(", ")}). Você pode trocá-los antes de gerar.${aviso}`, "Filtros do modelo");
}

// ---------------------------------------------------------------------------------------------------------------
// Tabela

function celulaValor(l, p) {
    const v = l.valores[p];
    const classe = v < 0 ? " valor-negativo" : "";
    const porc = l.percentuais[p] === null || l.percentuais[p] === undefined ? "" : `<span class="pct">${pct(l.percentuais[p])}</span>`;
    const titulos = temContas(l) ? ` celula-titulos" data-ordem="${l.ordem}" data-periodo="${p}" title="Ver os títulos de ${rotuloMes(p)}` : "";
    return `<td class="valor${classe}${titulos}"><span class="valor-dre" data-ordem="${l.ordem}" data-periodo="${p}">${formatar(v)}</span>${porc}</td>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Árvore das contas do plano financeiro dentro de cada bloco com contas

const pctSobre = (valor, base) => (base ? Math.round((valor / base) * 10000) / 100 : null);
const linhaBase = () => dre.linhas.find((l) => l.ordem === dre.base);

/** Linhas <tr> das contas de um bloco (com as subcontas), na ordem da árvore. No bloco misto, ficam dentro da parte "Contas". */
function linhasDaArvore(l) {
    const base = linhaBase();
    const varios = dre.periodos.length > 1;
    const html = [];
    const visitar = (no, nivel, cadeia) => {
        const chave = `c${l.ordem}-${no.codigo}`;
        const temFilhos = no.filhos && no.filhos.length > 0;
        const seta = temFilhos
            ? `<button type="button" class="btn-arvore" data-no="${chave}" aria-label="Mostrar ou ocultar as subcontas de ${escapar(no.nome)}"><i class="fas fa-chevron-right"></i></button>`
            : '<span class="btn-arvore-vazio"></span>';
        const selo = no.ativo === "N" ? ' <span class="badge badge-secondary">inativa</span>' : "";
        const celulas = dre.periodos.map((p) => {
            const v = no.valores[p] || 0;
            const porc = pctSobre(v, base ? base.valores[p] : 0);
            return `<td class="valor celula-conta${v < 0 ? " valor-negativo" : ""}" data-ordem="${l.ordem}" data-plano="${no.codigo}" data-periodo="${p}" title="Ver os títulos de ${escapar(no.nome)} em ${rotuloMes(p)}">
                ${formatar(v)}<span class="pct pct-conta" data-periodo="${p}" data-valor="${v}">${porc === null ? "" : pct(porc)}</span></td>`;
        }).join("");
        const acumulado = varios ? `<td class="valor${no.acumulado < 0 ? " valor-negativo" : ""}">${formatar(no.acumulado)}</td>` : "";
        const porcAcum = pctSobre(no.acumulado, base ? base.acumulado : 0);
        html.push(`<tr class="linha-conta${temFilhos ? " linha-pai" : ""}" data-no="${chave}" data-cadeia="${cadeia.join(" ")}">
            <td class="col-linha conta-titulos" style="padding-left:calc(.75rem + var(--dre-seta, 26px) + ${nivel} * var(--dre-recuo, 1.5rem))" data-ordem="${l.ordem}" data-plano="${no.codigo}" tabindex="0" role="button" title="Ver os títulos desta conta">
                ${seta}<span class="grid-numero mr-1">${escapar(no.cod_contabil)}</span><wbr><span class="nome-conta">${escapar(no.nome)}</span>${selo}</td>
            ${celulas}
            ${acumulado}
            <td class="valor pct-conta-acum" data-valor="${no.acumulado}">${porcAcum === null ? "—" : pct(porcAcum)}</td>
        </tr>`);
        (no.filhos || []).forEach((f) => visitar(f, nivel + 1, [...cadeia, chave]));
    };
    const misto = l.tipo === "misto";
    (l.arvore || []).forEach((no) => visitar(no, misto ? 2 : 1, misto ? [`b${l.ordem}`, `p${l.ordem}-contas`] : [`b${l.ordem}`]));
    return html.join("");
}

/** Valor da variável no item da árvore: campo para digitar (variável digitada) ou o valor calculado pelo sistema. */
function celulaVariavel(l, item, p) {
    if (item.editavel) {
        const chave = `${item.codigo}|${p}`;
        const digitado = digitados.has(chave) ? digitados.get(chave) : item.valores[p];
        return `<td class="valor"><input type="text" inputmode="decimal" class="form-control form-control-sm variavel-input" data-variavel="${item.codigo}" data-periodo="${p}"
            aria-label="${escapar(item.nome || l.nome)} em ${rotuloMes(p)}" value="${formatar(digitado)}"></td>`;
    }
    const v = Number(item.valores[p]) || 0;
    return `<td class="valor${v < 0 ? " valor-negativo" : ""}"><span class="valor-var" data-periodo="${p}">${formatar(v)}</span></td>`;
}

/** Variáveis de cada bloco (a API de antes de 23/12/2026 devolvia só uma, em "variavel"). */
function prepararVariaveis() {
    dre.linhas.filter((l) => l.tipo === "variavel" && !Array.isArray(l.variaveis)).forEach((l) => {
        l.variaveis = l.variavel ? [{ ...l.variavel, operador: "+", editavel: l.editavel, valores: { ...l.brutos } }] : [];
    });
}

const acumuladoDaVariavel = (item) => dre.periodos.reduce((s, p) => s + (Number(item.valores[p]) || 0), 0);

/** Total das variáveis do bloco no mês (no misto, mais as contas), cada uma somando ou subtraindo (igual à apuração da API). */
const brutoDoBloco = (l, p) => Math.round(l.variaveis.reduce((s, v) => s + (v.operador === "-" ? -1 : 1) * (Number(v.valores[p]) || 0), l.composicao ? Number(l.composicao.contas_brutas[p]) || 0 : 0) * 100) / 100;

/** Itens da árvore de um bloco de variáveis: cada variável com o valor dela (antes da operação e do sinal do bloco). */
const linhasDasVariaveis = (l) => l.variaveis.map((v) => linhaDaVariavel(l, v)).join("");

function linhaDaVariavel(l, v) {
    const varios = dre.periodos.length > 1;
    const selo = v.ativo === "N" ? ' <span class="badge badge-secondary">inativa</span>' : "";
    const origem = v.editavel ? "digitada no DRE" : "calculada pelo sistema";
    const operacao = v.operador === "-" ? " · subtrai" : (l.variaveis.length > 1 || l.tipo === "misto" ? " · soma" : "");
    const acumulado = acumuladoDaVariavel(v);
    return `<tr class="linha-conta linha-variavel" data-no="v${l.ordem}-${v.codigo}" data-bloco="${l.ordem}" data-variavel="${v.codigo}" data-cadeia="b${l.ordem}${l.tipo === "misto" ? ` p${l.ordem}-variaveis` : ""}">
        <td class="col-linha" style="padding-left:${l.tipo === "misto" ? "calc(.75rem + var(--dre-seta, 26px) + 2 * var(--dre-recuo, 1.5rem))" : "calc(.75rem + var(--dre-seta, 26px) + var(--dre-recuo, 1.5rem))"}"><span class="btn-arvore-vazio"><i class="fas fa-square-root-alt"></i></span><span class="nome-conta">${escapar(v.nome || l.nome)}</span>${selo}
            <div class="grid-subtitulo">Variável · ${origem}${operacao}${l.tipo !== "misto" && l.sinal === "-" && l.variaveis.length === 1 ? " · entra negativa no bloco" : ""}</div></td>
        ${dre.periodos.map((p) => celulaVariavel(l, v, p)).join("")}
        ${varios ? `<td class="valor valor-var-acum${acumulado < 0 ? " valor-negativo" : ""}">${formatar(acumulado)}</td>` : ""}
        <td class="valor">—</td>
    </tr>`;
}

const PARTES = { contas: "Contas do plano financeiro", variaveis: "Variáveis", formula: "Fórmula" };
const somaPeriodos = (valores) => Math.round(dre.periodos.reduce((s, p) => s + (Number(valores[p]) || 0), 0) * 100) / 100;

/** Células de valor (meses, acumulado e %) de uma parte do bloco misto ou de um bloco da fórmula. */
function celulasDaParte(valores, l, titulos) {
    const base = linhaBase();
    const acumulado = somaPeriodos(valores);
    const porc = pctSobre(acumulado, base ? base.acumulado : 0);
    return dre.periodos.map((p) => `<td class="valor${valores[p] < 0 ? " valor-negativo" : ""}${titulos ? ` celula-titulos" data-ordem="${l.ordem}" data-periodo="${p}" title="Ver os títulos de ${rotuloMes(p)}` : ""}">${formatar(valores[p])}</td>`).join("")
        + (dre.periodos.length > 1 ? `<td class="valor${acumulado < 0 ? " valor-negativo" : ""}">${formatar(acumulado)}</td>` : "")
        + `<td class="valor">${porc === null ? "—" : pct(porc)}</td>`;
}

/** Bloco misto: uma linha por parte (contas, variáveis e fórmula), com o que compõe cada uma. A soma das partes é o valor do bloco. */
function linhasDoMisto(l) {
    const parte = (chave, valores, conteudo) => {
        const no = `p${l.ordem}-${chave}`;
        const titulos = chave === "contas";
        const seta = conteudo
            ? `<button type="button" class="btn-arvore" data-no="${no}" aria-label="Mostrar ou ocultar ${PARTES[chave]} de ${escapar(l.nome)}"><i class="fas fa-chevron-right"></i></button>`
            : '<span class="btn-arvore-vazio"></span>';
        return `<tr class="linha-conta linha-parte linha-pai" data-bloco="${l.ordem}" data-parte="${chave}" data-cadeia="b${l.ordem}">
            <td class="col-linha${titulos ? " linha-titulos" : ""}" style="padding-left:calc(.75rem + var(--dre-seta, 26px) + var(--dre-recuo, 1.5rem))" ${titulos ? `data-ordem="${l.ordem}" title="Ver os títulos das contas" tabindex="0" role="button"` : ""}>${seta}<span class="nome-linha">${PARTES[chave]}</span></td>
            ${celulasDaParte(valores, l, titulos)}
        </tr>${conteudo}`;
    };
    const c = l.composicao;
    const referencias = c.referencias.map((r) => `<tr class="linha-conta linha-referencia" data-bloco="${l.ordem}" data-referencia="${r.ordem}" data-cadeia="b${l.ordem} p${l.ordem}-formula">
            <td class="col-linha" style="padding-left:calc(.75rem + var(--dre-seta, 26px) + 2 * var(--dre-recuo, 1.5rem))"><span class="btn-arvore-vazio"></span><span class="nome-conta">${escapar(r.nome)}</span>
                <div class="grid-subtitulo">Bloco ${r.ordem} · ${r.operador === "-" ? "abate" : "soma"}</div></td>
            ${celulasDaParte(r.valores, l, false)}
        </tr>`).join("");
    return (temContas(l) ? parte("contas", c.contas, linhasDaArvore(l)) : "")
        + (temVariaveis(l) ? parte("variaveis", c.variaveis, linhasDasVariaveis(l)) : "")
        + (c.referencias.length ? parte("formula", c.formula, referencias) : "");
}

/** Atualiza os números das partes, dos blocos da fórmula e das contas de um bloco misto (sem redesenhar os campos). */
function atualizarMisto(l) {
    const $linhas = $(`#tabela-dre-body tr[data-bloco="${l.ordem}"]`);
    const escrever = ($tr, valores) => {
        const numeros = [...dre.periodos.map((p) => valores[p]), ...(dre.periodos.length > 1 ? [somaPeriodos(valores)] : [])];
        numeros.forEach((v, i) => $tr.children("td").eq(i + 1).text(formatar(v)).toggleClass("valor-negativo", v < 0));
        const base = linhaBase();
        const porc = pctSobre(somaPeriodos(valores), base ? base.acumulado : 0);
        $tr.children("td").last().text(porc === null ? "—" : pct(porc));
    };
    Object.keys(PARTES).forEach((chave) => {
        const $tr = $linhas.filter(`[data-parte="${chave}"]`);
        if ($tr.length) escrever($tr, l.composicao[chave]);
    });
    l.composicao.referencias.forEach((r) => escrever($linhas.filter(`[data-referencia="${r.ordem}"]`), r.valores));
    // As contas trocam de sinal quando o total do bloco "sempre negativo" muda de lado
    const visitar = (no) => {
        const $celulas = $(`#tabela-dre-body .celula-conta[data-ordem="${l.ordem}"][data-plano="${no.codigo}"]`);
        $celulas.each(function () {
            const v = no.valores[$(this).data("periodo")] || 0;
            const $pct = $(this).find(".pct-conta").data("valor", v).detach();
            $(this).text(formatar(v)).append($pct).toggleClass("valor-negativo", v < 0);
        });
        const $tr = $celulas.first().closest("tr");
        $tr.find(".pct-conta-acum").data("valor", no.acumulado);
        if (dre.periodos.length > 1) $tr.children("td").eq(dre.periodos.length + 1).text(formatar(no.acumulado)).toggleClass("valor-negativo", no.acumulado < 0);
        (no.filhos || []).forEach(visitar);
    };
    if (l.sinal === "-") (l.arvore || []).forEach(visitar);
}

/** Mostra só as contas cujos "pais" (bloco e contas acima) estão abertos. */
function aplicarArvore() {
    $("#tabela-dre-body tr.linha-conta").each(function () {
        const cadeia = String($(this).data("cadeia") || "").split(" ").filter(Boolean);
        $(this).toggleClass("d-none", !cadeia.every((c) => abertos.has(c)));
    });
    $("#tabela-dre-body .btn-arvore").each(function () {
        const aberto = abertos.has(String($(this).data("no")));
        $(this).attr("aria-expanded", aberto ? "true" : "false").find("i").toggleClass("fa-chevron-right", !aberto).toggleClass("fa-chevron-down", aberto);
    });
    const temArvore = dre && dre.linhas.some((l) => (l.arvore && l.arvore.length) || l.tipo === "variavel" || l.tipo === "misto");
    $("#acoes-arvore").toggleClass("d-none", !temArvore);
}

/** Abre os blocos (contas do 1º nível) na primeira vez; "tudo" abre também as subcontas. */
function abrirArvore(tudo) {
    abertos = new Set();
    dre.linhas.forEach((l) => {
        if (l.tipo === "variavel") { abertos.add(`b${l.ordem}`); return; }
        if (l.tipo === "misto") Object.keys(PARTES).forEach((parte) => abertos.add(`p${l.ordem}-${parte}`));
        else if (!l.arvore || !l.arvore.length) return;
        abertos.add(`b${l.ordem}`);
        if (!tudo) return;
        const visitar = (no) => { if (no.filhos && no.filhos.length) { abertos.add(`c${l.ordem}-${no.codigo}`); no.filhos.forEach(visitar); } };
        (l.arvore || []).forEach(visitar);
    });
}

function desenhar() {
    const varios = dre.periodos.length > 1;
    const base = dre.linhas.find((l) => l.ordem === dre.base);
    $("#cabecalho-dre").html(`<tr>
        <th class="col-linha">Linha</th>
        ${dre.periodos.map((p) => `<th class="valor">${rotuloMes(p)}</th>`).join("")}
        ${varios ? '<th class="valor">Acumulado</th>' : ""}
        <th class="valor" title="Percentual do acumulado sobre ${escapar(base ? base.nome : "a base")}">% s/ base</th>
    </tr>`);
    const linhas = dre.linhas.map((l) => {
        const misto = l.tipo === "misto";
        const selo = !misto && (l.variaveis || []).length === 1 && l.variaveis[0].ativo === "N" ? ' <span class="badge badge-secondary">inativa</span>' : "";
        const quantas = (l.variaveis || []).length;
        const origem = l.tipo !== "variavel" ? "" : (quantas > 1 ? ` · ${quantas} no bloco` : (l.editavel ? " · digitada" : " · calculada pelo sistema"));
        const partes = [temContas(l) && "contas", temVariaveis(l) && "variáveis", (l.formula || []).length > 0 && "fórmula"].filter(Boolean).join(" + ");
        const tipo = misto ? partes.charAt(0).toUpperCase() + partes.slice(1) : quantas > 1 ? "Variáveis" : TIPOS[l.tipo] || l.tipo;
        const clicavel = temContas(l);
        const seta = (l.arvore && l.arvore.length) || l.tipo === "variavel" || misto
            ? `<button type="button" class="btn-arvore" data-no="b${l.ordem}" aria-label="Mostrar ou ocultar ${misto ? "a composição" : l.tipo === "variavel" ? "as variáveis" : "as contas"} de ${escapar(l.nome)}"><i class="fas fa-chevron-right"></i></button>`
            : '<span class="btn-arvore-vazio"></span>';
        const nome = `${seta}<span class="nome-linha">${escapar(l.nome)}</span>${selo}
            <div class="grid-subtitulo">${tipo}${origem}${clicavel ? ' · <i class="fas fa-search-dollar"></i> títulos' : ""}</div>`;
        const acumulado = varios ? `<td class="valor${l.acumulado < 0 ? " valor-negativo" : ""}">${formatar(l.acumulado)}</td>` : "";
        return `<tr class="linha-bloco${l.destaque ? " destaque" : ""}" data-ordem="${l.ordem}">
            <td class="col-linha${clicavel ? " linha-titulos" : ""}" data-ordem="${l.ordem}" ${clicavel ? 'title="Ver os títulos que compõem esta linha" tabindex="0" role="button"' : ""}>${nome}</td>
            ${dre.periodos.map((p) => celulaValor(l, p)).join("")}
            ${acumulado}
            <td class="valor">${pct(l.percentual_acumulado) || "—"}</td>
        </tr>${misto ? linhasDoMisto(l) : ""}${l.tipo === "contas" ? linhasDaArvore(l) : ""}${l.tipo === "variavel" ? linhasDasVariaveis(l) : ""}`;
    });
    $("#tabela-dre-body").html(linhas.join("") || `<tr><td colspan="${dre.periodos.length + 3}" class="text-center text-muted py-4">Este modelo não tem blocos.</td></tr>`);
    if (!abertos) abrirArvore(false);
    aplicarArvore();
    desenharNotas();
}

/** Atualiza só os números (sem redesenhar os campos que o usuário está digitando). */
function atualizarValores() {
    recalcular(dre);
    dre.linhas.forEach((l) => {
        const $tr = $(`#tabela-dre-body tr[data-ordem="${l.ordem}"]`);
        dre.periodos.forEach((p, i) => {
            const $td = $tr.children("td").eq(i + 1);
            $td.find(".valor-dre").text(formatar(l.valores[p]));
            $td.toggleClass("valor-negativo", l.valores[p] < 0);
            $td.find(".pct").text(pct(l.percentuais[p]));
        });
        const extra = dre.periodos.length > 1 ? 1 : 0;
        if (extra) $tr.children("td").eq(dre.periodos.length + 1).text(formatar(l.acumulado)).toggleClass("valor-negativo", l.acumulado < 0);
        $tr.children("td").last().text(pct(l.percentual_acumulado) || "—");
    });
    // Acumulado da variável no item da árvore (o valor digitado muda)
    dre.linhas.filter((l) => l.composicao).forEach(atualizarMisto);
    dre.linhas.filter(temVariaveis).forEach((l) => {
        l.variaveis.forEach((v) => {
            const acumulado = acumuladoDaVariavel(v);
            $(`#tabela-dre-body tr.linha-variavel[data-bloco="${l.ordem}"][data-variavel="${v.codigo}"] .valor-var-acum`).text(formatar(acumulado)).toggleClass("valor-negativo", acumulado < 0);
        });
    });
    // Percentuais das contas (a base pode ser uma variável digitada)
    const base = linhaBase();
    $("#tabela-dre-body .pct-conta").each(function () {
        const p = $(this).data("periodo");
        const porc = pctSobre(Number($(this).data("valor")), base ? base.valores[p] : 0);
        $(this).text(porc === null ? "" : pct(porc));
    });
    $("#tabela-dre-body .pct-conta-acum").each(function () {
        const porc = pctSobre(Number($(this).data("valor")), base ? base.acumulado : 0);
        $(this).text(porc === null ? "—" : pct(porc));
    });
}

/** Faturamento com a composição (produtos e serviços), quando a API a devolve. */
function textoFaturamento(totais) {
    const total = `faturamento ${moeda(totais.faturamento)}`;
    if (totais.faturamento_servicos === undefined) return total;
    return `${total} (produtos ${moeda(totais.faturamento_produtos)} + serviços ${moeda(totais.faturamento_servicos)})`;
}

function desenharNotas() {
    const notas = [];
    const base = dre.linhas.find((l) => l.ordem === dre.base);
    if (base) notas.push(`Percentuais sobre <strong>${escapar(base.nome)}</strong>${base.base_percentual ? "" : " (o modelo não marca a base do %: vale a linha \"Receita líquida\" ou a primeira)"}.`);
    if (dre.cmv) {
        const c = Object.values(dre.cmv.periodos).reduce((s, p) => ({ notas: s.notas + p.notas, itens: s.itens + p.itens, devolucoes: s.devolucoes + p.devolucoes, nd: s.nd + p.notas_devolucao }), { notas: 0, itens: 0, devolucoes: 0, nd: 0 });
        notas.push(`CMV (${dre.filtros.custo === "ultimo" ? "último custo" : "custo médio"}): ${c.notas.toLocaleString("pt-BR")} nota(s) de venda e ${c.itens.toLocaleString("pt-BR")} item(ns) pela data de saída, de ${dre.cmv.transacoes.length} transação(ões)`
            + (dre.filtros.descontarDevolucoes ? `; devoluções abatidas: ${moeda(c.devolucoes)} (${c.nd} nota(s))` : "; devoluções não abatidas")
            + (dre.cmv.totais ? `. Das notas das mesmas transações: ${textoFaturamento(dre.cmv.totais)} e frete ${moeda(dre.cmv.totais.frete)}` : "")
            + ". Só transações com \"Gerar BI\". CMV, faturamento e frete não são filtrados por centro de custo nem projeto.");
    }
    // Variáveis calculadas com lista própria de transações (o filtro de transações da tela não vale para elas)
    (dre.cmv_listas || []).forEach((v) => {
        notas.push(`<strong>${escapar(v.nome)}</strong>: lista própria de ${v.transacoes.length} transação(ões), com ou sem "Gerar BI" (o filtro de transações de "Opções do CMV" não muda esta variável)`
            + (v.totais ? `; CMV ${moeda(v.totais.cmv)}, ${textoFaturamento(v.totais)} e frete ${moeda(v.totais.frete)}` : "")
            + (dre.filtros.descontarDevolucoes ? "; devoluções abatidas só as feitas a partir de uma nota de venda das transações da lista" : "") + ".");
    });
    if (dre.linhas.some((l) => l.editavel)) {
        const varias = !dre.filtros.filial && dre.filtros.empresas && dre.filtros.empresas.length > 1;
        notas.push(`Variáveis digitadas valem para este modelo, mês e ${dre.filtros.filial ? `empresa ${dre.filtros.filial}` : "\"todas as empresas\""}${varias ? " (com mais de uma empresa escolhida, os valores digitados são os de \"todas as empresas\")" : ""}; clique em <strong>Salvar valores digitados</strong> para gravar.`);
    }
    (dre.avisos || []).forEach((a) => notas.push(`<span class="text-warning"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</span>`));
    $("#notas-dre").html(notas.map((n) => `<div class="grid-subtitulo">${n}</div>`).join(""));
    $("#legenda-dre").html(`<strong>${escapar(dre.modelo.nome)}</strong> · ${rotuloMes(dre.periodos[0])}${dre.periodos.length > 1 ? ` a ${rotuloMes(dre.periodos[dre.periodos.length - 1])}` : ""} · ${$("#regime option:selected").text()}`);
}

// ---------------------------------------------------------------------------------------------------------------
// Ações

function validar() {
    const f = lerFiltros();
    const faltando = [];
    if (!f.modelo) faltando.push(["Modelo de DRE", "#modelo"]);
    if (!f.de) faltando.push(["Mês inicial (De)", "#de"]);
    if (!f.ate) faltando.push(["Mês final (Até)", "#ate"]);
    if (f.de && f.ate && f.de > f.ate) faltando.push(["O mês inicial deve ser anterior ao final", "#de"]);
    if (!faltando.length) return true;
    Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map(([t]) => `<li>${t}</li>`).join("")}</ul>` })
        .then(() => (faltando[0][1] === "#modelo" ? $("#modelo").select2("open") : $(faltando[0][1]).trigger("focus")));
    return false;
}

async function gerar() {
    if (gerando || !validar()) return;
    if (digitados.size && !(await confirmarDescartar())) return;
    gerando = true;
    guardarFiltros();
    descreverFiltros();
    const $botao = $("#btn-gerar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gerando...');
    $("#tabela-dre-body").html('<tr><td class="text-center text-muted py-4"><span class="spinner-border spinner-border-sm mr-2"></span>Apurando o DRE...</td></tr>');
    const f = lerFiltros();
    const resp = await api_requisicao("GET", `/dre_modelo/${f.modelo}/apurar?${new URLSearchParams(parametros(f))}`);
    gerando = false;
    $botao.prop("disabled", false).html('<i class="fas fa-play mr-1"></i> Gerar DRE');
    if (!resp.ok) {
        $("#tabela-dre-body").html('<tr><td class="text-center text-muted py-4">Não foi possível apurar o DRE.</td></tr>');
        avisarErroApi(resp, "Não foi possível gerar o DRE");
        return;
    }
    dre = resp.dados;
    prepararVariaveis();
    digitados = new Map();
    $("#btn-salvar-valores").addClass("d-none");
    desenhar();
}

function confirmarDescartar() {
    return Swal.fire({
        icon: "question", title: "Descartar valores digitados?", text: "Há valores digitados que não foram salvos.",
        showCancelButton: true, confirmButtonText: "Descartar", cancelButtonText: "Voltar",
    }).then((r) => r.isConfirmed);
}

async function salvarValores() {
    if (salvandoValores || !dre || !digitados.size) return;
    const invalidos = [...digitados.values()].filter((v) => Number.isNaN(v));
    if (invalidos.length) {
        Swal.fire({ icon: "warning", title: "Revise os valores", text: "Há valores digitados que não são números (use, por exemplo, 1.234,56)." });
        return;
    }
    salvandoValores = true;
    const $b = $("#btn-salvar-valores").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const valores = [...digitados.entries()].map(([chave, valor]) => {
        const [variavel_id, periodo] = chave.split("|");
        return { variavel_id: Number(variavel_id), periodo, valor };
    });
    const resp = await api_requisicao("PUT", `/dre_modelo/${dre.modelo.codigo}/valores`, { filial: dre.filtros.filial || 0, valores });
    salvandoValores = false;
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar valores digitados');
    if (!resp.ok) {
        avisarErroApi(resp, "Não foi possível salvar os valores");
        return;
    }
    digitados = new Map();
    $b.addClass("d-none");
    toastr["success"](resp.dados.message || "Valores gravados.", "Sucesso");
}

function aoDigitar(input) {
    const variavel = Number(input.dataset.variavel);
    const periodo = input.dataset.periodo;
    const valor = lerNumero(input.value);
    $(input).toggleClass("is-invalid", Number.isNaN(valor));
    digitados.set(`${variavel}|${periodo}`, valor);
    // A mesma variável pode estar em mais de um bloco
    dre.linhas.filter((l) => temVariaveis(l) && l.variaveis.some((v) => v.editavel && Number(v.codigo) === variavel)).forEach((l) => {
        l.variaveis.filter((v) => Number(v.codigo) === variavel).forEach((v) => { v.valores[periodo] = Number.isNaN(valor) ? 0 : valor; });
        l.brutos[periodo] = brutoDoBloco(l, periodo);
    });
    $("#btn-salvar-valores").removeClass("d-none");
    atualizarValores();
}

const AVISO_MISTO = "as variáveis e a fórmula do bloco não têm títulos, por isso o total aqui é diferente do valor da linha.";
const AVISO_RATEIO = "Títulos com rateio aparecem nas telas de contas pelo plano do próprio título.";

/** Títulos de contas a pagar/receber que compõem a linha (no período inteiro ou num mês). */
function abrirTitulos(ordem, periodo, plano) {
    const linha = dre.linhas.find((l) => l.ordem === Number(ordem));
    if (!linha) return;
    const f = lerFiltros();
    const params = new URLSearchParams({ ...parametros(f), bloco: ordem, ...(periodo ? { periodo } : {}), ...(plano ? { plano } : {}) });
    const acharConta = (nos) => { for (const n of nos || []) { if (n.codigo === Number(plano)) return n; const f2 = acharConta(n.filhos); if (f2) return f2; } return null; };
    const conta = plano ? acharConta(linha.arvore) : null;
    const quando = periodo ? rotuloMes(periodo) : `${rotuloMes(dre.periodos[0])}${dre.periodos.length > 1 ? ` a ${rotuloMes(dre.periodos[dre.periodos.length - 1])}` : ""}`;
    let ultimo = null;
    const { $m } = listaPaginada({
        titulo: conta ? `Títulos de "${escapar(conta.cod_contabil)} - ${escapar(conta.nome)}"` : `Títulos de "${escapar(linha.nome)}"`,
        subtitulo: `${conta ? `Linha ${escapar(linha.nome)} · ` : ""}${quando} · ${escapar($("#regime option:selected").text())} · receitas positivas, despesas negativas${linha.tipo === "misto" && !conta ? `. Só os títulos das contas: ${AVISO_MISTO}` : ""}`,
        url: `/dre_modelo/${dre.modelo.codigo}/titulos?${params}`,
        vazio: "Nenhum título nesta linha com os filtros do DRE.",
        cabecalho: [["Título"], ["Cliente / fornecedor e plano"], ["Vencimento"], ["Pagamento"], ["Valor", true], ["Pago", true], ["No DRE", true]],
        resumo: (d) => {
            ultimo = d;
            return `${Number(d.total).toLocaleString("pt-BR")} título(s) · total no DRE ${moeda(d.soma)}<div class="d-xl-none">${AVISO_RATEIO}</div>`;
        },
        desenhar: (t) => `<tr>
            <td class="tit-codigo"><span class="badge ${t.origem === "R" ? "badge-success" : "badge-warning"}">${t.origem === "R" ? "Receber" : "Pagar"}</span> <span class="grid-numero">${t.codigo}</span>
                <div class="grid-subtitulo">${escapar(t.documento)}${t.parcela ? ` · parc. ${escapar(t.parcela)}` : ""} · emp. ${t.filial}${t.rateio ? " · rateio" : ""}</div></td>
            <td class="tit-pessoa"><div class="tit-nome">${escapar(t.pessoa) || "—"}</div><div class="grid-subtitulo tit-plano">${escapar(t.plano)}</div></td>
            <td data-rotulo="Vencimento">${dataBr(t.vencimento) || "—"}<div class="grid-subtitulo">comp. ${escapar(t.competencia) || "—"}</div></td>
            <td data-rotulo="Pagamento">${dataBr(t.data_pagamento) || "—"}</td>
            <td class="text-right" data-rotulo="Valor">${moeda(t.valor)}</td>
            <td class="text-right" data-rotulo="Pago">${t.valor_pago ? moeda(t.valor_pago) : "—"}${t.juros ? `<div class="grid-subtitulo">juros ${moeda(t.juros)}</div>` : ""}${t.desconto ? `<div class="grid-subtitulo">desc. ${moeda(t.desconto)}</div>` : ""}</td>
            <td class="tit-dre text-right${t.considerado < 0 ? " text-danger" : ""}" data-rotulo="No DRE">${moeda(t.considerado)}</td>
        </tr>`,
    });
    // No celular e no tablet, cada título vira um cartão (CSS em app/Views/financial/dre/index.php)
    $m.addClass("dre-titulos");
    // Atalhos: Contas a receber / Pagamentos já filtrados pelas contas da linha, pelo período e pela empresa
    $m.find(".modal-footer").prepend(`
        <span class="grid-subtitulo mr-auto d-none d-xl-inline">${AVISO_RATEIO}</span>
        <button type="button" class="btn btn-outline-secondary ac-abrir" data-tela="recebimentos" aria-label="Abrir em Contas a receber"><i class="fas fa-hand-holding-usd mr-1"></i> <span class="d-none d-md-inline">Abrir em </span>Contas a receber</button>
        <button type="button" class="btn btn-outline-secondary ac-abrir" data-tela="pagamentos" aria-label="Abrir em Pagamentos"><i class="fas fa-file-invoice-dollar mr-1"></i> <span class="d-none d-md-inline">Abrir em </span>Pagamentos</button>
        <div class="btn-group dropup tn-exportar">
            <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-file-export mr-1"></i> Exportar</button>
            <div class="dropdown-menu dropdown-menu-right">
                <h6 class="dropdown-header">Todos os títulos desta lista</h6>
                <a class="dropdown-item ac-exportar-titulos" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                <a class="dropdown-item ac-exportar-titulos" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                <a class="dropdown-item ac-exportar-titulos" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
            </div>
        </div>`);
    // Exportação no servidor com todos os títulos da linha/conta (não só a página da janela), nos filtros do DRE
    $m.on("click", ".ac-exportar-titulos", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const url = `${window.base_url || ""}/financial/dre/exportar/titulos/${formato}?${new URLSearchParams({ modelo: dre.modelo.codigo, ...Object.fromEntries(params) })}`;
        abrirExportacao({ url, formato, total: ultimo ? Number(ultimo.total) : 0, titulo: conta ? `Títulos de ${conta.cod_contabil} - ${conta.nome}` : `Títulos de ${linha.nome}` });
    });
    $m.on("click", ".ac-abrir", function () {
        if (!ultimo) return;
        const de = `${(periodo || dre.periodos[0])}-01`;
        const fim = periodo || dre.periodos[dre.periodos.length - 1];
        const ate = `${fim}-${String(new Date(Number(fim.slice(0, 4)), Number(fim.slice(5, 7)), 0).getDate()).padStart(2, "0")}`;
        const campoData = { competencia: "competencia", pagamento: "data_pagamento", vencimento: "vencimento" }[dre.filtros.regime];
        const rotulos = Object.fromEntries(ultimo.planos_todos.map((p) => [String(p.codigo), p.rotulo]));
        const itens = [
            { campo: "plano_financeiro", operador: "em", valor: Object.keys(rotulos), rotulos },
            { campo: campoData, operador: "entre", valor: [de, ate] },
        ];
        const empresas = (dre.filtros.empresas || []).map(String);
        if (empresas.length) {
            itens.push({ campo: "filial", operador: "em", valor: empresas, rotulos: Object.fromEntries(empresas.map((c) => [c, $(`#filial option[value="${c}"]`).text() || c])) });
        }
        const condicao = { op: "E", itens };
        const situacao = { todos: "todos", pagos: $(this).data("tela") === "recebimentos" ? "recebidos" : "pagos", abertos: "pendentes" }[dre.filtros.situacao];
        if ($(this).data("tela") === "recebimentos") {
            abrirTelaFiltrada({ chave: "recebimentos", rota: "financial/receipts", condicao, filtros: { situacao, texto: "", filial: "", tipo_data: "vencimento", data_inicial: "", data_final: "", agrupamento: "gerado" } });
        } else {
            abrirTelaFiltrada({ chave: "pagamentos", rota: "financial/payments", condicao, filtros: { texto: "", situacao, aprovado: "", filial: "", data_inicial: "", data_final: "" } });
        }
    });
}

function exportar(formato) {
    if (!validar()) return;
    const f = lerFiltros();
    guardarFiltros();
    if (digitados.size) toastr["warning"]("A exportação usa os valores já salvos; salve os valores digitados antes para incluí-los.");
    const url = `${window.base_url || ""}/financial/dre/exportar/${formato}?${new URLSearchParams({ modelo: f.modelo, ...parametros(f) })}`;
    abrirExportacao({ url, formato, total: 1, titulo: "DRE Gerencial" });
}

$(async function () {
    await carregarOpcoes();
    restaurarFiltros();
    ajustarSituacao();
    descreverFiltros();

    $("#btn-gerar").on("click", gerar);
    $("#regime").on("change", () => { ajustarSituacao(); descreverFiltros(); });
    $("#filtros-dre, #opcoes-cmv").on("change", "select, input", descreverFiltros);
    // Modelo escolhido pelo usuário: filtros padrão dele; mexer no filtro tira o selo "do modelo"
    $("#modelo").on("select2:select", () => aplicarFiltrosDoModelo($("#modelo").val()));
    $("#filial, #projeto, #centro_custo").on("select2:select select2:unselect select2:clear", function () {
        $(`.selo-modelo[data-campo="${this.id}"]`).addClass("d-none");
    });
    // Contas zeradas: com o DRE já na tela, gera de novo na hora
    $("#exibir_zeradas").on("change", () => { if (dre && validar()) gerar(); });
    $("#btnLimparFiltros").on("click", () => {
        aplicarPadrao();
        ajustarSituacao();
        try { sessionStorage.removeItem(CHAVE_FILTROS); } catch (e) { /* sem armazenamento */ }
        descreverFiltros();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $("#btn-salvar-valores").on("click", salvarValores);
    $("#tabela-dre-body").on("input", ".variavel-input", function () { aoDigitar(this); });
    $("#tabela-dre-body").on("blur", ".variavel-input", function () {
        const v = lerNumero(this.value);
        if (!Number.isNaN(v)) this.value = formatar(v);
    });
    $("#tabela-dre-body").on("click", ".linha-titulos", function () { abrirTitulos($(this).data("ordem")); });
    $("#tabela-dre-body").on("keydown", ".linha-titulos", function (e) { if (e.key === "Enter") abrirTitulos($(this).data("ordem")); });
    $("#tabela-dre-body").on("click", ".celula-titulos", function () { abrirTitulos($(this).data("ordem"), $(this).data("periodo")); });
    // Árvore das contas: a seta abre/fecha; o nome ou o valor da conta abre os títulos dela
    $("#tabela-dre-body").on("click", ".btn-arvore", function (e) {
        e.stopPropagation();
        const no = String($(this).data("no"));
        if (abertos.has(no)) abertos.delete(no); else abertos.add(no);
        aplicarArvore();
    });
    $("#tabela-dre-body").on("click", ".conta-titulos", function () { abrirTitulos($(this).data("ordem"), null, $(this).data("plano")); });
    $("#tabela-dre-body").on("keydown", ".conta-titulos", function (e) { if (e.key === "Enter") abrirTitulos($(this).data("ordem"), null, $(this).data("plano")); });
    $("#tabela-dre-body").on("click", ".celula-conta", function () { abrirTitulos($(this).data("ordem"), $(this).data("periodo"), $(this).data("plano")); });
    $("#btn-expandir-contas").on("click", () => { if (dre) { abrirArvore(true); aplicarArvore(); } });
    $("#btn-recolher-contas").on("click", () => { if (dre) { abertos = new Set(); aplicarArvore(); } });
    $(window).on("beforeunload", (e) => {
        if (!digitados.size) return undefined;
        e.preventDefault();
        return "";
    });
    if ($("#modelo").val()) gerar();
});
