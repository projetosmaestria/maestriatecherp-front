import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Contábil > Previsão e realização trimestral (u_TrimestralPrevistoRealizadoContabil.pas do desktop; decisões em
 * ../api/docs/contabil/previsto_realizado/02_trimestral.md). Só leitura (GET /contabil_previsto_realizado/trimestral,
 * 169.02). Até 3 meses do mesmo ano a partir do mês inicial (atalhos para os trimestres), cada conta de receita e
 * despesa com previsto, realizado e diferença (positivo = favorável) por mês e o acumulado do ano (janeiro até o último
 * mês) com % realizado; totais de receitas, despesas e resultado. O cenário vem com o último do ano ao trocar a empresa
 * ou o ano. O clique numa conta analítica abre o razão dela nas datas do período (166.01). Filtros salvos ao voltar,
 * "Limpar" e a exportação com todas as contas.
 */

const CHAVE_FILTROS = "contabil_previsto_trimestral_filtros";
let opcoes = { empresas: [], filial_inicial: 0, exercicio_inicial: 0, mes_inicial: 1, hoje: "" };
let cenarios = { filial: null, data: [], padrao_por_ano: {} };
let tabela = null;
let chaveDaGrid = null;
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
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const mesesDoPeriodo = (inicial) => {
    const lista = [];
    for (let m = inicial; m <= 12 && lista.length < 3; m += 1) lista.push(m);
    return lista;
};

function lerFiltros() {
    return {
        filial: $("#filtro_filial").val() || "",
        exercicio: String($("#filtro_exercicio").val() || "").trim(),
        mes_inicial: $("#filtro_mes_inicial").val() || "",
        cenario: $("#filtro_cenario").val() || "",
        contas: $("#filtro_contas").val() || "todas",
        zeradas: $("#filtro_zeradas").val() === "S" ? "S" : "N",
        todos: $("#filtro_todos").val() === "S" ? "S" : "N",
    };
}

/** Problemas dos filtros obrigatórios (a API confere de novo e responde 422 com a lista). */
function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!/^\d{4}$/.test(f.exercicio)) lista.push("Informe o ano.");
    if (!f.mes_inicial) lista.push("Escolha o mês inicial.");
    if (f.filial && !f.cenario) lista.push(cenarios.data.length ? "Escolha o cenário." : "A empresa não tem cenário cadastrado (Financeiro > Cenários).");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        ...lerFiltros(),
        reduzido: $("#filtro_reduzido").val(),
        texto: $("#filtro_texto").val() || "",
    }));
}

/** O atalho do trimestre acompanha o mês inicial (Outro quando não é o começo de um trimestre). */
function sincronizarTrimestre() {
    const mes = $("#filtro_mes_inicial").val();
    $("#filtro_trimestre").val(["1", "4", "7", "10"].includes(mes) ? mes : "");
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
    if (f.mes_inicial && f.exercicio) {
        const meses = mesesDoPeriodo(Number(f.mes_inicial));
        partes.push(meses.length > 1 ? `${MESES[meses[0] - 1].toLowerCase()} a ${MESES[meses[meses.length - 1] - 1].toLowerCase()} de ${escapar(f.exercicio)}` : `${MESES[meses[0] - 1].toLowerCase()} de ${escapar(f.exercicio)}`);
    }
    if (f.cenario) partes.push(`cenário ${escapar($("#filtro_cenario option:selected").text())}`);
    partes.push(escapar($("#filtro_contas option:selected").text()).toLowerCase());
    if (f.zeradas === "S") partes.push("com as zeradas");
    if (f.todos === "S") partes.push("sintéticas com todos os itens da previsão");
    $("#resumo_filtros").html(partes.join(" · "));
}

function alerta(texto) {
    $("#alerta_trimestral").toggleClass("d-none", !texto).html(texto || "");
}

function mostrarCabecalho(d) {
    if (!d) {
        $("#tr_periodo, #tr_previsto, #tr_realizado, #tr_diferenca, #tr_percentual").text("—");
        $("#tr_cenario").text("");
        $("#tabela_totais thead, #tabela_totais tbody").html("");
        return;
    }
    const selos = d.meses.map((m) => `<span class="badge ${m.situacao === "E" ? "badge-success" : "badge-warning"}" title="${escapar(m.situacao_texto)}">${escapar(m.rotulo)}${m.provisorio ? " · provisório" : ""}</span>`).join(" ");
    $("#tr_periodo").html(`${escapar(d.periodo_texto)}<div class="mt-1">${selos}</div>`);
    $("#tr_cenario").text(`Cenário ${d.cenario_texto} · acumulado: ${d.acumulado_texto}`);
    const r = d.totais.ano.resultado;
    $("#tr_previsto").html(dinheiro(r.previsto));
    $("#tr_realizado").html(dinheiro(r.realizado));
    $("#tr_diferenca").html(diferenca(r.diferenca));
    $("#tr_percentual").html(percentual(r.percentual));

    // Totais por mês e no ano
    const grupos = d.meses.map((m) => `<th colspan="3" class="text-center border-left">${escapar(m.nome)}</th>`).join("");
    const sub = d.meses.map(() => '<th class="text-right border-left">Previsto</th><th class="text-right">Realizado</th><th class="text-right">Diferença</th>').join("");
    $("#tabela_totais thead").html(`<tr><th></th>${grupos}<th colspan="4" class="text-center border-left">Acumulado no ano</th></tr>
        <tr><th></th>${sub}<th class="text-right border-left">Previsto</th><th class="text-right">Realizado</th><th class="text-right">Diferença</th><th class="text-right">%</th></tr>`);
    const celulas = (v) => `<td class="text-right border-left">${dinheiro(v.previsto)}</td><td class="text-right">${dinheiro(v.realizado)}</td><td class="text-right">${diferenca(v.diferenca)}</td>`;
    const linha = (rotulo, chave, forte) => `<tr${forte ? ' class="font-weight-bold"' : ""}><td>${rotulo}</td>
        ${d.totais.meses.map((m) => celulas(m[chave])).join("")}${celulas(d.totais.ano[chave])}
        <td class="text-right">${forte ? percentual(d.totais.ano[chave].percentual) : ""}</td></tr>`;
    $("#tabela_totais tbody").html(linha("Receitas", "receitas") + linha("Despesas", "despesas") + linha("Resultado (receitas − despesas)", "resultado", true));
}

function avisos(d) {
    const lista = [];
    if (!d.total) lista.push("Nenhuma conta com previsto ou realizado com esses filtros. Para ver todas as contas de resultado, mostre as contas zeradas.");
    if (d.contas_sem_previsao) {
        lista.push(`${numero(d.contas_sem_previsao)} ${d.contas_sem_previsao === 1 ? "conta tem" : "contas têm"} realizado no ano e não ${d.contas_sem_previsao === 1 ? "tem" : "têm"} previsão no cenário (marcadas com <span class="badge badge-light border">sem previsão</span>).`);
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
    const partes = [escapar(c.cod_contabil)];
    if ($("#filtro_reduzido").val() !== "N") partes.push(`reduzido ${escapar(c.conta)}`);
    partes.push(c.receita_despesa === "R" ? "receita" : "despesa");
    const lista = (c.ativa ? "" : '<span class="badge badge-secondary mr-1">inativa</span>') + (c.sem_previsao ? '<span class="badge badge-light border">sem previsão</span>' : "");
    const selos = lista ? `<div>${lista}</div>` : "";
    const nome = `${c.sintetica ? `<div class="grid-titulo">${escapar(c.nome)}</div>` : `<div>${escapar(c.nome)}</div>`}${selos}`;
    const estreita = window.matchMedia("(max-width: 575.98px)").matches;
    const recuo = Math.min(Number(c.nivel) || 0, 8) * (estreita ? 8 : 12);
    return `<div style="padding-left: ${recuo}px${estreita ? "; max-width: 11rem" : "; min-width: 14rem"}">${nome}<div class="grid-subtitulo">${partes.join(" · ")}</div></div>`;
}

/** Grid com as colunas dos meses do período (recriada quando os meses mudam). */
function criarGrid(d) {
    const meses = d ? d.meses : mesesDoPeriodo(Number($("#filtro_mes_inicial").val()) || 1).map((m) => ({ mes: m, nome: MESES[m - 1] }));
    const chave = meses.map((m) => m.mes).join(",");
    if (tabela && chaveDaGrid === chave) return;
    if (tabela) {
        tabela.destroy();
        tabela = null;
    }
    chaveDaGrid = chave;
    // Cabeçalho de uma linha só (com o mês em cima): a grid responsiva não consegue recolher colunas agrupadas
    const titulo = (grupo, nome, borda) => `<th class="text-right${borda ? " border-left" : ""}"><small class="d-block text-muted">${escapar(grupo)}</small>${nome}</th>`;
    const cabecalho = meses.map((m) => titulo(m.nome, "Previsto", true) + titulo(m.nome, "Realizado") + titulo(m.nome, "Diferença")).join("");
    $("#datatable-trimestral").html(`
        <table id="datatable-trimestral-lista" class="table grid-padrao w-100">
            <thead><tr><th>Conta</th>${cabecalho}${titulo("Ano", "Previsto", true)}${titulo("Ano", "Realizado")}${titulo("Ano", "Diferença")}${titulo("Ano", "%")}</tr></thead>
            <tbody></tbody>
        </table>`);
    const colunas = [{ data: null, responsivePriority: 1, render: celulaConta }];
    meses.forEach((m, i) => {
        colunas.push(
            { data: null, className: "text-right border-left", responsivePriority: 9, render: (v, t, c) => dinheiro(c.meses[i] && c.meses[i].previsto) },
            { data: null, className: "text-right", responsivePriority: 8, render: (v, t, c) => dinheiro(c.meses[i] && c.meses[i].realizado) },
            { data: null, className: "text-right", responsivePriority: 7, render: (v, t, c) => diferenca(c.meses[i] && c.meses[i].diferenca) },
        );
    });
    colunas.push(
        { data: null, className: "text-right border-left", responsivePriority: 4, render: (v, t, c) => dinheiro(c.ano.previsto) },
        { data: null, className: "text-right", responsivePriority: 3, render: (v, t, c) => dinheiro(c.ano.realizado) },
        { data: null, className: "text-right", responsivePriority: 2, render: (v, t, c) => diferenca(c.ano.diferenca) },
        { data: null, className: "text-right", responsivePriority: 5, render: (v, t, c) => percentual(c.ano.percentual) },
    );
    tabela = $("#datatable-trimestral-lista").DataTable({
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
            if (!c.sintetica) $(linha).css("cursor", "pointer").attr("title", "Ver o razão da conta no período");
            else $(linha).addClass("font-weight-bold");
        },
    });
}

/** Abre o Relatório razão da conta e da empresa, nas datas do período mostrado. */
function abrirRazao(c) {
    const aviso = avisoPermissao("razao");
    if (aviso) {
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        return;
    }
    const d = ultimo;
    const primeiro = d.meses[0].mes;
    const fim = d.meses[d.meses.length - 1].mes;
    const ultimoDia = new Date(d.exercicio, fim, 0).getDate();
    sessionStorage.setItem("contabil_razao_filtros", JSON.stringify({
        filial: String(d.empresa.filial),
        periodo: "datas",
        competencia: "",
        data_inicial: `${d.exercicio}-${String(primeiro).padStart(2, "0")}-01`,
        data_final: `${d.exercicio}-${String(fim).padStart(2, "0")}-${String(ultimoDia).padStart(2, "0")}`,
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
        alerta(`<strong>Para ver a previsão e realização trimestral:</strong> ${faltando.map(escapar).join(" ")}`);
        ultimo = null;
        mostrarCabecalho(null);
        if (tabela) tabela.clear().draw();
        return;
    }
    $("#datatable-trimestral").addClass("opacity-50");
    let r;
    try {
        r = await consultar("/contabil_previsto_realizado/trimestral", filtros);
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    $("#datatable-trimestral").removeClass("opacity-50");
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível montar a previsão e realização trimestral agora. Tente novamente."));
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
    const params = new URLSearchParams({ ...f, reduzido: $("#filtro_reduzido").val() === "N" ? "N" : "S" });
    abrirExportacao({
        url: `${window.base_url}/accounting/forecast_actual_quarterly/exportar/${formato}?${params.toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Previsão e realização trimestral",
    });
}

/** Cenários da empresa (uma consulta por empresa; os mesmos da previsão e realização). */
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
    const atual = $("#filtro_cenario").val();
    $("#filtro_cenario").html(cenarios.data.length
        ? `<option value="">Selecione</option>${cenarios.data.map((c) => `<option value="${escapar(c.codigo)}">${escapar(c.texto)}</option>`).join("")}`
        : '<option value="">Nenhum cenário cadastrado</option>');
    if (atual && $(`#filtro_cenario option[value="${atual}"]`).length) $("#filtro_cenario").val(atual);
}

/** Último cenário do ano (o padrão do desktop), ou vazio. */
const cenarioDoAno = (ano) => (cenarios.padrao_por_ano[ano] ? String(cenarios.padrao_por_ano[ano]) : "");

async function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_exercicio").val(opcoes.exercicio_inicial || "");
    $("#filtro_mes_inicial").val(String(opcoes.mes_inicial || 1));
    $("#filtro_contas").val("todas");
    $("#filtro_zeradas").val("N");
    $("#filtro_todos").val("N");
    $("#filtro_reduzido").val("S");
    $("#filtro_texto").val("");
    await carregarCenarios($("#filtro_filial").val() || "");
    $("#filtro_cenario").val(cenarioDoAno($("#filtro_exercicio").val()));
    sincronizarTrimestre();
}

async function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial !== undefined && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (/^\d{4}$/.test(salvo.exercicio || "")) $("#filtro_exercicio").val(salvo.exercicio);
    if (/^\d{1,2}$/.test(salvo.mes_inicial || "") && Number(salvo.mes_inicial) >= 1 && Number(salvo.mes_inicial) <= 12) $("#filtro_mes_inicial").val(String(Number(salvo.mes_inicial)));
    await carregarCenarios($("#filtro_filial").val() || "");
    $("#filtro_cenario").val(cenarioDoAno($("#filtro_exercicio").val()));
    if (salvo.cenario && $(`#filtro_cenario option[value="${salvo.cenario}"]`).length) $("#filtro_cenario").val(salvo.cenario);
    const opcao = (campo, valores) => { if (valores.includes(salvo[campo])) $(`#filtro_${campo}`).val(salvo[campo]); };
    opcao("contas", ["todas", "totalizadoras", "operacionais"]);
    opcao("zeradas", ["S", "N"]);
    opcao("todos", ["S", "N"]);
    opcao("reduzido", ["S", "N"]);
    if (typeof salvo.texto === "string") $("#filtro_texto").val(salvo.texto.slice(0, 100));
    sincronizarTrimestre();
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_previsto_realizado/trimestral/opcoes", {});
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
        $("#filtro_cenario").val(cenarioDoAno($("#filtro_exercicio").val()));
        recarregar();
    });
    let anoAnterior = String($("#filtro_exercicio").val() || "");
    $("#filtro_exercicio").on("change", () => {
        const ano = String($("#filtro_exercicio").val() || "");
        // Ano novo: o último cenário do ano; mesmo ano: mantém o cenário escolhido
        if (ano !== anoAnterior) $("#filtro_cenario").val(cenarioDoAno(ano));
        anoAnterior = ano;
        recarregar();
    });
    $("#filtro_trimestre").on("change", () => {
        const mes = $("#filtro_trimestre").val();
        if (!mes || mes === $("#filtro_mes_inicial").val()) return;
        $("#filtro_mes_inicial").val(mes);
        recarregar();
    });
    $("#filtro_mes_inicial").on("change", () => {
        sincronizarTrimestre();
        recarregar();
    });
    $("#filtro_cenario, #filtro_contas, #filtro_zeradas, #filtro_todos").on("change", recarregar);
    $("#filtro_reduzido").on("change", () => {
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
    $("#btnLimparFiltros").on("click", async () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        await padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $("#datatable-trimestral").on("click", "tbody tr", function (e) {
        if ($(e.target).closest("td.dtr-control").length || $(this).hasClass("child")) return;
        const linha = tabela && tabela.row(this).data();
        if (linha && !linha.sintetica) abrirRazao(linha);
    });

    recarregar();
});
