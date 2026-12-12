import {
    MESES, MESES_CURTOS, VERDE, VERMELHO, PETROLEO, NIVEIS_ABERTOS, escapar, moeda, brl, brlCurto, nivel, dataBr,
    guardar, lerSalvos, kpi, estrutura, botaoAlternar, celulaPlano, ligarArvore, buscarApi, avisarErro, ligarExportacao,
} from "../dashboards/utils/comum.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { janela, listaPaginada } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Previsto x realizado (app/Views/financial/planned_actual/index.php). GET /previsto_realizado/opcoes
 * (cenários, centros, empresas, limites e permissões) e GET /previsto_realizado (cálculo). Três visões: por cenário
 * (mês a mês, com análise vertical), comparar cenários e por centro de custo (total do período de cada coluna). O clique
 * no realizado abre os títulos (competência) ou os lançamentos conciliados (caixa) da célula.
 */

const CHAVE = "saxweb:previsto_realizado:filtros";
const PADRAO = { visao: "cenario", cenario: "", cenarios: [], ano: String(new Date().getFullYear()), filial: "", centros: [], regime: "competencia",
    situacao: "todos", de: "1", ate: "12", tipo_conta: "", todos_itens: "N", zeradas: "N", conta_vertical: "", mostrar: "ambos" };
const NOMES_VISAO = { cenario: "Por cenário", comparar: "Comparar cenários", centros: "Por centro de custo" };

let opcoes = null;
let resultado = null;
let grafico = null;
let abertos = new Set();
let pedido = 0;
let temporizador = null;
let mesCelular = new Date().getMonth();
let colunaCelular = 0;

const $tela = $(".tela");
const podePrevisto = () => $tela.data("pode-previsto") === "S";
const podeComparar = () => $tela.data("pode-comparar") === "S";
const visaoAtual = () => $(".pr-visao.active").data("visao") || "cenario";
const lista = (v) => (Array.isArray(v) ? v : String(v || "").split(",")).map(String).filter(Boolean);

// ---------- Filtros ----------

function filtros() {
    return {
        visao: visaoAtual(),
        cenario: $("#pr_cenario").val() || "",
        cenarios: lista($("#pr_cenarios").val()),
        ano: $("#pr_ano").val(),
        filial: $("#pr_filial").val() || "",
        centros: lista($("#pr_centros").val()),
        regime: $("#pr_regime").val(),
        situacao: $("#pr_situacao").val(),
        de: $("#pr_de").val(),
        ate: $("#pr_ate").val(),
        tipo_conta: $("#pr_tipo_conta").val(),
        todos_itens: $("#pr_itens").val(),
        zeradas: $("#pr_zeradas").val(),
        conta_vertical: $("#pr_conta_vertical").val() || "",
        mostrar: $("#pr_mostrar").val(),
    };
}

/** Parâmetros da API (e da exportação) para a visão escolhida. */
function parametros(f = filtros()) {
    const p = { visao: f.visao, regime: f.regime, de: f.de, ate: f.ate, todos_itens: f.todos_itens, zeradas: f.zeradas };
    if (f.regime === "competencia") p.situacao = f.situacao;
    if (f.tipo_conta) p.tipo_conta = f.tipo_conta;
    if (f.visao === "cenario") {
        p.cenario = f.cenario;
        if (f.conta_vertical) p.conta_vertical = f.conta_vertical;
    } else if (f.visao === "comparar") {
        p.cenarios = f.cenarios.join(",");
    } else {
        Object.assign(p, { ano: f.ano, filial: f.filial || "0", centros: f.centros.join(",") });
    }
    return p;
}

function aplicar(f) {
    $(".pr-visao").removeClass("active").attr("aria-pressed", "false");
    $(`.pr-visao[data-visao="${f.visao}"]`).addClass("active").attr("aria-pressed", "true");
    if (f.cenario && $(`#pr_cenario option[value="${f.cenario}"]`).length) $("#pr_cenario").val(f.cenario);
    $("#pr_cenarios").val(lista(f.cenarios).filter((c) => $(`#pr_cenarios option[value="${c}"]`).length)).trigger("change.select2");
    if ($(`#pr_ano option[value="${f.ano}"]`).length) $("#pr_ano").val(f.ano);
    if (f.filial !== "" && $(`#pr_filial option[value="${f.filial}"]`).length) $("#pr_filial").val(f.filial);
    $("#pr_centros").val(lista(f.centros).filter((c) => $(`#pr_centros option[value="${c}"]`).length)).trigger("change.select2");
    $("#pr_regime").val(f.regime);
    $("#pr_situacao").val(f.situacao);
    $("#pr_de").val(f.de);
    $("#pr_ate").val(f.ate);
    if (!(opcoes && opcoes.somente_resultado)) $("#pr_tipo_conta").val(f.tipo_conta);
    $("#pr_itens").val(f.todos_itens);
    $("#pr_zeradas").val(f.zeradas);
    $("#pr_mostrar").val(f.mostrar || "ambos");
    $("#pr_conta_vertical").data("salva", f.conta_vertical || "");
    mostrarCampos();
}

function mostrarCampos() {
    const v = visaoAtual();
    $(".pr-so-cenario").toggleClass("d-none", v !== "cenario");
    $(".pr-so-comparar").toggleClass("d-none", v !== "comparar");
    $(".pr-so-centros").toggleClass("d-none", v !== "centros");
    $(".pr-nao-cenario").toggleClass("d-none", v === "cenario");
    // O seletor de mês/coluna do celular só aparece no celular (d-md-none), e só o da visão
    $("#pr_mes_celular").toggleClass("d-none", v !== "cenario");
    $("#pr_coluna_celular").toggleClass("d-none", v === "cenario");
    $("#pr_grupo_situacao").toggleClass("d-none", $("#pr_regime").val() !== "competencia");
}

function textoResumo(f) {
    const partes = [NOMES_VISAO[f.visao]];
    partes.push(f.regime === "caixa" ? "realizado pelo caixa" : "realizado pela competência");
    if (f.de !== "1" || f.ate !== "12") partes.push(`${MESES[f.de - 1]} a ${MESES[f.ate - 1]}`);
    if (f.regime === "competencia" && f.situacao !== "todos") partes.push(f.situacao === "pagos" ? "só títulos pagos" : "só títulos em aberto");
    if (f.tipo_conta) partes.push({ R: "contas de resultado", A: "contas de ativo", P: "contas de passivo" }[f.tipo_conta]);
    if (f.todos_itens === "S") partes.push("todas as contas");
    return partes.join(" · ");
}

function agendar() {
    clearTimeout(temporizador);
    temporizador = setTimeout(carregar, 250);
}

// ---------- Opções ----------

function textoCenario(c) {
    const partes = [`${c.codigo} - ${c.nome}`, c.filial ? c.empresa : "Todas as empresas"];
    if (c.centro) partes.push(`${c.centro} - ${c.centro_nome}`);
    if (c.teto_gastos === "S") partes.push("Teto de gastos");
    return partes.join(" · ");
}

/** Cenário padrão: o mais recente do ano corrente sem centro de custo e sem teto; senão o mais recente do ano; senão o primeiro. */
function cenarioPadrao() {
    const doAno = opcoes.cenarios.filter((c) => c.ano === opcoes.ano).sort((a, b) => b.codigo - a.codigo);
    const c = doAno.find((x) => !x.centro && x.teto_gastos !== "S") || doAno[0] || opcoes.cenarios[0];
    return c ? c.codigo : "";
}

/** Empresa padrão da visão por centro: a do login com o parâmetro "Exigir a empresa" (como o comparativo do desktop); senão a primeira liberada. */
function empresaPadrao() {
    if (opcoes.exigir_empresa && opcoes.filial_login) return opcoes.filial_login;
    return opcoes.empresas.length ? opcoes.empresas[0].filial : (opcoes.todas_empresas ? 0 : "");
}

function preencherOpcoes() {
    const anos = [...new Set(opcoes.cenarios.map((c) => c.ano))].sort((a, b) => b - a);
    const grupos = anos.map((ano) => `<optgroup label="${ano}">${opcoes.cenarios.filter((c) => c.ano === ano)
        .map((c) => `<option value="${c.codigo}" data-ano="${c.ano}">${escapar(textoCenario(c))}</option>`).join("")}</optgroup>`).join("");
    $("#pr_cenario").html(grupos);
    $("#pr_cenarios").html(grupos);
    $("#pr_centros").html(opcoes.centros.map((c) => `<option value="${c.codigo}">${c.codigo} - ${escapar(c.nome)}</option>`).join(""));
    $("#pr_filial").html((opcoes.todas_empresas ? '<option value="0">Todas as empresas (cenários sem empresa)</option>' : "")
        + opcoes.empresas.map((e) => `<option value="${e.filial}">${e.filial} - ${escapar(e.nome)}</option>`).join(""));
    $("#pr_filial").val(String(empresaPadrao()));
    const padrao = cenarioPadrao();
    if (padrao) $("#pr_cenario").val(String(padrao));
    $(".pr-max-cenarios").text(opcoes.limites.cenarios);
    $(".pr-max-centros").text(opcoes.limites.centros);
    if (opcoes.somente_resultado) {
        $("#pr_tipo_conta").val("R").prop("disabled", true)
            .closest(".form-group").attr("title", "Fixo em Resultado pelo parâmetro do sistema \"Exibir só as contas de resultado nos cenários\"");
    }

    const select2 = (id, max, texto) => $(id).select2({
        theme: "bootstrap4", language: "pt-BR", width: "100%", closeOnSelect: false, placeholder: texto, maximumSelectionLength: max,
    });
    select2("#pr_cenarios", opcoes.limites.cenarios, "Escolha os cenários");
    select2("#pr_centros", opcoes.limites.centros, "Escolha os centros de custo");
    $("#pr_cenario").select2({ theme: "bootstrap4", language: "pt-BR", width: "100%" });
}

// ---------- Carga ----------

function validar(f) {
    if (f.visao === "cenario" && !f.cenario) return opcoes.cenarios.length ? "Escolha o cenário." : "Nenhum cenário cadastrado ainda. Cadastre em Financeiro > Cenários.";
    if (f.visao === "comparar") {
        if (f.cenarios.length < 2) return "Escolha pelo menos dois cenários do mesmo ano para comparar.";
        const anos = new Set(f.cenarios.map((c) => $(`#pr_cenarios option[value="${c}"]`).data("ano")));
        if (anos.size > 1) return "Compare cenários do mesmo ano: o realizado é o do ano dos cenários.";
    }
    if (f.visao === "centros" && !f.centros.length) return "Escolha pelo menos um centro de custo.";
    return "";
}

async function carregar() {
    const f = filtros();
    guardar(CHAVE, f);
    mostrarCampos();
    $("#pr_sem_acesso").addClass("d-none");
    const motivo = validar(f);
    if (motivo) {
        $("#pr_painel").addClass("d-none");
        $("#pr_avisos").empty();
        $("#pr_vazio").removeClass("d-none").text(motivo);
        $("#pr_resumo").text(textoResumo(f));
        return;
    }
    const meu = ++pedido;
    $("#pr_resumo").html('<span class="spinner-border spinner-border-sm mr-1"></span> Calculando…');
    const r = await buscarApi("/previsto_realizado", parametros(f));
    if (meu !== pedido) return;
    if (!r.ok) {
        if (r.status === 422) {
            $("#pr_painel").addClass("d-none");
            $("#pr_vazio").removeClass("d-none").text((r.dados && r.dados.message) || "Revise os filtros.");
            $("#pr_resumo").text(textoResumo(f));
            return;
        }
        avisarErro(r, { painel: "#pr_painel", semAcesso: "#pr_sem_acesso", resumo: "#pr_resumo", nome: "previsto x realizado" });
        return;
    }
    resultado = r.dados;
    $("#pr_vazio").addClass("d-none");
    $("#pr_painel").removeClass("d-none");
    $("#pr_resumo").text(`${textoResumo(f)} · ${resultado.linhas.length} conta${resultado.linhas.length === 1 ? "" : "s"}`);
    if (!abertos.size) resultado.linhas.filter((l) => l.nivel < NIVEIS_ABERTOS).forEach((l) => abertos.add(String(l.cod_contabil)));
    preencherSeletores();
    desenhar();
}

function preencherSeletores() {
    const meses = resultado.meses;
    if (!meses.some((m) => m.mes - 1 === mesCelular)) mesCelular = meses[0].mes - 1;
    $("#pr_mes_celular").html(meses.map((m) => `<option value="${m.mes - 1}"${m.mes - 1 === mesCelular ? " selected" : ""}>${m.nome}</option>`).join(""));
    if (colunaCelular >= resultado.colunas.length) colunaCelular = 0;
    $("#pr_coluna_celular").html(resultado.colunas.map((c, k) => `<option value="${k}"${k === colunaCelular ? " selected" : ""}>${escapar(c.titulo)}</option>`).join(""));
    if (resultado.visao === "cenario") {
        const salva = String($("#pr_conta_vertical").data("salva") || $("#pr_conta_vertical").val() || "");
        $("#pr_conta_vertical").html('<option value="">Sem análise vertical</option>' + resultado.linhas
            .map((l) => `<option value="${l.conta}">AV sobre ${escapar(`${l.cod_contabil} ${l.nome}`)}</option>`).join(""));
        if (salva && $(`#pr_conta_vertical option[value="${salva}"]`).length) $("#pr_conta_vertical").val(salva);
        $("#pr_conta_vertical").data("salva", "");
    }
}

// ---------- Desenho ----------

const ehTeto = (k) => resultado.colunas[k] && resultado.colunas[k].cenario && resultado.colunas[k].cenario.teto_gastos === "S";
const classeDif = (dif, prev, real) => (Math.abs(prev) < 0.005 && Math.abs(real) < 0.005 ? "" : dif < -0.004 ? " pr-ruim" : dif > 0.004 ? " pr-bom" : "");
const pct = (v) => (v === null || v === undefined ? "–" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);

function desenhar() {
    if (!resultado) return;
    desenharAvisos();
    desenharKpis();
    desenharGrafico();
    desenharArvore();
    $("#pr_explicacao").html(resultado.regime === "caixa"
        ? "Realizado pelo caixa: lançamentos conciliados nas contas movimento (sem as de transferência e cartão), pela data da conciliação; lançamento com rateio entra pela parte de cada plano. "
        + "Diferença positiva é favorável: receita acima ou despesa abaixo do previsto. Clique no realizado para ver os lançamentos."
        : "Realizado pela competência: títulos a receber (receitas) e a pagar (despesas) pela competência, o mesmo cálculo do DRE Gerencial; título com rateio entra pela parte de cada plano. "
        + "Diferença positiva é favorável: receita acima ou despesa abaixo do previsto. Cada conta sintética soma as contas abaixo dela. Clique no realizado para ver os títulos.");
}

function desenharAvisos() {
    const avisos = [...(resultado.avisos || [])];
    resultado.colunas.forEach((c, k) => {
        if (!ehTeto(k)) return;
        const acima = resultado.linhas.filter((l) => !l.sintetica && l.receita_despesa === "D"
            && l.colunas[k].previsto.some((p, i) => p > 0.004 && l.colunas[k].realizado[i] > p + 0.004));
        if (acima.length) avisos.push(`${c.titulo}: ${acima.length} conta${acima.length === 1 ? "" : "s"} de despesa acima do teto em algum mês (destacadas na tabela).`);
    });
    $("#pr_avisos").html(avisos.map((a) => `<div class="alert alert-warning py-2" role="status"><i class="fas fa-exclamation-triangle mr-1"></i>${escapar(a)}</div>`).join(""));
}

function desenharKpis() {
    const extra = (t) => `previsto ${brl(t.previsto)} · ${pct(t.percentual)}`;
    let html;
    if (resultado.visao === "cenario") {
        const t = resultado.totais[0];
        const c = resultado.colunas[0];
        html = kpi("fa-arrow-down", "Receitas realizadas", t.receita.total.realizado, extra(t.receita.total), VERDE)
            + kpi("fa-arrow-up", "Despesas realizadas", t.despesa.total.realizado, extra(t.despesa.total), VERMELHO)
            + kpi("fa-balance-scale", "Resultado realizado", t.resultado.total.realizado, extra(t.resultado.total), PETROLEO)
            + kpi("fa-not-equal", "Diferença do resultado", t.resultado.total.diferenca, t.resultado.total.diferenca >= 0 ? "favorável" : "desfavorável", "",
                null);
        if (c.cenario && c.cenario.teto_gastos === "S") html += kpi("fa-ban", "Teto de gastos", 0, "despesas acima do previsto destacadas", VERMELHO, "Ativo");
    } else {
        html = resultado.colunas.map((c, k) => kpi(ehTeto(k) ? "fa-ban" : "fa-balance-scale", escapar(c.titulo), resultado.totais[k].resultado.total.realizado,
            `resultado · ${extra(resultado.totais[k].resultado.total)}`, ehTeto(k) ? VERMELHO : PETROLEO)).join("");
    }
    $("#pr_kpis").html(html);
}

function desenharGrafico() {
    if (grafico) grafico.destroy();
    const ctx = document.getElementById("pr_grafico").getContext("2d");
    const cenario = resultado.visao === "cenario";
    const t0 = resultado.totais;
    const labels = cenario ? resultado.meses.map((m) => MESES_CURTOS[m.mes - 1]) : resultado.colunas.map((c) => c.titulo);
    const serie = (campo, tipo) => (cenario ? t0[0][campo][tipo] : t0.map((t) => t[campo].total[tipo]));
    $("#pr_titulo_grafico").text(cenario ? "Receitas e despesas: previsto e realizado mês a mês" : "Receitas e despesas de cada coluna: previsto e realizado no período");
    const linha = (rotulo, dados, cor) => ({ type: "line", label: rotulo, data: dados, borderColor: cor, backgroundColor: cor, fill: false, borderDash: [6, 4], lineTension: 0, pointRadius: 3 });
    grafico = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: cenario ? [
                linha("Receitas previstas", serie("receita", "previsto"), "#4ade80"),
                linha("Despesas previstas", serie("despesa", "previsto"), "#f87171"),
                { label: "Receitas realizadas", data: serie("receita", "realizado"), backgroundColor: VERDE },
                { label: "Despesas realizadas", data: serie("despesa", "realizado"), backgroundColor: VERMELHO },
            ] : [
                { label: "Receitas previstas", data: serie("receita", "previsto"), backgroundColor: "#86efac" },
                { label: "Receitas realizadas", data: serie("receita", "realizado"), backgroundColor: VERDE },
                { label: "Despesas previstas", data: serie("despesa", "previsto"), backgroundColor: "#fca5a5" },
                { label: "Despesas realizadas", data: serie("despesa", "realizado"), backgroundColor: VERMELHO },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { position: "bottom" },
            tooltips: { mode: "index", intersect: false, callbacks: { label: (t, d) => `${d.datasets[t.datasetIndex].label}: ${brl(t.yLabel)}` } },
            scales: { xAxes: [{ ticks: { callback: (v) => (String(v).length > 22 ? `${String(v).slice(0, 21)}…` : v) } }], yAxes: [{ ticks: { maxTicksLimit: 6, callback: (v) => brlCurto(v) } }] },
        },
    });
}

/** Conteúdo de uma célula conforme "Mostrar": realizado e previsto, diferença ou % atingido. O realizado abre os detalhes. */
function celula({ prev, real, dif, perc, conta, coluna, mes, teto, extraClasse = "" }) {
    const modo = $("#pr_mostrar").val();
    const vazio = Math.abs(prev) < 0.005 && Math.abs(real) < 0.005;
    const estourou = teto && prev > 0.004 && real > prev + 0.004;
    const classes = `grid-numero${extraClasse}${estourou ? " pr-teto-estourado" : ""}`;
    if (vazio) return `<td class="${classes} da-zero">–</td>`;
    const link = (texto) => (conta && Math.abs(real) >= 0.005
        ? `<button type="button" class="pr-link" data-conta="${conta}" data-coluna="${coluna}" data-mes="${mes}" title="Ver o que compõe o realizado">${texto}</button>`
        : texto);
    if (modo === "diferenca") return `<td class="${classes}${classeDif(dif, prev, real)}">${moeda(dif)}</td>`;
    if (modo === "percentual") return `<td class="${classes}${classeDif(dif, prev, real)}">${pct(perc)}</td>`;
    return `<td class="${classes}"><span class="pr-celula${classeDif(dif, prev, real)}">${Math.abs(real) < 0.005 ? "–" : link(moeda(real))}</span><span class="pr-prev">${moeda(prev)}</span></td>`;
}

const percentualDe = (prev, real) => (Math.abs(prev) > 0.004 ? Math.round((real / prev) * 1000) / 10 : null);

function desenharArvore() {
    const linhas = resultado.linhas;
    if (!linhas.length) {
        $("#pr_arvore").html('<p class="text-muted m-3">Nenhuma conta com previsão ou realizado nos filtros escolhidos.</p>');
        return;
    }
    const { filhos, raizes } = estrutura(linhas);
    const cenario = resultado.visao === "cenario";
    const meses = resultado.meses;
    const vertical = cenario && resultado.vertical;
    const classeMes = (i) => `da-mes${meses[i].mes - 1 === mesCelular ? "" : " d-none d-md-table-cell"}`;
    const classeCol = (k) => `da-mes${k === colunaCelular ? "" : " d-none d-md-table-cell"}`;

    const celulasConta = (l) => {
        if (cenario) {
            const c = l.colunas[0];
            const ch = resultado.colunas[0].chave;
            const teto = ehTeto(0) && l.receita_despesa === "D";
            return meses.map((m, i) => celula({ prev: c.previsto[i], real: c.realizado[i], dif: c.diferenca[i], perc: percentualDe(c.previsto[i], c.realizado[i]),
                conta: l.conta, coluna: ch, mes: m.mes, teto, extraClasse: ` ${classeMes(i)}` })).join("")
                + `<td class="da-total grid-numero d-none d-md-table-cell">${moeda(c.total.previsto)}</td>`
                + `<td class="da-total grid-numero">${Math.abs(c.total.realizado) < 0.005 ? "–" : `<button type="button" class="pr-link" data-conta="${l.conta}" data-coluna="${ch}" data-mes="0" title="Ver o que compõe o realizado">${moeda(c.total.realizado)}</button>`}</td>`
                + `<td class="da-total grid-numero d-none d-md-table-cell${classeDif(c.total.diferenca, c.total.previsto, c.total.realizado)}">${moeda(c.total.diferenca)}</td>`
                + `<td class="da-total grid-numero">${pct(c.total.percentual)}</td>`
                + (vertical ? `<td class="da-total grid-numero">${pct(c.total.vertical)}</td>` : "");
        }
        return l.colunas.map((c, k) => celula({ prev: c.total.previsto, real: c.total.realizado, dif: c.total.diferenca, perc: c.total.percentual,
            conta: l.conta, coluna: resultado.colunas[k].chave, mes: 0, teto: ehTeto(k) && l.receita_despesa === "D", extraClasse: ` ${classeCol(k)}` })).join("");
    };

    const html = [];
    const percorrer = (l, visivel) => {
        const codigo = String(l.cod_contabil);
        const temFilhos = filhos.has(codigo);
        const aberto = abertos.has(codigo);
        html.push(`<tr class="dc-nivel-${l.nivel || nivel(codigo)}"${visivel ? "" : " hidden"}>
            <td>${celulaPlano(l, botaoAlternar(codigo, l.nome, temFilhos, aberto))}</td>${celulasConta(l)}</tr>`);
        (filhos.get(codigo) || []).forEach((f) => percorrer(f, visivel && aberto));
    };
    raizes.forEach((l) => percorrer(l, true));

    // Rodapé: receitas, despesas e resultado
    const rodape = (rotulo, campo) => {
        if (cenario) {
            const t = resultado.totais[0][campo];
            return `<tr><td>${rotulo}</td>${meses.map((m, i) => celula({ prev: t.previsto[i], real: t.realizado[i], dif: t.diferenca[i],
                perc: percentualDe(t.previsto[i], t.realizado[i]), extraClasse: ` ${classeMes(i)}` })).join("")}
                <td class="da-total grid-numero d-none d-md-table-cell">${moeda(t.total.previsto)}</td><td class="da-total grid-numero">${moeda(t.total.realizado)}</td>
                <td class="da-total grid-numero d-none d-md-table-cell${classeDif(t.total.diferenca, t.total.previsto, t.total.realizado)}">${moeda(t.total.diferenca)}</td>
                <td class="da-total grid-numero">${pct(t.total.percentual)}</td>${vertical ? '<td class="da-total"></td>' : ""}</tr>`;
        }
        return `<tr><td>${rotulo}</td>${resultado.totais.map((t, k) => celula({ prev: t[campo].total.previsto, real: t[campo].total.realizado,
            dif: t[campo].total.diferenca, perc: t[campo].total.percentual, extraClasse: ` ${classeCol(k)}` })).join("")}</tr>`;
    };

    const cabecalho = cenario
        ? `${meses.map((m, i) => `<th class="${classeMes(i)}" scope="col">${MESES_CURTOS[m.mes - 1]}</th>`).join("")}
           <th class="da-total d-none d-md-table-cell" scope="col">Previsto</th><th class="da-total" scope="col">Realizado</th><th class="da-total d-none d-md-table-cell" scope="col">Diferença</th>
           <th class="da-total" scope="col">%</th>${vertical ? `<th class="da-total" scope="col" title="Análise vertical sobre ${escapar(resultado.vertical.nome)}">AV%</th>` : ""}`
        : resultado.colunas.map((c, k) => `<th class="pr-coluna ${classeCol(k)}" scope="col">${escapar(c.titulo)}${ehTeto(k) ? ' <span class="badge badge-danger pr-selo-teto">Teto</span>' : ""}</th>`).join("");

    $("#pr_arvore").html(`<table class="table table-sm mb-0 grid-padrao dc-arvore da-tabela">
        <thead><tr><th>Plano financeiro</th>${cabecalho}</tr></thead>
        <tbody>${html.join("")}</tbody>
        <tfoot>${rodape("Receitas", "receita")}${rodape("Despesas", "despesa")}${rodape("Resultado", "resultado")}</tfoot></table>`);
}

// ---------- Detalhes do realizado ----------

function abrirDetalhes(conta, coluna, mes) {
    const l = resultado.linhas.find((x) => x.conta === conta);
    const col = resultado.colunas.find((c) => c.chave === coluna) || resultado.colunas[0];
    const periodo = mes ? `${MESES[mes - 1]}/${resultado.ano}` : `${MESES[resultado.de - 1]} a ${MESES[resultado.ate - 1]}/${resultado.ano}`;
    const caixa = resultado.regime === "caixa";
    const subtitulo = `${escapar(col.titulo)} · ${periodo} · ${caixa ? "lançamentos conciliados" : "títulos pela competência"}`;
    const $m = janela(`Realizado de ${escapar(l ? `${l.cod_contabil} ${l.nome}` : "conta")}`, subtitulo);
    const p = { ...parametros(), coluna, conta, mes };
    const base = (window.base_url || "").replace(/\/$/, "");
    listaPaginada({
        $m,
        url: `/previsto_realizado/detalhes?${new URLSearchParams(p)}`,
        vazio: "Nada realizado nesta célula.",
        cabecalho: caixa
            ? [["Data"], ["Conta movimento"], ["Histórico"], ["Plano"], ["Valor", true]]
            : [["Título"], ["Pessoa"], ["Plano"], ["Competência"], ["Vencimento"], ["Pagamento"], ["Valor", true]],
        resumo: (d) => `${Number(d.total).toLocaleString("pt-BR")} ${caixa ? "lançamento" : "título"}${d.total === 1 ? "" : "s"} · total ${brl(d.soma)}`,
        desenhar: (t) => (caixa
            ? `<tr><td>${dataBr(t.data_conciliacao || t.data)}</td><td>${escapar(t.conta_nome)}</td><td>${escapar(t.historico)}</td>
                <td>${escapar(t.plano)}${t.rateio ? ' <span class="badge badge-light border">rateio</span>' : ""}</td>
                <td class="text-right${t.considerado < 0 ? " dc-negativo" : ""}">${moeda(t.considerado)}</td></tr>`
            : `<tr><td><a href="${base}/financial/${t.origem === "R" ? "receipts" : "payments"}/view/${t.codigo}" target="_blank" rel="noopener">${t.origem === "R" ? "Receber" : "Pagar"} ${t.codigo}</a>
                <div class="grid-subtitulo">${escapar(t.documento)}${t.parcela ? ` · parcela ${escapar(t.parcela)}` : ""}</div></td>
                <td>${escapar(t.pessoa)}</td><td>${escapar(t.plano)}${t.rateio ? ' <span class="badge badge-light border">rateio</span>' : ""}</td>
                <td>${escapar(t.competencia)}</td><td>${dataBr(t.vencimento)}</td><td>${t.data_pagamento ? dataBr(t.data_pagamento) : '<span class="text-muted">em aberto</span>'}</td>
                <td class="text-right${t.considerado < 0 ? " dc-negativo" : ""}">${moeda(t.considerado)}</td></tr>`),
    });
}

// ---------- Início ----------

async function iniciar() {
    const r = await buscarApi("/previsto_realizado/opcoes", {});
    if (!r.ok) {
        avisarErro(r, { painel: "#pr_painel", semAcesso: "#pr_sem_acesso", resumo: "#pr_resumo", nome: "previsto x realizado" });
        return;
    }
    opcoes = r.dados;
    preencherOpcoes();

    // Visões sem permissão continuam visíveis: o clique mostra o aviso (data-sem-permissao, tratado pelo template)
    const avisoPrev = avisoPermissao("previsto");
    const avisoComp = avisoPermissao("comparar");
    if (avisoPrev) $('.pr-visao[data-visao="cenario"], .pr-visao[data-visao="centros"]').attr("data-sem-permissao", avisoPrev);
    if (avisoComp) $('.pr-visao[data-visao="comparar"]').attr("data-sem-permissao", avisoComp);

    const salvos = { ...PADRAO, ...lerSalvos(CHAVE) };
    if (salvos.visao === "comparar" ? !podeComparar() : !podePrevisto()) salvos.visao = podePrevisto() ? "cenario" : "comparar";
    aplicar(salvos);

    $(".pr-visao").on("click", function () {
        if ($(this).attr("data-sem-permissao")) return;
        $(".pr-visao").removeClass("active").attr("aria-pressed", "false");
        $(this).addClass("active").attr("aria-pressed", "true");
        abertos = new Set();
        colunaCelular = 0;
        carregar();
    });
    $("#pr_cenario, #pr_cenarios, #pr_ano, #pr_filial, #pr_centros, #pr_situacao, #pr_de, #pr_ate, #pr_tipo_conta, #pr_itens, #pr_zeradas, #pr_conta_vertical")
        .on("change", agendar);
    $("#pr_regime").on("change", () => { mostrarCampos(); agendar(); });
    $("#pr_mostrar").on("change", () => { guardar(CHAVE, filtros()); desenharArvore(); });
    $("#pr_mes_celular").on("change", function () { mesCelular = Number($(this).val()); desenharArvore(); });
    $("#pr_coluna_celular").on("change", function () { colunaCelular = Number($(this).val()); desenharArvore(); });
    $("#pr_limpar").on("click", () => {
        abertos = new Set();
        $("#pr_cenario").val(String(cenarioPadrao())).trigger("change.select2");
        $("#pr_filial").val(String(empresaPadrao()));
        aplicar({ ...PADRAO, visao: visaoAtual(), cenario: $("#pr_cenario").val(), filial: $("#pr_filial").val() });
        carregar();
    });
    $("#pr_arvore").on("click", ".pr-link", function () {
        abrirDetalhes(Number($(this).data("conta")), String($(this).data("coluna")), Number($(this).data("mes")) || 0);
    });
    ligarArvore({
        container: "#pr_arvore", expandir: "#pr_expandir", recolher: "#pr_recolher",
        abertos: () => abertos, planos: () => (resultado ? resultado.linhas : []), desenhar: desenharArvore,
    });
    // Exportar com os filtros incompletos: avisa em vez de baixar um erro (ligado antes do download, para barrá-lo)
    $(".btn-exportar").on("click", (e) => {
        const motivo = validar(filtros());
        if (motivo) {
            e.stopImmediatePropagation();
            e.preventDefault();
            Swal.fire({ icon: "info", title: "Revise os filtros", text: motivo });
        }
    });
    ligarExportacao("financial/planned_actual/exportar", () => parametros());
    carregar();
}

$(iniciar);
