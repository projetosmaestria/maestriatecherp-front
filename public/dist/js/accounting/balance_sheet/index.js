import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, janela } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Contábil > Balanço patrimonial (GET /contabil_balanco, permissão 167.04; só leitura). Ativo de um lado, passivo e
 * patrimônio líquido do outro, cada conta com o saldo no fim do mês e no fim do exercício anterior. O clique numa conta
 * analítica abre o razão dela no ano (166.01). "Conferir o plano" lista as contas que parecem mal classificadas.
 */

const CHAVE_FILTROS = "contabil_balanco_filtros";
const NIVEL_PADRAO = "3";
let opcoes = {};
let ultimo = null;

const moeda = (v) => Math.abs(Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Saldo contrário ao da seção (conta redutora, prejuízo) entre parênteses, como nos demonstrativos. */
const valor = (v) => {
    const n = Number(v) || 0;
    if (!n) return '<span class="text-muted">—</span>';
    return n < 0 ? `<span class="text-danger">(${moeda(n)})</span>` : moeda(n);
};

function lerFiltros() {
    const competencia = $("#filtro_competencia").val() || "";
    return {
        filial: $("#filtro_filial").val() || "",
        exercicio: competencia.slice(0, 4),
        mes: competencia ? String(Number(competencia.slice(5, 7))) : "",
        nivel: $("#filtro_nivel").val() || "0",
        zeradas: $("#filtro_zeradas").val() === "S" ? "S" : "N",
    };
}

function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}$/.test(f.exercicio)) lista.push("Informe o mês da posição.");
    return lista;
}

function salvarFiltros() {
    const salvo = {};
    ["filial", "competencia", "nivel", "comparar", "zeradas"].forEach((c) => { salvo[c] = $(`#filtro_${c}`).val() || ""; });
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(salvo));
}

function alerta(html) {
    $("#alerta_balanco").toggleClass("d-none", !html).html(html || "");
}

const comparar = () => $("#filtro_comparar").val() !== "N";

function linhaConta(c) {
    const nome = `${escapar(c.nome)}${c.ativa ? "" : ' <span class="badge badge-secondary">inativa</span>'}`;
    const estreita = window.matchMedia("(max-width: 575.98px)").matches;
    const recuo = Math.min(Number(c.nivel) || 0, 8) * (estreita ? 6 : 14);
    const acao = c.sintetica ? 'class="font-weight-bold"' : `class="conta-analitica" style="cursor: pointer" tabindex="0" data-conta="${escapar(c.conta)}" title="Ver o razão da conta no ano"`;
    return `<tr ${acao}>
        <td class="text-wrap"><div style="padding-left: ${recuo}px">${c.sintetica ? `<div class="grid-titulo">${nome}</div>` : `<div>${nome}</div>`}<div class="grid-subtitulo">${escapar(c.cod_contabil)}</div></div></td>
        ${celulas(c)}
    </tr>`;
}

// No celular a coluna do exercício anterior não cabe: o valor vai embaixo do saldo
const celulas = (x) => `<td class="text-right grid-numero text-nowrap">${valor(x.saldo)}${comparar() ? `<div class="grid-subtitulo d-sm-none">${valor(x.anterior)}</div>` : ""}</td>
    ${comparar() ? `<td class="text-right grid-numero text-nowrap d-none d-sm-table-cell">${valor(x.anterior)}</td>` : ""}`;
const linhaTotal = (nome, x) => `<tr class="font-weight-bold table-active"><td class="text-wrap">${escapar(nome)}</td>${celulas(x)}</tr>`;

function tabelaSecao(s, d, extra = "") {
    const data = (c) => `${escapar(c.data)}${c.provisorio ? '<br><span class="badge badge-warning">Provisório</span>' : ""}`;
    const coluna = (c, classe, extra = "") => `<th class="text-right text-nowrap ${classe}" style="width: 9.5rem">${data(c)}${extra}</th>`;
    const anterior = comparar() ? `<div class="font-weight-normal d-sm-none">${data(d.anterior)}</div>` : "";
    const resultado = (s.resultado || []).map((r) => `<tr><td class="text-wrap"><em>${escapar(r.nome)}</em></td>${celulas(r)}</tr>`).join("");
    const vazia = !s.linhas.length && !resultado ? `<tr><td colspan="3" class="text-muted">Nenhuma conta com saldo.</td></tr>` : "";
    return `<table class="table grid-padrao w-100 mb-3" data-secao="${s.tipo}">
        <thead><tr><th>${escapar(s.nome)}</th>${coluna(d.atual, "", anterior)}${comparar() ? coluna(d.anterior, "d-none d-sm-table-cell") : ""}</tr></thead>
        <tbody>${s.linhas.map(linhaConta).join("")}${resultado}${vazia}${linhaTotal(`Total: ${s.nome}`, s)}${extra}</tbody>
    </table>`;
}

function desenhar() {
    const d = ultimo;
    if (!d) {
        $("#lado_ativo, #lado_passivo").html('<p class="text-muted p-3 mb-0">—</p>');
        $("#total_conferencia").addClass("d-none");
        $("#resumo_filtros").text("");
        return;
    }
    const [ativo, passivo, pl] = d.secoes;
    const t = d.totais;
    $("#lado_ativo").html(tabelaSecao(ativo, d));
    $("#lado_passivo").html(tabelaSecao(passivo, d) + tabelaSecao(pl, d,
        linhaTotal("Total do passivo e do patrimônio líquido", { saldo: t.saldo.passivo_pl, anterior: t.anterior.passivo_pl })));
    $("#total_conferencia").toggleClass("d-none", !d.conferencia.total).text(d.conferencia.total);
    $("#resumo_filtros").html([
        `<strong>${d.total}</strong> ${d.total === 1 ? "conta" : "contas"}`, escapar($("#filtro_filial option:selected").text()),
        `posição em ${escapar(d.atual.data)}`, escapar(d.filtros.nivel_texto.toLowerCase()),
    ].join(" · "));
    avisos(d);
}

function avisos(d) {
    const lista = [];
    const colunas = [[d.atual, d.totais.saldo]];
    if (comparar()) colunas.push([d.anterior, d.totais.anterior]);
    const abertas = colunas.filter(([c]) => c.provisorio).map(([c]) => escapar(c.data));
    let fora = false;
    colunas.forEach(([c, t]) => {
        if (t.confere) return;
        const partes = [];
        if (t.fora) { fora = true; partes.push(`${moeda(t.fora)} de lançamentos em contas que não entram no balanço`); }
        if (t.sem_explicacao) partes.push(`${moeda(t.sem_explicacao)} de lotes em que o débito e o crédito não batem, ou de saldo encerrado diferente dos lançamentos`);
        lista.push(`<strong>O balanço de ${escapar(c.data)} não fecha</strong>: diferença de ${moeda(t.diferenca)} entre o ativo e o passivo com o patrimônio líquido (${partes.join("; ")}).`);
    });
    if (fora) {
        lista.push(`Contas que não entram no balanço: ${d.fora.map((c) => `${escapar([c.cod_contabil, c.nome].filter(Boolean).join(" ") || `reduzido ${c.conta}`)} (${escapar(c.motivo)})`).join(", ")}.`);
    }
    if (lista.length && d.conferencia.total) lista.push('Veja também as contas que parecem mal classificadas em <a href="#" class="alert-link abrir-conferencia">Conferir o plano</a>.');
    if (abertas.length) lista.push(`Provisório: a competência de ${abertas.join(" e de ")} não está encerrada, e os valores podem mudar.`);
    alerta(lista.join("<br>"));
}

const MOTIVOS = {
    tipo: "Conta sem tipo",
    patrimonio: "Patrimônio líquido com outro tipo",
    resultado: "Grupo de resultado com tipo de balanço",
    grupo: "Tipo diferente do grupo",
    natureza: "Natureza diferente do tipo",
};

/** Contas que parecem mal classificadas: primeiro as que têm lançamento ou saldo na empresa. */
function abrirConferencia() {
    if (!ultimo) return;
    const c = ultimo.conferencia;
    const semPermissao = avisoPermissao("plano");
    const item = (x) => `<li class="list-group-item py-2">
        <strong>${escapar(x.cod_contabil)} ${escapar(x.nome)}</strong>${x.com_saldo ? ' <span class="badge badge-info">com movimento</span>' : ""}
        <div class="small text-muted">${escapar(x.texto)}</div>
    </li>`;
    const grupos = Object.keys(MOTIVOS).map((m) => [m, c.itens.filter((x) => x.motivo === m).sort((a, b) => Number(b.com_saldo) - Number(a.com_saldo))])
        .filter(([, itens]) => itens.length)
        .map(([m, itens]) => `<h6 class="mt-3">${MOTIVOS[m]} (${itens.length})</h6><ul class="list-group">${itens.map(item).join("")}</ul>`).join("");
    const plano = semPermissao
        ? `<a href="#" class="btn btn-sm btn-outline-secondary" data-sem-permissao="${escapar(semPermissao)}">Abrir o plano contábil</a>`
        : `<a href="${window.base_url}/accounting/accounting_plan" class="btn btn-sm btn-outline-secondary">Abrir o plano contábil</a>`;
    janela("Conferência do plano contábil", "", "modal-lg").find(".modal-body").html(c.total
        ? `<p>Estas contas <strong>parecem</strong> mal classificadas e podem aparecer no lugar errado do balanço. Confira com o contador antes de mudar. O tipo e a natureza são alterados no plano contábil.</p>${plano}${grupos}`
        : '<p class="mb-0"><i class="fas fa-check text-success mr-1"></i>Nenhuma conta com sinal de classificação errada.</p>');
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
    // 403 vem da API com o caminho da permissão em HTML; os demais como texto
    return r.status === 403 ? texto : escapar(texto);
}

async function recarregar() {
    salvarFiltros();
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        ultimo = null;
        desenhar();
        alerta(`<strong>Para ver o balanço:</strong> ${faltando.map(escapar).join(" ")}`);
        return;
    }
    $("#balanco").css("opacity", 0.5);
    const r = await consultar("/contabil_balanco", filtros);
    // Filtros trocados no meio da consulta: a resposta que vale é a da consulta seguinte
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    $("#balanco").css("opacity", "");
    ultimo = r.ok ? r.dados : null;
    desenhar();
    if (!ultimo) alerta(textoErro(r, "Não foi possível montar o balanço agora. Tente novamente."));
}

/** Abre o Relatório razão da conta, de janeiro até o fim do mês da posição. */
function abrirRazao(codigo) {
    const aviso = avisoPermissao("razao");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const conta = ultimo.secoes.flatMap((s) => s.linhas).find((c) => String(c.conta) === String(codigo));
    if (!conta) return;
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(ultimo.empresa.filial), periodo: "datas", competencia: "",
        data_inicial: `${ultimo.exercicio}-01-01`, data_final: ultimo.atual.data.split("/").reverse().join("-"),
        conta: { codigo: Number(conta.conta), texto: `${conta.cod_contabil} - ${conta.nome}` },
        contrapartidas: "N", ordem: "contabil", texto: "",
    }));
    location.href = `${window.base_url}/accounting/ledger`;
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: faltando.map(escapar).join("<br>") });
        return;
    }
    abrirExportacao({
        url: `${window.base_url}/accounting/balance_sheet/exportar/${formato}?${new URLSearchParams({ ...f, comparar: comparar() ? "S" : "N" })}`,
        formato, total: ultimo ? ultimo.total : 0, titulo: "Balanço patrimonial",
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_nivel").val(opcoes.niveis.some((n) => String(n.valor) === NIVEL_PADRAO) ? NIVEL_PADRAO : "0");
    $("#filtro_comparar").val("S");
    $("#filtro_zeradas").val("N");
}

function restaurar() {
    let salvo = null;
    try { salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { salvo = null; }
    if (!salvo) return;
    ["filial", "nivel", "comparar", "zeradas"].forEach((c) => {
        const existe = $(`#filtro_${c} option`).toArray().some((o) => o.value === String(salvo[c]));
        if (existe) $(`#filtro_${c}`).val(String(salvo[c]));
    });
    if (/^\d{4}-\d{2}$/.test(salvo.competencia || "")) $("#filtro_competencia").val(salvo.competencia);
}

$(async function () {
    const r = await consultar("/contabil_balanco/opcoes");
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return;
    }
    opcoes = r.dados;
    const lista = (itens) => itens.map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");
    $("#filtro_filial").html(`<option value="">Selecione</option>${lista(opcoes.empresas || [])}`);
    $("#filtro_nivel").html(lista(opcoes.niveis));
    padrao();
    restaurar();

    $("#filtro_filial, #filtro_competencia, #filtro_nivel, #filtro_zeradas").on("change", recarregar);
    // A coluna do exercício anterior já veio na consulta: só redesenha
    $("#filtro_comparar").on("change", () => { salvarFiltros(); if (ultimo) desenhar(); });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $("#btnConferencia").on("click", abrirConferencia);
    $("#alerta_balanco").on("click", ".abrir-conferencia", (e) => { e.preventDefault(); abrirConferencia(); });
    $("#balanco").on("click", ".conta-analitica", function () { abrirRazao($(this).attr("data-conta")); })
        .on("keydown", ".conta-analitica", function (e) { if (e.key === "Enter") abrirRazao($(this).attr("data-conta")); });
    recarregar();
});
