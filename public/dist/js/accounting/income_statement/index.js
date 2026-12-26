import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Contábil > DRE contábil (GET /contabil_dre, permissão 167.05; só leitura). Receitas positivas e despesas entre
 * parênteses, com o mesmo período do ano anterior e a variação. O clique numa linha abre as contas dela; o clique numa
 * conta abre o razão no período (166.01). As contas de resultado fora das linhas aparecem num aviso.
 */

const CHAVE_FILTROS = "contabil_dre_filtros";
const CAMPOS = ["filial", "periodo", "competencia", "exercicio", "comparar", "contas"];
let opcoes = {};
let ultimo = null;
const abertas = new Set(); // linhas com as contas à mostra

const moeda = (v) => Math.abs(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const valor = (v) => {
    const n = Number(v) || 0;
    if (!n) return '<span class="text-muted">—</span>';
    return n < 0 ? `<span class="text-danger">(${moeda(n)})</span>` : moeda(n);
};
const variacao = (v) => (v === null ? '<span class="text-muted">—</span>' : `${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`);
const comparar = () => $("#filtro_comparar").val() !== "N";
const anual = () => $("#filtro_periodo").val() === "anual";

function lerFiltros() {
    const competencia = $("#filtro_competencia").val() || "";
    return {
        filial: $("#filtro_filial").val() || "",
        periodo: $("#filtro_periodo").val(),
        exercicio: anual() ? String($("#filtro_exercicio").val() || "") : competencia.slice(0, 4),
        mes: anual() ? "12" : String(Number(competencia.slice(5, 7)) || ""),
    };
}

function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}$/.test(f.exercicio)) lista.push(anual() ? "Informe o ano." : "Informe o mês.");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(Object.fromEntries(CAMPOS.map((c) => [c, $(`#filtro_${c}`).val() || ""]))));
}

function mostrarPeriodo() {
    $("#grupo_competencia").toggleClass("d-none", anual());
    $("#grupo_exercicio").toggleClass("d-none", !anual());
    $("#rotulo_competencia").text($("#filtro_periodo").val() === "mes" ? "Mês" : "Até o mês");
}

const alerta = (html) => $("#alerta_dre").toggleClass("d-none", !html).html(html || "");

// No celular o ano anterior vai embaixo do valor
const celulas = (x) => `<td class="text-right grid-numero text-nowrap">${valor(x.valor)}${comparar() ? `<div class="grid-subtitulo d-sm-none">${valor(x.anterior)}</div>` : ""}</td>
    ${comparar() ? `<td class="text-right grid-numero text-nowrap d-none d-sm-table-cell">${valor(x.anterior)}</td>
    <td class="text-right grid-numero text-nowrap d-none d-md-table-cell">${variacao(x.variacao)}</td>` : ""}`;

function linhaHtml(l) {
    if (l.tipo === "SUBTOTAL") return `<tr class="font-weight-bold table-active" data-linha="${l.id}"><td class="text-wrap">${escapar(l.nome)}</td>${celulas(l)}</tr>`;
    const aberta = abertas.has(l.id);
    const tem = l.contas.length > 0;
    const seta = tem ? `<i class="fas fa-chevron-${aberta ? "down" : "right"} fa-fw text-muted mr-1" aria-hidden="true"></i>` : '<i class="fas fa-fw mr-1" aria-hidden="true"></i>';
    const acao = tem ? `class="linha-dre" style="cursor: pointer" tabindex="0" role="button" aria-expanded="${aberta}" title="Ver as contas da linha"` : "";
    const contas = aberta ? l.contas.map((c) => `<tr class="conta-dre" style="cursor: pointer" tabindex="0" data-conta="${escapar(c.conta)}" title="Ver o razão da conta no período">
        <td class="text-wrap"><div class="pl-4"><div>${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar(c.cod_contabil)}</div></div></td>${celulas(c)}</tr>`).join("") : "";
    return `<tr data-linha="${l.id}" ${acao}><td class="text-wrap">${seta}${escapar(l.nome)}</td>${celulas(l)}</tr>${contas}`;
}

function desenhar() {
    const d = ultimo;
    if (!d) {
        $("#dre").html('<p class="text-muted mb-0">—</p>');
        $("#resumo_filtros").text("");
        return;
    }
    const marca = (c) => `${escapar(c.texto)}${c.provisorio ? '<br><span class="badge badge-warning">Provisório</span>' : ""}`;
    $("#resumo_filtros").html([escapar($("#filtro_filial option:selected").text()), escapar(d.periodo_texto.toLowerCase()), escapar(d.atual.texto)].join(" · "));
    if (d.sem_linhas) {
        $("#dre").html(`<p class="mb-2">O DRE ainda não tem linhas. Comece pelo modelo pronto e ligue as contas do plano a cada linha.</p>
            <button type="button" class="btn btn-primary btn-configurar"><i class="fas fa-stream mr-1"></i> Configurar as linhas</button>`);
    } else {
        $("#dre").html(`<table class="table grid-padrao w-100 mb-0"><thead><tr><th>Linha</th>
            <th class="text-right text-nowrap">${marca(d.atual)}${comparar() ? `<div class="font-weight-normal d-sm-none">${marca(d.anterior)}</div>` : ""}</th>
            ${comparar() ? `<th class="text-right text-nowrap d-none d-sm-table-cell">${marca(d.anterior)}</th><th class="text-right d-none d-md-table-cell">Variação</th>` : ""}
            </tr></thead><tbody>${d.linhas.map(linhaHtml).join("")}</tbody></table>`);
    }
    avisos(d);
}

function avisos(d) {
    const lista = [];
    if (d.sem_contas) lista.push("Nenhuma linha tem contas. Ligue as contas do plano em <strong>Configurar as linhas</strong>.");
    if (d.fora.length && !d.sem_linhas) {
        const mostrar = d.fora.slice(0, 10).map((c) => `${escapar(c.cod_contabil)} ${escapar(c.nome)}: ${valor(c.valor || c.anterior)} (${escapar(c.motivo)})`);
        lista.push(`<strong>O resultado não inclui ${d.fora.length === 1 ? "1 conta" : `${d.fora.length} contas`} com valor</strong>, no total de ${valor(d.totais.fora.valor)} no período. ${mostrar.join("; ")}${d.fora.length > 10 ? "; e outras" : ""}.`);
    }
    const colunas = comparar() ? [d.atual, d.anterior] : [d.atual];
    const provisorias = colunas.filter((c) => c.provisorio).map((c) => escapar(c.texto));
    if (provisorias.length) lista.push(`Provisório: há competência aberta em ${provisorias.join(" e em ")}, e os valores podem mudar.`);
    alerta(lista.join("<br>"));
}

async function consultar(caminho, params = {}) {
    try {
        const resposta = await fetch(`${api_url}${caminho}?${new URLSearchParams(params)}`, { headers });
        return { ok: resposta.ok, status: resposta.status, dados: await resposta.json().catch(() => null) };
    } catch (e) {
        return { ok: false, status: 0, dados: null };
    }
}

function textoErro(r, padrao) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || padrao;
    return r.status === 403 ? texto : escapar(texto); // o 403 da API traz o caminho da permissão em HTML
}

/** "Contas: mostrar" abre todas as linhas; "ocultar" fecha. */
function aplicarContas() {
    abertas.clear();
    if ($("#filtro_contas").val() === "S" && ultimo) ultimo.linhas.forEach((l) => abertas.add(l.id));
}

async function recarregar() {
    mostrarPeriodo();
    salvarFiltros();
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        ultimo = null;
        desenhar();
        alerta(`<strong>Para ver o DRE:</strong> ${faltando.map(escapar).join(" ")}`);
        return;
    }
    $("#dre").css("opacity", 0.5);
    const r = await consultar("/contabil_dre", filtros);
    // Filtros trocados no meio da consulta: vale a resposta da consulta seguinte
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    $("#dre").css("opacity", "");
    ultimo = r.ok ? r.dados : null;
    if ($("#filtro_contas").val() === "S") aplicarContas();
    desenhar();
    if (!ultimo) alerta(textoErro(r, "Não foi possível montar o DRE agora. Tente novamente."));
}

function abrirRazao(codigo) {
    const aviso = avisoPermissao("razao");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const conta = ultimo.linhas.flatMap((l) => l.contas).find((c) => String(c.conta) === String(codigo));
    if (!conta) return;
    const dois = (n) => String(n).padStart(2, "0");
    const ultimoDia = new Date(ultimo.exercicio, ultimo.ate, 0).getDate();
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(ultimo.empresa.filial), periodo: "datas", competencia: "",
        data_inicial: `${ultimo.exercicio}-${dois(ultimo.de)}-01`, data_final: `${ultimo.exercicio}-${dois(ultimo.ate)}-${dois(ultimoDia)}`,
        conta: { codigo: Number(conta.conta), texto: `${conta.cod_contabil} - ${conta.nome}` },
        contrapartidas: "N", ordem: "contabil", texto: "",
    }));
    location.href = `${window.base_url}/accounting/ledger`;
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length || !ultimo || ultimo.sem_linhas) {
        const textos = faltando.length ? faltando : ["Não há DRE para exportar: configure as linhas primeiro."];
        Swal.fire({ icon: "warning", title: "Revise antes de exportar", html: textos.map(escapar).join("<br>") });
        return;
    }
    abrirExportacao({
        url: `${window.base_url}/accounting/income_statement/exportar/${formato}?${new URLSearchParams({ ...f, comparar: comparar() ? "S" : "N", contas: $("#filtro_contas").val() })}`,
        formato, total: ultimo.linhas.length, titulo: "DRE contábil",
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_periodo").val("acumulado");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_exercicio").val(String(opcoes.competencia_inicial || opcoes.hoje || "").slice(0, 4));
    $("#filtro_comparar").val("S");
    $("#filtro_contas").val("N");
    abertas.clear();
}

function restaurar() {
    let salvo = null;
    try { salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { salvo = null; }
    if (!salvo) return;
    ["filial", "periodo", "comparar", "contas"].forEach((c) => {
        if ($(`#filtro_${c} option`).toArray().some((o) => o.value === String(salvo[c]))) $(`#filtro_${c}`).val(String(salvo[c]));
    });
    if (/^\d{4}-\d{2}$/.test(salvo.competencia || "")) $("#filtro_competencia").val(salvo.competencia);
    if (/^\d{4}$/.test(salvo.exercicio || "")) $("#filtro_exercicio").val(salvo.exercicio);
}

$(async function () {
    const r = await consultar("/contabil_dre/opcoes");
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return;
    }
    opcoes = r.dados;
    $("#filtro_filial").html(`<option value="">Selecione</option>${(opcoes.empresas || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("")}`);
    padrao();
    restaurar();

    $("#filtro_filial, #filtro_periodo, #filtro_competencia, #filtro_exercicio").on("change", recarregar);
    $("#filtro_comparar").on("change", () => { salvarFiltros(); desenhar(); });
    $("#filtro_contas").on("change", () => { salvarFiltros(); aplicarContas(); desenhar(); });
    $("#btnLimparFiltros").on("click", () => { padrao(); recarregar(); });
    $(".btn-exportar").on("click", function (e) { e.preventDefault(); exportar($(this).data("formato")); });
    const alternar = (tr) => {
        const id = Number($(tr).data("linha"));
        if (!abertas.delete(id)) abertas.add(id);
        desenhar();
        $(`#dre tr[data-linha="${id}"]`).trigger("focus");
    };
    $("#dre").on("click", ".linha-dre", function () { alternar(this); })
        .on("click", ".conta-dre", function () { abrirRazao($(this).attr("data-conta")); })
        .on("click", ".btn-configurar", () => $('.tela-acoes a[href*="income_statement_lines"]')[0].click())
        .on("keydown", ".linha-dre, .conta-dre", function (e) {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            if ($(this).hasClass("conta-dre")) abrirRazao($(this).attr("data-conta"));
            else alternar(this);
        });
    recarregar();
});
