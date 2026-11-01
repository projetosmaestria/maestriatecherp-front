import {
    base, escapar, num, pct, iso, hoje, dataBr, rotuloMes, COR,
    periodoAnterior, andamento, comparar, linhaAndamento, cartao,
    tooltipMarca, eixoX, eixoY, grafico, apagarGrafico, carregarEmpresas, lerSalvos, guardarSalvos, consultar,
} from "../helpers/tela_inicial.js";

/*
 * PPCP > Tela inicial no visual aprovado para Vendas: mesmos dados da tela anterior (GET /analise_ppcp, 424.01 conferida
 * na API, com as empresas liberadas e, sem 400.12, só as OPs do próprio usuário) e a mesma exportação (ppcp/home/exportar).
 * Comparação justa (regra de Vendas): "Este mês" e "Este ano" vão até hoje e são comparados com o mesmo trecho do mês
 * (ou ano) anterior — buscado com uma segunda consulta ao mesmo endpoint —; os demais períodos usam a comparação da API
 * (período anterior do mesmo tamanho). Sem base e período em andamento há até 3 dias ficam em cinza.
 * Sem a permissão 424.01 a API responde 403: a página continua aberta (é a tela inicial) com o aviso e os atalhos.
 */

const CHAVE = "ppcp_tela_inicial_filtros";
const SITUACOES = { programada: ["Programada", "ti-selo-neutro"], em_andamento: ["Em andamento", "ti-selo-neutro"], pausada: ["Pausada", "ti-selo-aviso"] };
const $tela = () => $(".tela-inicial");

// ---------- Filtros ----------

function periodo() {
    const h = new Date();
    const fimDoMes = (a, m) => iso(new Date(a, m + 1, 0));
    switch ($("#ti_periodo").val()) {
        case "mes_anterior":
            return { ini: iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)), fim: fimDoMes(h.getFullYear(), h.getMonth() - 1) };
        case "30dias":
            return { ini: iso(new Date(h.getFullYear(), h.getMonth(), h.getDate() - 29)), fim: hoje() };
        case "ano":
            return { ini: `${h.getFullYear()}-01-01`, fim: hoje(), unidade: "ano" };
        case "12meses":
            return { ini: iso(new Date(h.getFullYear(), h.getMonth() - 11, 1)), fim: hoje() };
        case "personalizado":
            if ($("#ti_data_inicial").val() && $("#ti_data_final").val()) return { ini: $("#ti_data_inicial").val(), fim: $("#ti_data_final").val() };
        // falls through
        default:
            // Este mês até hoje (nenhuma OP é encerrada no futuro): os números são os mesmos do mês inteiro
            return { ini: iso(new Date(h.getFullYear(), h.getMonth(), 1)), fim: hoje(), unidade: "mes" };
    }
}

function parametros(p = periodo()) {
    const r = { data_inicial: p.ini, data_final: p.fim };
    if ($("#ti_filial").val()) r.filial = $("#ti_filial").val();
    return r;
}

function descreverFiltros() {
    return $("#ti_filial").val() ? [`Empresa: ${$("#ti_filial option:selected").text()}`] : [];
}

// ---------- Indicadores ----------

const linha = (html) => ({ html });

function desenharKpis(d, comp, p) {
    const x = d.posicao;
    $("#ti_kpis_hoje").html([
        cartao("fa-clipboard-list", "OPs em aberto", num(x.abertas, 0), [linha(`${num(x.programadas, 0)} programada(s) · ${num(x.em_andamento, 0)} em andamento`), linha(`quantidade a produzir: ${num(x.quantidade)}`)]),
        cartao("fa-play-circle", "Em andamento", num(x.em_andamento, 0), [linha(x.pausadas ? `${num(x.pausadas, 0)} pausada(s)` : "nenhuma pausada"), linha("com alguma operação iniciada")]),
        cartao("fa-exclamation-triangle", "Atrasadas", num(x.atrasadas, 0), [
            { classe: x.atrasadas ? "ti-desce" : "ti-neutro", html: x.atraso_mais_antigo_dias !== null ? `a mais antiga venceu há <b>${num(x.atraso_mais_antigo_dias, 0)} dia(s)</b>` : "previsão de término vencida" },
            x.atrasadas_sem_inicio ? linha(`${num(x.atrasadas_sem_inicio, 0)} sem nenhuma operação iniciada`) : null]),
        cartao("fa-bolt", "Urgentes", num(x.urgentes, 0), [
            linha(x.urgentes_atrasadas ? `${num(x.urgentes_atrasadas, 0)} atrasada(s)` : "nenhuma atrasada"),
            x.inicio_vencido ? linha(`${num(x.inicio_vencido, 0)} OP(s) com início vencido sem começar`) : null]),
    ].join(""));

    const r = d.producao;
    const sit = andamento(p.ini, p.fim);
    const nome = p.unidade === "ano" ? "ano" : "mês";
    const linhas = (chave, formato, opcoes = {}) => {
        const l = [comparar({ atual: r[chave].valor, anterior: comp.anterior(chave), rotulo: comp.rotulo, formato, situacao: sit, ...opcoes })];
        if (sit.curto && p.unidade) l.push(linhaAndamento(sit, nome));
        return l;
    };
    const fmtPct = (v) => (v === null || v === undefined ? "—" : pct(v));
    $("#ti_kpis_periodo").html([
        cartao("fa-flag-checkered", "OPs encerradas", num(r.encerradas.valor, 0), linhas("encerradas", (v) => num(v, 0))),
        cartao("fa-boxes", "Quantidade produzida", num(r.produzido.valor), linhas("produzido", num)),
        cartao("fa-trash-alt", "Quantidade perdida", num(r.perdido.valor), [...linhas("perdido", num, { sentido: "ruim" }),
            linha(r.perdido.de_abertas ? `${num(r.perdido.de_abertas)} em OPs ainda em aberto` : "inclui OPs em aberto apontadas no período")]),
        cartao("fa-percentage", "% de perda", fmtPct(r.perda_pct.valor), [...linhas("perda_pct", fmtPct, { pontos: true, sentido: "ruim" }), linha("perdido ÷ (produzido + perdido)")]),
        cartao("fa-calendar-check", "Encerradas no prazo", fmtPct(r.no_prazo_pct.valor), [...linhas("no_prazo_pct", fmtPct, { pontos: true }), linha("término até a previsão")]),
    ].join(""));
}

// ---------- Precisa de atenção ----------

// Com a tela de Ordens de produção, abre a OP; sem ela, o Painel de operações já filtrado pela OP
function linkOp(o) {
    if ($tela().data("tem-ordens") === 1) return { href: `${base()}/ppcp/production_orders/view/${o.codigo}`, attrs: "" };
    const aviso = $tela().attr("data-aviso-painel");
    if (aviso) return { href: "#", attrs: `data-sem-permissao="${escapar(aviso)}"` };
    return { href: `${base()}/ppcp/operations_panel`, attrs: `data-filtro-op="OP-${escapar(o.cod_producao)}"` };
}

function desenharAtencao(d) {
    const lista = d.atencao;
    $("#ti_atencao_total").text(lista.length >= d.atencao_limite ? `· as ${d.atencao_limite} primeiras (atrasadas e urgentes)` : "· OPs em aberto atrasadas ou urgentes");
    if (!lista.length) {
        $("#ti_atencao").html('<p class="ti-vazio"><i class="fas fa-check-circle mr-1"></i> Nenhuma OP em aberto atrasada ou urgente.</p>');
        return;
    }
    const abrir = $tela().data("tem-ordens") === 1 ? "Abrir OP" : "Ver no painel";
    const linhas = lista.map((o) => {
        const { href, attrs } = linkOp(o);
        const [rotulo, classe] = SITUACOES[o.situacao] || ["", "ti-selo-neutro"];
        const progresso = o.operacoes ? Math.round((o.finalizadas / o.operacoes) * 100) : 0;
        const selos = [o.urgente ? '<span class="ti-selo ti-selo-aviso"><i class="fas fa-bolt" aria-hidden="true"></i>Urgente</span>' : "",
            o.atrasada ? `<span class="ti-selo ti-selo-alerta"><i class="fas fa-clock" aria-hidden="true"></i>Atrasada ${num(o.dias_atraso, 0)} dia(s)</span>` : ""].join(" ");
        return `<tr>
            <td><a href="${href}" ${attrs} class="ti-abrir font-weight-bold">OP ${escapar(o.cod_producao)}</a><span class="ti-sub">${selos}</span></td>
            <td class="ti-produto">${escapar(o.produto_nome || `Produto ${o.produto}`)}<span class="ti-sub">quantidade ${num(o.quantidade)}</span></td>
            <td class="${o.atrasada ? "ti-atraso" : ""}">${dataBr(o.previsao)} ${String(o.previsao || "").slice(11, 16)}</td>
            <td><span class="ti-selo ${classe}">${rotulo}</span>${o.celula_atual ? `<span class="ti-sub">${escapar(o.celula_atual)}</span>` : ""}</td>
            <td><span class="ti-sub mb-1">${o.finalizadas} de ${o.operacoes} operações</span><div class="ti-progresso" role="img" aria-label="${progresso}% das operações finalizadas"><span style="width:${progresso}%"></span></div></td>
            <td class="text-right"><a href="${href}" ${attrs} class="ti-link-acao ti-abrir">${abrir}</a></td>
        </tr>`;
    }).join("");
    $("#ti_atencao").html(`<table class="table table-sm ti-tabela"><thead><tr><th>OP</th><th>Produto</th><th>Previsão de término</th><th>Situação</th><th>Andamento</th><th></th></tr></thead><tbody>${linhas}</tbody></table>`);
}

// ---------- Gráficos ----------

function desenharMensal(d) {
    const m = d.mensal;
    const atualMes = hoje().slice(0, 7);
    grafico("ti_grafico_encerradas", {
        type: "bar",
        data: {
            labels: m.map((x) => rotuloMes(x.mes)),
            // Mês em andamento no tom claro
            datasets: [{ label: "OPs encerradas", data: m.map((x) => x.encerradas), backgroundColor: m.map((x) => (x.mes === atualMes ? COR.anterior : COR.atual)), hoverBackgroundColor: COR.tooltip, maxBarThickness: 28 }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: tooltipMarca({
                callbacks: {
                    title: (t) => `${t[0].xLabel}${m[t[0].index].mes === atualMes ? " (em andamento)" : ""}`,
                    label: (t) => `${num(t.yLabel, 0)} OP(s) encerrada(s)`,
                    footer: (t) => {
                        const x = m[t[0].index];
                        return x.encerradas ? [`No prazo: ${num(x.no_prazo, 0)} (${pct((x.no_prazo / x.encerradas) * 100)})`] : [];
                    },
                },
            }),
            scales: { xAxes: eixoX({ maxRotation: 0, autoSkip: true }), yAxes: eixoY({ maxTicksLimit: 6, precision: 0, callback: (v) => num(v, 0) }) },
        },
    });
    grafico("ti_grafico_producao", {
        type: "bar",
        data: {
            labels: m.map((x) => rotuloMes(x.mes)),
            datasets: [
                { label: "Produzido", data: m.map((x) => x.produzido), backgroundColor: COR.atual, hoverBackgroundColor: COR.tooltip, maxBarThickness: 28 },
                { label: "Perdido", data: m.map((x) => x.perdido), backgroundColor: COR.neutro, hoverBackgroundColor: COR.atual, maxBarThickness: 28 },
            ],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: tooltipMarca({
                mode: "index", intersect: false, displayColors: true,
                callbacks: {
                    label: (t, dd) => `${dd.datasets[t.datasetIndex].label}: ${num(t.yLabel)}`,
                    footer: (t) => {
                        const x = m[t[0].index];
                        return x.produzido + x.perdido ? [`Perda: ${pct((x.perdido / (x.produzido + x.perdido)) * 100)}`] : [];
                    },
                },
            }),
            scales: { xAxes: eixoX({ maxRotation: 0, autoSkip: true }, { stacked: true }), yAxes: eixoY({ maxTicksLimit: 6, precision: 0, callback: (v) => num(v, 0) }, { stacked: true }) },
        },
    });
}

// Barras horizontais com altura proporcional à quantidade de itens (lista longa não espreme as barras)
function barrasHorizontais(id, caixa, itens, valor, rotulo, tooltip, cor, vazio, aria) {
    if (!itens.length) {
        apagarGrafico(id);
        $(caixa).css("height", "auto").html(`<p class="ti-sem-dados">${vazio}</p>`);
        return;
    }
    if (!$(`#${id}`).length) $(caixa).html(`<canvas id="${id}" role="img" aria-label="${aria}"></canvas>`);
    $(caixa).css("height", `${Math.max(240, itens.length * 34 + 60)}px`);
    grafico(id, {
        type: "horizontalBar",
        data: {
            labels: itens.map((x) => (x.nome.length > 30 ? x.nome.slice(0, 29) + "…" : x.nome)),
            datasets: [{ label: rotulo, data: itens.map(valor), backgroundColor: cor, hoverBackgroundColor: COR.tooltip, maxBarThickness: 20 }],
        },
        options: {
            maintainAspectRatio: false,
            legend: { display: false },
            tooltips: tooltipMarca({ callbacks: { title: (t) => itens[t[0].index].nome, label: (t) => tooltip(itens[t.index]) } }),
            scales: { xAxes: eixoY({ maxTicksLimit: 5, callback: (v) => num(v, 1) }), yAxes: eixoX({ fontSize: 11 }) },
        },
    });
}

function desenharCelulas(d) {
    barrasHorizontais("ti_grafico_celulas", "#ti_caixa_celulas", d.celulas, (x) => x.horas, "Horas previstas",
        (x) => [`${num(x.horas, 1)} h previstas`, `${num(x.operacoes, 0)} operação(ões) em ${num(x.ops, 0)} OP(s)`, `${num(x.em_andamento, 0)} em andamento`,
            `${num(x.de_ops_atrasadas, 0)} de OPs atrasadas`], COR.atual, "Nenhuma operação em aberto.", "Horas previstas por célula de trabalho");
}

function desenharMotivos(d) {
    barrasHorizontais("ti_grafico_motivos", "#ti_caixa_motivos", d.motivos, (x) => x.ocorrencias, "Registros de perda",
        (x) => [`${num(x.ocorrencias, 0)} registro(s) de perda`, `quantidade perdida: ${num(x.quantidade)}`, `${num(x.ops, 0)} OP(s)`], COR.neutro,
        "Nenhuma perda registrada no período.", "Registros de perda por motivo");
}

function desenharAviso(d) {
    const avisos = [];
    if (d.sem_empresa) avisos.push("Nenhuma empresa está liberada para você, então não há ordens de produção para mostrar (peça a liberação em Parâmetros > Colaboradores > Liberação de filial).");
    if (d.so_proprias) avisos.push("Você vê só as ordens de produção que criou. Para ver as de todos, peça a permissão \"Visualiza Todas as Produções\" (Aba PPCP > Cadastro > 400 - Lista de Operações, 400.12).");
    $("#ti_aviso").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
}

// ---------- Carregar ----------

let pedido = 0;
async function carregar() {
    guardarSalvos(CHAVE, { periodo: $("#ti_periodo").val(), ini: $("#ti_data_inicial").val(), fim: $("#ti_data_final").val(), filial: $("#ti_filial").val() });
    const p = periodo();
    const meu = ++pedido;
    $("#ti_resumo").html('<i class="fas fa-spinner fa-spin mr-1"></i> Calculando…');
    $("#ti_atualizar i").addClass("fa-spin");
    // Este mês / este ano: o mesmo trecho do mês (ano) anterior, numa segunda consulta
    const justo = p.unidade ? periodoAnterior(p.ini, p.fim, p.unidade) : null;
    const [r, rc] = await Promise.all([
        consultar(`/analise_ppcp?${new URLSearchParams(parametros(p))}`),
        justo ? consultar(`/analise_ppcp?${new URLSearchParams(parametros(justo))}`) : Promise.resolve(null),
    ]);
    if (meu !== pedido) return;
    $("#ti_atualizar i").removeClass("fa-spin");
    if (!r.ok) {
        $("#ti_resumo").text("");
        if (r.status === 403) {
            $("#ti_painel, #ti_aviso").addClass("d-none");
            $("#ti_sem_acesso").removeClass("d-none").html(r.mensagem);
        } else if (r.status === 422) {
            Swal.fire({ icon: "warning", title: "Revise o período", text: r.mensagem });
        } else {
            Swal.fire({ icon: "error", title: "Tela inicial do PPCP", text: "Não foi possível montar a tela inicial do PPCP. Tente novamente." });
        }
        return;
    }
    const d = r.dados;
    const usarJusto = justo && rc && rc.ok;
    const comp = usarJusto
        ? { rotulo: p.unidade === "ano" ? "ano anterior" : "mês anterior", ini: justo.ini, fim: justo.fim, anterior: (chave) => rc.dados.producao[chave].valor }
        : { rotulo: (d.comparado_com && d.comparado_com.rotulo) || "período anterior", ini: d.comparado_com.data_inicial, fim: d.comparado_com.data_final, anterior: (chave) => d.producao[chave].anterior };
    $("#ti_sem_acesso").addClass("d-none");
    $("#ti_painel").removeClass("d-none");
    desenharAviso(d);
    desenharKpis(d, comp, p);
    desenharAtencao(d);
    desenharMensal(d);
    desenharCelulas(d);
    desenharMotivos(d);
    $("#ti_periodo_texto").text(`· OPs encerradas de ${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`);
    const partes = [`Encerradas de ${dataBr(d.data_inicial)} a ${dataBr(d.data_final)}`, `comparado com ${dataBr(comp.ini)} a ${dataBr(comp.fim)}`, `posição de ${dataBr(d.hoje)}`];
    if (andamento(p.ini, p.fim).curto && p.unidade) partes.push("período em andamento: comparação em % a partir do 4º dia");
    $("#ti_resumo").text([...partes, ...descreverFiltros()].join(" · "));
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    for (const [id, campo] of [["#ti_periodo", "periodo"], ["#ti_data_inicial", "ini"], ["#ti_data_final", "fim"]]) {
        if (salvos[campo]) $(id).val(salvos[campo]);
    }
    $("#ti_datas").toggleClass("d-none", $("#ti_periodo").val() !== "personalizado");
    await carregarEmpresas("#ti_filial", salvos.filial);

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };
    $("#ti_periodo").on("change", () => {
        $("#ti_datas").toggleClass("d-none", $("#ti_periodo").val() !== "personalizado");
        if ($("#ti_periodo").val() !== "personalizado" || ($("#ti_data_inicial").val() && $("#ti_data_final").val())) recarregar();
    });
    $("#ti_data_inicial, #ti_data_final, #ti_filial").on("change", recarregar);
    $("#ti_atualizar").on("click", carregar);
    // Sem a tela de Ordens de produção: o Painel de operações abre filtrado pela OP
    $(document).on("click", "a.ti-abrir[data-filtro-op]", function () {
        try { sessionStorage.setItem("ppcp_painel_filtro_op", $(this).data("filtro-op")); } catch (e) { /* segue sem filtro */ }
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if ($(this).attr("data-sem-permissao")) return; // o aviso de permissão já é tratado pelo clique global
        const params = new URLSearchParams({ ...parametros(), filtros_texto: descreverFiltros().join(" · ") });
        const url = `${base()}/ppcp/home/exportar/${$(this).data("formato")}?${params}`;
        if ($(this).data("formato") === "pdf") window.open(url, "_blank");
        else location.href = url;
    });

    carregar();
});
