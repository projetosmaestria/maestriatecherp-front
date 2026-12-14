import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Contábil > Previsão e realização (u_relPrevistoRealizadoContabil.pas do desktop; decisões em
 * ../api/docs/contabil/previsto_realizado/01_levantamento.md). Só leitura (GET /contabil_previsto_realizado, 169.02).
 * Para a competência e o cenário: cada conta de receita e despesa com previsto, realizado, diferença (positivo =
 * favorável) e % realizado, o saldo final e, com a "coluna de outro mês", a previsão de outro mês/cenário e o quadro do
 * rateio. O cenário vem com o último do ano da competência ao trocar a empresa ou o ano; a coluna vem com a
 * competência + 2 meses e o mesmo cenário quando é do mesmo ano (como o desktop). O clique numa conta analítica abre o
 * razão dela na competência (166.01). Filtros salvos ao voltar, "Limpar" e a exportação com todas as contas.
 */

const CHAVE_FILTROS = "contabil_previsto_realizado_filtros";
let opcoes = { empresas: [], filial_inicial: 0, competencia_inicial: "", hoje: "" };
let cenarios = { filial: null, data: [], padrao_por_ano: {} };
let tabela = null;
let comColunaNaGrid = null;
let ultimo = null;

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const percentual = (p) => (p === null || p === undefined ? '<span class="text-muted">—</span>' : `${Number(p).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
const dinheiro = (v) => {
    const n = Number(v) || 0;
    if (!n) return '<span class="text-muted">—</span>';
    return `<span class="grid-numero text-nowrap${n < 0 ? " text-danger" : ""}">${valor(n)}</span>`;
};
const diferenca = (v) => {
    const n = Number(v) || 0;
    if (!n) return '<span class="text-muted">—</span>';
    return `<span class="grid-numero text-nowrap font-weight-bold ${n > 0 ? "text-success" : "text-danger"}">${n > 0 ? "+" : ""}${valor(n)}</span>`;
};
const mesMais = (aaaamm, meses) => {
    const [a, m] = aaaamm.split("-").map(Number);
    const total = a * 12 + (m - 1) + meses;
    return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
};

function comColuna() {
    return $("#filtro_coluna").val() === "S";
}

function mostrarCamposColuna() {
    $(".campo-coluna").toggleClass("d-none", !comColuna());
}

function lerFiltros() {
    const competencia = $("#filtro_competencia").val() || "";
    const f = {
        filial: $("#filtro_filial").val() || "",
        exercicio: competencia.slice(0, 4),
        mes: competencia ? String(Number(competencia.slice(5, 7))) : "",
        cenario: $("#filtro_cenario").val() || "",
        nivel: $("#filtro_nivel").val() || "analitico",
        zeradas: $("#filtro_zeradas").val() === "S" ? "S" : "N",
        todos: $("#filtro_todos").val() === "S" ? "S" : "N",
        coluna: comColuna() ? "S" : "N",
    };
    if (comColuna()) {
        f.coluna_mes = $("#filtro_coluna_mes").val() || "";
        f.coluna_cenario = $("#filtro_coluna_cenario").val() || "";
    }
    return f;
}

/** Problemas dos filtros obrigatórios (a API confere de novo e responde 422 com a lista). */
function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}$/.test(f.exercicio)) lista.push("Informe a competência.");
    if (f.filial && !f.cenario) lista.push(cenarios.data.length ? "Escolha o cenário." : "A empresa não tem cenário cadastrado (Financeiro > Cenários).");
    if (f.coluna === "S") {
        if (!f.coluna_mes) lista.push("Informe o mês da coluna.");
        if (!f.coluna_cenario && cenarios.data.length) lista.push("Escolha o cenário da coluna.");
    }
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        filial: $("#filtro_filial").val() || "",
        competencia: $("#filtro_competencia").val() || "",
        cenario: $("#filtro_cenario").val() || "",
        nivel: $("#filtro_nivel").val(),
        zeradas: $("#filtro_zeradas").val(),
        todos: $("#filtro_todos").val(),
        reduzido: $("#filtro_reduzido").val(),
        codigo: $("#filtro_codigo").val(),
        coluna: $("#filtro_coluna").val(),
        coluna_mes: $("#filtro_coluna_mes").val() || "",
        coluna_cenario: $("#filtro_coluna_cenario").val() || "",
        texto: $("#filtro_texto").val() || "",
        informacoes: $("#filtro_informacoes").val() || "",
    }));
}

const semAcento = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Busca de conta (só na tela): as contas encontradas e as sintéticas acima delas. */
function filtrarContas(linhas) {
    const texto = semAcento($("#filtro_texto").val());
    if (!texto) return linhas;
    const incluir = new Set();
    const acima = [];
    linhas.forEach((c, i) => {
        const nivel = Number(c.nivel) || 0;
        while (acima.length && (Number(linhas[acima[acima.length - 1]].nivel) || 0) >= nivel) acima.pop();
        const achou = String(c.conta) === texto || semAcento(c.cod_contabil).includes(texto) || semAcento(c.nome).includes(texto);
        if (achou) {
            acima.forEach((j) => incluir.add(j));
            incluir.add(i);
        }
        if (c.sintetica) acima.push(i);
    });
    return linhas.filter((c, i) => incluir.has(i));
}

function mostrarLinhas() {
    if (!tabela || !ultimo) return;
    const linhas = filtrarContas(ultimo.data || []);
    tabela.clear().rows.add(linhas).draw();
    resumo(ultimo.total, linhas.length);
}

function resumo(total, mostradas = null) {
    const f = lerFiltros();
    const partes = [`<strong>${numero(total)}</strong> ${total === 1 ? "conta" : "contas"}`];
    if (mostradas !== null && $("#filtro_texto").val().trim()) partes[0] = `<strong>${numero(mostradas)}</strong> de ${numero(total)} ${total === 1 ? "conta" : "contas"} na busca`;
    if (f.filial) partes.push(escapar($("#filtro_filial option:selected").text()));
    if (f.mes) partes.push(`competência ${String(f.mes).padStart(2, "0")}/${escapar(f.exercicio)}`);
    if (f.cenario) partes.push(`cenário ${escapar($("#filtro_cenario option:selected").text())}`);
    partes.push(f.nivel === "sintetico" ? "só as sintéticas" : "todas as contas");
    if (f.zeradas === "S") partes.push("com as zeradas");
    if (f.todos === "S") partes.push("sintéticas com todos os itens da previsão");
    if (f.coluna === "S" && f.coluna_mes) partes.push(`coluna ${f.coluna_mes.slice(5, 7)}/${f.coluna_mes.slice(0, 4)}`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function alerta(texto) {
    $("#alerta_previsto").toggleClass("d-none", !texto).html(texto || "");
}

function mostrarCabecalho(d) {
    if (!d) {
        $("#pr_periodo, #pr_previsto, #pr_realizado, #pr_diferenca, #pr_percentual").text("—");
        $("#pr_cenario").text("");
        $("#tabela_saldo_final tbody").html("");
        $("#card_rateio").addClass("d-none");
        return;
    }
    const selo = `<span class="badge ${d.situacao === "E" ? "badge-success" : "badge-warning"}">${escapar(d.situacao_texto)}${d.provisorio ? " · provisório" : ""}</span>`;
    $("#pr_periodo").html(`${escapar(d.periodo_texto)} ${selo}`);
    $("#pr_cenario").text(`Cenário ${d.cenario_texto}${d.coluna ? ` · coluna ${d.coluna.rotulo}: cenário ${d.coluna.cenario_texto}` : ""}`);
    const r = d.totais.resultado;
    $("#pr_previsto").html(dinheiro(r.previsto));
    $("#pr_realizado").html(dinheiro(r.realizado));
    $("#pr_diferenca").html(diferenca(r.diferenca));
    $("#pr_percentual").html(percentual(r.percentual));

    // Saldo final
    $(".coluna-extra").toggleClass("d-none", !d.coluna);
    $("#saldo_coluna_rotulo").text(d.coluna ? d.coluna.rotulo : "");
    const linha = (rotulo, v, forte) => `<tr${forte ? ' class="font-weight-bold"' : ""}>
        <td>${rotulo}</td><td class="text-right">${dinheiro(v.previsto)}</td><td class="text-right">${dinheiro(v.realizado)}</td>
        <td class="text-right">${diferenca(v.diferenca)}</td><td class="text-right">${forte ? percentual(v.percentual) : ""}</td>
        ${d.coluna ? `<td class="text-right">${dinheiro(v.coluna)}</td>` : ""}</tr>`;
    $("#tabela_saldo_final tbody").html(linha("Receitas", d.totais.receitas) + linha("Despesas", d.totais.despesas) + linha("Resultado (receitas − despesas)", r, true));

    // Rateio
    $("#card_rateio").toggleClass("d-none", !d.rateio);
    if (d.rateio) {
        const x = d.rateio;
        $("#rateio_rotulo").text(`Valor previsto ${d.coluna.rotulo}`);
        $("#rateio_previsto").html(`${valor(x.valor_previsto)} <small class="text-muted">${escapar(x.valor_previsto_dc)}</small>`);
        $("#rateio_compensar").html(`${valor(x.diferenca_compensar)} <small class="text-muted">${escapar(x.diferenca_compensar_dc)}</small>`);
        $("#rateio_saldo").text(valor(x.saldo_ratear));
    }
}

function avisos(d) {
    const lista = [];
    if (!d.total) lista.push("Nenhuma conta com previsto ou realizado com esses filtros. Para ver todas as contas de resultado, mostre as contas zeradas.");
    if (d.contas_sem_previsao) {
        lista.push(`${numero(d.contas_sem_previsao)} ${d.contas_sem_previsao === 1 ? "conta tem" : "contas têm"} realizado e não ${d.contas_sem_previsao === 1 ? "tem" : "têm"} previsão no cenário (marcadas com <span class="badge badge-light border">sem previsão</span>).`);
    }
    alerta(lista.join("<br>"));
}

async function consultar(caminho, params) {
    const busca = new URLSearchParams(params);
    const resposta = await fetch(`${api_url}${caminho}?${busca.toString()}`, { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados };
}

function textoErro(r, padrao) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || padrao;
    return r.status === 403 ? texto : escapar(texto);
}

function celulaConta(c) {
    const partes = [];
    if ($("#filtro_codigo").val() !== "N") partes.push(escapar(c.cod_contabil));
    if ($("#filtro_reduzido").val() !== "N") partes.push(`reduzido ${escapar(c.conta)}`);
    partes.push(c.receita_despesa === "R" ? "receita" : "despesa");
    const selos = (c.ativa ? "" : ' <span class="badge badge-secondary">inativa</span>') + (c.sem_previsao ? ' <span class="badge badge-light border">sem previsão</span>' : "");
    const nome = c.sintetica ? `<div class="grid-titulo">${escapar(c.nome)}${selos}</div>` : `<div>${escapar(c.nome)}${selos}</div>`;
    const estreita = window.matchMedia("(max-width: 575.98px)").matches;
    const recuo = Math.min(Number(c.nivel) || 0, 8) * (estreita ? 8 : 14);
    return `<div style="padding-left: ${recuo}px${estreita ? "; max-width: 11rem" : ""}">${nome}<div class="grid-subtitulo">${partes.join(" · ")}</div></div>`;
}

function criarGrid(d) {
    const extra = Boolean(d && d.coluna);
    const chave = extra ? `S:${d.coluna.rotulo}` : "N";
    if (tabela && comColunaNaGrid === chave) return;
    if (tabela) {
        tabela.destroy();
        tabela = null;
    }
    comColunaNaGrid = chave;
    $("#datatable-previsto").html(`
        <table id="datatable-previsto-lista" class="table grid-padrao w-100">
            <thead><tr><th>Conta</th><th class="text-right">Previsto</th><th class="text-right">Realizado</th><th class="text-right">Diferença</th><th class="text-right">% realizado</th>${extra ? `<th class="text-right" title="Previsto no cenário ${escapar(d.coluna.cenario_texto)}">${escapar(d.coluna.rotulo)}</th>` : ""}</tr></thead>
            <tbody></tbody>
        </table>`);
    const colunas = [
        { data: null, responsivePriority: 1, render: celulaConta },
        { data: "previsto", className: "text-right", responsivePriority: 3, render: dinheiro },
        { data: "realizado", className: "text-right", responsivePriority: 2, render: dinheiro },
        { data: "diferenca", className: "text-right", responsivePriority: 1, render: diferenca },
        { data: "percentual", className: "text-right", responsivePriority: 5, render: percentual },
    ];
    if (extra) colunas.push({ data: "coluna", className: "text-right", responsivePriority: 4, render: dinheiro });
    tabela = $("#datatable-previsto-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        deferRender: true,
        pageLength: 100,
        lengthMenu: [[100, 500, -1], [100, 500, "Todas"]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        data: [],
        columns: colunas,
        createdRow: (linha, c) => {
            if (!c.sintetica) $(linha).css("cursor", "pointer").attr("title", "Ver o razão da conta na competência");
            else $(linha).addClass("font-weight-bold");
        },
    });
}

/** Abre o Relatório razão filtrado pela conta, empresa e competência. */
function abrirRazao(c) {
    const aviso = avisoPermissao("razao");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const d = ultimo;
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(d.empresa.filial),
        periodo: "competencia",
        competencia: `${d.exercicio}-${String(d.mes).padStart(2, "0")}`,
        data_inicial: "",
        data_final: "",
        conta: { codigo: Number(c.conta), texto: [c.cod_contabil, c.nome].filter(Boolean).join(" - ") },
        contrapartidas: "N",
        ordem: "contabil",
        texto: "",
    }));
    location.href = `${window.base_url}/accounting/ledger`;
}

async function recarregar() {
    salvarFiltros();
    resumo(0);
    const filtros = lerFiltros();
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver a previsão e realização:</strong> ${faltando.map(escapar).join(" ")}`);
        ultimo = null;
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    $("#datatable-previsto").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_previsto_realizado", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-previsto").removeClass("opacity-50");
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível montar a previsão e realização agora. Tente novamente."));
        ultimo = null;
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    if (JSON.stringify(lerFiltros()) !== JSON.stringify(filtros)) return;
    criarGrid(r.dados);
    avisos(r.dados);
    ultimo = r.dados;
    mostrarCabecalho(r.dados);
    mostrarLinhas();
    const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
    fontes.then(() => requestAnimationFrame(() => tabela && tabela.columns.adjust().responsive.recalc()));
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    const params = new URLSearchParams({
        ...f,
        reduzido: $("#filtro_reduzido").val() === "N" ? "N" : "S",
        codigo: $("#filtro_codigo").val() === "N" ? "N" : "S",
        informacoes: ($("#filtro_informacoes").val() || "").slice(0, 2000),
    });
    abrirExportacao({
        url: `${window.base_url}/accounting/forecast_actual/exportar/${formato}?${params.toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Previsão e realização",
    });
}

/** Cenários da empresa (uma consulta por empresa). */
async function carregarCenarios(filial) {
    if (!filial) {
        cenarios = { filial: null, data: [], padrao_por_ano: {} };
    } else if (cenarios.filial !== filial) {
        let r;
        try {
            r = await consultar("/contabil_previsto_realizado/cenarios", { filial });
        } catch (e) {
            r = { ok: false, status: 0, dados: null };
        }
        cenarios = r.ok && r.dados ? { filial, data: r.dados.data || [], padrao_por_ano: r.dados.padrao_por_ano || {} } : { filial, data: [], padrao_por_ano: {} };
    }
    const lista = cenarios.data.length
        ? `<option value="">Selecione</option>${cenarios.data.map((c) => `<option value="${escapar(c.codigo)}" data-ano="${escapar(c.ano)}">${escapar(c.texto)}</option>`).join("")}`
        : '<option value="">Nenhum cenário cadastrado</option>';
    const manter = (seletor) => {
        const atual = $(seletor).val();
        $(seletor).html(lista);
        if (atual && $(`${seletor} option[value="${atual}"]`).length) $(seletor).val(atual);
    };
    manter("#filtro_cenario");
    manter("#filtro_coluna_cenario");
}

/** Último cenário do ano (o padrão do desktop), ou vazio. */
const cenarioDoAno = (ano) => (cenarios.padrao_por_ano[ano] ? String(cenarios.padrao_por_ano[ano]) : "");

/** Padrões que seguem a competência: cenário do ano e a coluna com a competência + 2 meses. */
function aplicarPadroesDaCompetencia() {
    const competencia = $("#filtro_competencia").val() || "";
    if (!competencia) return;
    $("#filtro_cenario").val(cenarioDoAno(competencia.slice(0, 4)));
    aplicarPadraoDaColuna();
}

function aplicarPadraoDaColuna() {
    const competencia = $("#filtro_competencia").val() || "";
    if (!competencia) return;
    const mes = mesMais(competencia, 2);
    $("#filtro_coluna_mes").val(mes);
    aplicarCenarioDaColuna();
}

/** Mesmo ano da competência: o mesmo cenário; outro ano: o último cenário do ano da coluna. */
function aplicarCenarioDaColuna() {
    const competencia = $("#filtro_competencia").val() || "";
    const mes = $("#filtro_coluna_mes").val() || "";
    if (!mes) return;
    $("#filtro_coluna_cenario").val(mes.slice(0, 4) === competencia.slice(0, 4) ? $("#filtro_cenario").val() || "" : cenarioDoAno(mes.slice(0, 4)));
}

async function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_nivel").val("analitico");
    $("#filtro_zeradas").val("N");
    $("#filtro_todos").val("N");
    $("#filtro_reduzido").val("S");
    $("#filtro_codigo").val("S");
    $("#filtro_coluna").val("N");
    $("#filtro_texto").val("");
    $("#filtro_informacoes").val("");
    await carregarCenarios($("#filtro_filial").val() || "");
    aplicarPadroesDaCompetencia();
    mostrarCamposColuna();
}

async function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial !== undefined && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (/^\d{4}-\d{2}$/.test(salvo.competencia || "")) $("#filtro_competencia").val(salvo.competencia);
    await carregarCenarios($("#filtro_filial").val() || "");
    aplicarPadroesDaCompetencia();
    if (salvo.cenario && $(`#filtro_cenario option[value="${salvo.cenario}"]`).length) $("#filtro_cenario").val(salvo.cenario);
    const opcao = (campo, valores) => { if (valores.includes(salvo[campo])) $(`#filtro_${campo}`).val(salvo[campo]); };
    opcao("nivel", ["analitico", "sintetico"]);
    opcao("zeradas", ["S", "N"]);
    opcao("todos", ["S", "N"]);
    opcao("reduzido", ["S", "N"]);
    opcao("codigo", ["S", "N"]);
    opcao("coluna", ["S", "N"]);
    if (/^\d{4}-\d{2}$/.test(salvo.coluna_mes || "")) $("#filtro_coluna_mes").val(salvo.coluna_mes);
    if (salvo.coluna_cenario && $(`#filtro_coluna_cenario option[value="${salvo.coluna_cenario}"]`).length) $("#filtro_coluna_cenario").val(salvo.coluna_cenario);
    if (typeof salvo.texto === "string") $("#filtro_texto").val(salvo.texto.slice(0, 100));
    if (typeof salvo.informacoes === "string") $("#filtro_informacoes").val(salvo.informacoes.slice(0, 2000));
    mostrarCamposColuna();
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_previsto_realizado/opcoes", {});
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = r.dados;
    $("#filtro_filial").html(`<option value="">Selecione</option>${(opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    return true;
}

$(async function () {
    if (!(await carregarOpcoes())) return;
    await padrao();
    await restaurar();
    // A grid aparece desde o início (vazia enquanto faltar algum filtro obrigatório)
    criarGrid(null);

    $("#filtro_filial").on("change", async () => {
        await carregarCenarios($("#filtro_filial").val() || "");
        aplicarPadroesDaCompetencia();
        recarregar();
    });
    $("#filtro_competencia").on("change", () => {
        const anterior = (ultimo && String(ultimo.exercicio)) || "";
        const competencia = $("#filtro_competencia").val() || "";
        // Ano novo: o último cenário do ano; mesmo ano: mantém o cenário escolhido
        if (competencia.slice(0, 4) !== anterior) $("#filtro_cenario").val(cenarioDoAno(competencia.slice(0, 4)));
        aplicarPadraoDaColuna();
        recarregar();
    });
    $("#filtro_cenario").on("change", () => {
        aplicarCenarioDaColuna();
        recarregar();
    });
    $("#filtro_coluna").on("change", () => {
        mostrarCamposColuna();
        if (comColuna() && !$("#filtro_coluna_mes").val()) aplicarPadraoDaColuna();
        recarregar();
    });
    $("#filtro_coluna_mes").on("change", () => {
        aplicarCenarioDaColuna();
        recarregar();
    });
    $("#filtro_nivel, #filtro_zeradas, #filtro_todos, #filtro_coluna_cenario").on("change", recarregar);
    $("#filtro_reduzido, #filtro_codigo").on("change", () => {
        salvarFiltros();
        if (tabela) tabela.rows().invalidate().draw(false);
    });
    let esperaBusca = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(esperaBusca);
        esperaBusca = setTimeout(() => {
            salvarFiltros();
            mostrarLinhas();
        }, 250);
    });
    $("#filtro_informacoes").on("input", () => salvarFiltros());
    $("#btnLimparFiltros").on("click", async () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        await padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $("#datatable-previsto").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("td.dtr-control").length || $(this).hasClass("child")) return;
        const linha = tabela && tabela.row(this).data();
        if (linha && !linha.sintetica) abrirRazao(linha);
    });

    recarregar();
});
