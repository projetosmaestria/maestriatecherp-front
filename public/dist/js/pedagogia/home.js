import {
    base, escapar, inteiro, num, pct, dataBr, andamento, comparar, cartao, cartaoBloqueado, avisar, COR,
    tooltipMarca, eixoX, eixoY, grafico, apagarGrafico, ligarSegmentos, marcarSegmento, carregarEmpresas, lerSalvos, guardarSalvos, consultar,
} from "../helpers/tela_inicial.js";
import { abrirTelaFiltrada } from "../helpers/acoes_registro.js";

/*
 * Pedagogia > Dashboard, a tela inicial do módulo (decisões de 22/12/2026). Uma consulta só, GET /pedagogia/painel:
 *  - Posição de hoje, No período (comparado com o mesmo trecho do período anterior), três gráficos, listas para agir e
 *    o resumo das atividades extra classe;
 *  - bloco sem a permissão da tela de origem volta { bloqueado, mensagem } e aparece com o cadeado (nunca oculto);
 *  - o clique nos quadros, em "Ver todas" e nas linhas abre a tela de origem com os mesmos filtros (mesma quantidade).
 */

const CHAVE = "pedagogia_tela_inicial_filtros";
const PERIODOS = ["mes", "mes_anterior", "30d", "ano"];
const ROTULO_ANTERIOR = { mes: "mês anterior", mes_anterior: "mês anterior", ano: "ano anterior", "30d": "período anterior" };
const filtros = { periodo: "mes", empresa: "", curso: "", professor: "" };
let dados = null;
let pedido = 0; // só a resposta do último pedido é desenhada

const bloqueado = (x) => !!(x && x.bloqueado);
const plural = (n, um, varios) => `${inteiro(n)} ${Number(n) === 1 ? um : varios}`;
const p2 = (n) => String(n).padStart(2, "0");
/** Hoje (local) mais os dias, em AAAA-MM-DD. */
const dia = (dias = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const diaDaSemana = (d) => DIAS_SEMANA[new Date(`${d}T12:00:00`).getDay()];

// ---------- Abrir a tela de origem com os mesmos filtros ----------

const em = (campo, valores) => ({ campo, operador: "em", valor: Object.keys(valores), rotulos: valores });
const todas = (...itens) => ({ op: "E", itens: itens.filter(Boolean) });
const comuns = () => ({ texto: "", empresa: filtros.empresa, curso: filtros.curso });

function abrirTurmas(condicoes) {
    // A listagem de Turmas não tem o professor nos filtros rápidos: vai no filtro avançado
    const professor = filtros.professor && em("professor", { [filtros.professor]: $("#pg_professor option:selected").text() });
    abrirTelaFiltrada({
        chave: "pedagogia_turmas", rota: "pedagogia/cadastros/turmas", condicao: todas(...condicoes, professor),
        filtros: { ...comuns(), andamento: "", status: "", ocultos: "N" },
    });
}
const abrirPautas = (extra) => abrirTelaFiltrada({
    chave: "pedagogia_pautas", rota: "pedagogia/cadastros/pautas", condicao: null,
    filtros: { ...comuns(), situacao: "", turma: "", disciplina: "", professor: filtros.professor, data_de: "", data_ate: "", ...extra },
});
const abrirPresencas = (extra, condicao = null) => abrirTelaFiltrada({
    chave: "pedagogia_presencas", rota: "pedagogia/cadastros/presencas", condicao,
    filtros: { ...comuns(), presenca: "", situacao: "", contato: "", faltas_min: "", turma: "", disciplina: "", professor: filtros.professor, status: "", data_de: "", data_ate: "", ...extra },
});
const abrirExtra = (condicao) => abrirTelaFiltrada({
    chave: "pedagogia_extra_classes", rota: "pedagogia/cadastros/extra_classes", condicao,
    filtros: { texto: "", concluido: "N", empresa: filtros.empresa, tipo: "", responsavel: filtros.professor, ativo: "S" },
});
const noPeriodo = () => ({ data_de: dados.periodo.ini, data_ate: dados.periodo.fim });
const EM_ANDAMENTO = em("andamento", { EM_ANDAMENTO: "Em andamento" });
const A_INICIAR = em("andamento", { A_INICIAR: "A iniciar" });
const ABERTAS = em("andamento", { A_INICIAR: "A iniciar", EM_ANDAMENTO: "Em andamento" });
// Extra classe: matrículas e vagas não contam as atividades com as aulas encerradas
const COM_AULAS = em("andamento", { SEM_AULAS: "Sem aulas", A_INICIAR: "A iniciar", EM_ANDAMENTO: "Em andamento" });

const ABRIR = {
    em_andamento: () => abrirTurmas([EM_ANDAMENTO]),
    a_iniciar: () => abrirTurmas([A_INICIAR]),
    alunos: () => abrirTurmas([ABERTAS, { campo: "qtd_alunos", operador: "maior", valor: 0 }]),
    ocupacao: () => abrirTurmas([EM_ANDAMENTO, { campo: "capacidade", operador: "maior", valor: 0 }]),
    com_vagas: () => abrirTurmas([ABERTAS, { campo: "vagas", operador: "maior", valor: 0 }, { campo: "permitir_matricula", operador: "sim" }]),
    terminando: () => abrirTurmas([EM_ANDAMENTO, { campo: "data_termino", operador: "entre", valor: [dia(), dia(dados.turmas.terminando.dias)] }]),
    atrasadas: () => abrirPautas({ situacao: "PREVISTA", data_ate: dia(-1) }),
    aulas_hoje: () => abrirPautas({ data_de: dia(), data_ate: dia() }),
    proximas: () => abrirPautas({ data_de: dia() }),
    aulas: () => abrirPautas(noPeriodo()),
    evasao: () => abrirPresencas({}, todas({ campo: "evasao", operador: "sim" })),
    frequencia: () => abrirPresencas(noPeriodo()),
    faltas: () => abrirPresencas({ presenca: "FALTAS", ...noPeriodo() }),
    sem_contato: () => abrirPresencas({ presenca: "FALTAS", situacao: "FALTA", contato: "N", ...noPeriodo() }),
    reposicoes: () => abrirTelaFiltrada({
        chave: "pedagogia_reposicoes", rota: "pedagogia/cadastros/reposicoes", condicao: null,
        filtros: { ...comuns(), momento: "", presenca: "", tipo: "", turma: "", turma_reposicao: "", professor: filtros.professor, ...noPeriodo() },
    }),
    avaliacoes: () => abrirTelaFiltrada({
        chave: "pedagogia_avaliacoes", rota: "pedagogia/cadastros/avaliacoes", condicao: null,
        filtros: { ...comuns(), pendentes: "", turma: "", disciplina: "", tipo: "", ...noPeriodo() },
    }),
    extra_andamento: () => abrirExtra(todas(EM_ANDAMENTO)),
    extra_iniciar: () => abrirExtra(todas(A_INICIAR)),
    extra_matriculas: () => abrirExtra(todas(COM_AULAS, { campo: "qtd_matriculas", operador: "maior", valor: 0 })),
    extra_vagas: () => abrirExtra(todas(COM_AULAS, { campo: "vagas", operador: "maior", valor: 0 })),
};

/** Cartão de indicador que abre a tela de origem. */
const cartaoLink = (abrir, ...args) => cartao(...args).replace('class="ti-kpi"', `class="ti-kpi ti-kpi-link" role="link" tabindex="0" data-abrir="${abrir}"`);

// ---------- Quadros ----------

function desenharHoje({ turmas: t, chamadas: c }) {
    const cards = [];
    if (bloqueado(t)) {
        [["fa-users", "Turmas em andamento"], ["fa-hourglass-start", "Turmas a iniciar"], ["fa-user-graduate", "Alunos ativos"], ["fa-chair", "Ocupação"]]
            .forEach(([i, r]) => cards.push(cartaoBloqueado(i, r, t.mensagem)));
    } else {
        const o = t.ocupacao;
        cards.push(
            cartaoLink("em_andamento", "fa-users", "Turmas em andamento", inteiro(t.em_andamento), [{ html: `${plural(t.terminando.total, "termina", "terminam")} em ${t.terminando.dias} dias` }], "Já começaram e ainda não terminaram"),
            cartaoLink("a_iniciar", "fa-hourglass-start", "Turmas a iniciar", inteiro(t.a_iniciar), [{ html: `${plural(t.com_vagas.vagas, "vaga", "vagas")} em ${plural(t.com_vagas.total, "turma aberta", "turmas abertas")}` }], "Data de início depois de hoje. As vagas somam as turmas a iniciar e em andamento que permitem matrícula"),
            cartaoLink("alunos", "fa-user-graduate", "Alunos ativos", inteiro(t.alunos), [{ html: "nas turmas em andamento e a iniciar" }], "Contratos ativos nas turmas, cada um contado uma vez"),
            cartaoLink("ocupacao", "fa-chair", "Ocupação", o.percentual === null ? "—" : pct(o.percentual), [
                { html: o.turmas ? `${inteiro(o.alunos)} de ${plural(o.capacidade, "lugar", "lugares")}` : "nenhuma turma com capacidade informada" },
                o.turmas && o.sem_capacidade ? { html: `${plural(o.sem_capacidade, "turma", "turmas")} sem capacidade fora da conta` } : null,
            ], "Alunos sobre a capacidade das turmas em andamento com capacidade informada"),
        );
    }
    if (bloqueado(c)) {
        [["fa-chalkboard-teacher", "Aulas de hoje"], ["fa-clipboard-list", "Chamadas atrasadas"], ["fa-user-slash", "Alunos em evasão"]].forEach(([i, r]) => cards.push(cartaoBloqueado(i, r, c.mensagem)));
    } else {
        const h = c.hoje;
        cards.push(
            cartaoLink("aulas_hoje", "fa-chalkboard-teacher", "Aulas de hoje", inteiro(h.aulas), [{ html: h.aulas ? `${inteiro(h.aulas_lancadas)} com chamada lançada` : "nenhuma aula marcada para hoje" }], "Aulas das pautas com a data de hoje"),
            cartaoLink("atrasadas", "fa-clipboard-list", "Chamadas atrasadas", inteiro(h.atrasadas), [{ classe: h.atrasadas ? "ti-desce" : "ti-neutro", html: h.atrasadas ? "aulas que já passaram, sem chamada" : "todas as aulas passadas têm chamada" }], "Aulas previstas de antes de hoje sem a chamada lançada, de qualquer data"),
            cartaoLink("evasao", "fa-user-slash", "Alunos em evasão", inteiro(h.evasao), [{ classe: h.evasao ? "ti-desce" : "ti-neutro", html: "pelas faltas seguidas" }], "Alunos ativos cuja última chamada na turma atingiu o limite de faltas seguidas dos parâmetros da empresa"),
        );
    }
    $("#pg_hoje").html(cards.join(""));
}

function desenharPeriodo(d) {
    const per = d.periodo;
    const situacao = andamento(per.ini, per.fim);
    const rotulo = ROTULO_ANTERIOR[per.tipo] || "período anterior";
    const comp = (x, extra = {}) => comparar({ atual: x.valor, anterior: x.anterior, rotulo, formato: inteiro, situacao, ...extra });
    const cards = [];
    if (bloqueado(d.chamadas)) {
        [["fa-chalkboard", "Aulas dadas"], ["fa-percentage", "Frequência"], ["fa-user-times", "Faltas"], ["fa-redo", "Reposições"]].forEach(([i, r]) => cards.push(cartaoBloqueado(i, r, d.chamadas.mensagem)));
    } else {
        const n = d.chamadas.no_periodo;
        cards.push(
            cartaoLink("aulas", "fa-chalkboard", "Aulas dadas", inteiro(n.aulas_dadas.valor), [comp(n.aulas_dadas), { html: `de ${plural(n.aulas_previstas.valor, "prevista", "previstas")} no período` }], "Aulas com a chamada lançada, sobre todas as marcadas no período"),
            cartaoLink("frequencia", "fa-percentage", "Frequência", n.frequencia.valor === null ? "—" : pct(n.frequencia.valor),
                [comp(n.frequencia, { formato: pct, pontos: true }), { html: `${plural(n.presencas.valor, "presença", "presenças")}` }], "Presenças sobre presenças e faltas. Falta reposta vale como presença; falta justificada não conta"),
            cartaoLink("faltas", "fa-user-times", "Faltas", inteiro(n.faltas.valor), [comp(n.faltas, { sentido: "ruim" }), { html: `mais ${plural(n.justificadas.valor, "justificada", "justificadas")}` }], "Faltas não justificadas e não repostas. O clique abre todas as faltas do período, inclusive as justificadas e as repostas"),
            cartaoLink("reposicoes", "fa-redo", "Reposições", inteiro(n.reposicoes.valor), [comp(n.reposicoes, { sentido: "neutro" }), { html: `${inteiro(n.compareceram.valor)} com presença · ${inteiro(n.faltaram.valor)} com falta` }], "Reposições marcadas para o período"),
        );
    }
    if (bloqueado(d.avaliacoes)) cards.push(cartaoBloqueado("fa-star-half-alt", "Média das avaliações", d.avaliacoes.mensagem));
    else {
        const a = d.avaliacoes;
        const nota = (v) => num(v, 1);
        cards.push(cartaoLink("avaliacoes", "fa-star-half-alt", "Média das avaliações", a.media.valor === null ? "—" : nota(a.media.valor),
            [comp(a.media, { formato: nota }), { html: `${plural(a.notas.valor, "nota", "notas")} em ${plural(a.avaliacoes.valor, "avaliação", "avaliações")}` }], "Média simples das notas lançadas nas avaliações com data no período, sem os pesos"));
    }
    $("#pg_periodo").html(cards.join(""));
    $("#pg_texto_periodo").text(`· ${dataBr(per.ini)} a ${dataBr(per.fim)}, comparado com ${dataBr(per.anterior.ini)} a ${dataBr(per.anterior.fim)}`);
}

function desenharExtra(x) {
    if (bloqueado(x)) {
        return $("#pg_extra").html([["fa-running", "Atividades em andamento"], ["fa-id-card", "Matrículas"], ["fa-chair", "Vagas"]].map(([i, r]) => cartaoBloqueado(i, r, x.mensagem)).join(""));
    }
    $("#pg_extra").html([
        cartaoLink("extra_andamento", "fa-running", "Atividades em andamento", inteiro(x.em_andamento), [x.aulas_encerradas ? { html: `${inteiro(x.aulas_encerradas)} com as aulas encerradas, sem concluir` } : null], "Entre a primeira e a última aula"),
        cartaoLink("extra_iniciar", "fa-hourglass-start", "Atividades a iniciar", inteiro(x.a_iniciar), [x.sem_aulas ? { html: `${inteiro(x.sem_aulas)} ainda sem aulas` } : null], "Primeira aula depois de hoje"),
        cartaoLink("extra_matriculas", "fa-id-card", "Matrículas", inteiro(x.matriculas), [{ html: "nas atividades abertas" }], "Matrículas ativas nas atividades que ainda têm aulas"),
        cartaoLink("extra_vagas", "fa-chair", "Vagas", inteiro(x.vagas), [{ html: `em ${plural(x.com_vagas, "atividade", "atividades")}` }], "Só as atividades com capacidade informada e aulas por vir"),
    ].join(""));
}

// ---------- Gráficos ----------

const semAcesso = (x) => `<p class="ti-vazio"><i class="fas fa-lock mr-1" aria-hidden="true"></i> Sem permissão para ver. <button type="button" class="ti-kpi-bloqueado" data-aviso="${escapar(x.mensagem)}">Ver o caminho da permissão</button></p>`;

/** Prepara a caixa do gráfico: cadeado, vazio ou o canvas (com o resumo em texto para leitor de tela). */
function caixa(alvo, id, bloco, itens, vazio, descricao, altura) {
    apagarGrafico(id);
    if (bloqueado(bloco)) { $(alvo).html(semAcesso(bloco)); return false; }
    if (!itens.length) { $(alvo).html(`<p class="ti-vazio">${vazio}</p>`); return false; }
    $(alvo).html(`<div class="ti-grafico" style="height:${altura}px"><canvas id="${id}" role="img" aria-label="${escapar(descricao)}"></canvas></div>`);
    return true;
}
const alturaBarras = (qtd) => Math.max(120, Math.min(330, 46 + qtd * 34));
/** Nome no eixo do gráfico: cabe na largura da tela (o nome inteiro aparece ao tocar na barra). */
const curto = (t) => { const max = window.innerWidth < 576 ? 18 : 30; return t.length > max ? `${t.slice(0, max - 1)}…` : t; };

function barras(id, itens, valor, cor, tooltip, ticks) {
    grafico(id, {
        type: "horizontalBar",
        data: { labels: itens.map((x) => curto(x.nome || x.descricao)), datasets: [{ data: itens.map(valor), backgroundColor: cor, hoverBackgroundColor: COR.tooltip, maxBarThickness: 20 }] },
        options: {
            maintainAspectRatio: false, legend: { display: false },
            tooltips: tooltipMarca({ callbacks: { title: (t) => itens[t[0].index].nome || itens[t[0].index].descricao, label: (t) => tooltip(itens[t.index]) } }),
            scales: { xAxes: eixoY({ maxTicksLimit: 6, ...ticks }), yAxes: eixoX({ fontSize: 11 }) },
        },
    });
}

function desenharGraficos({ turmas: t, chamadas: c }) {
    const status = t.contratos_status || [];
    if (caixa("#pg_caixa_status", "pg_grafico_status", t, status, "Nenhum aluno ativo nas turmas em andamento e a iniciar.",
        `Contratos por status: ${status.map((x) => `${x.nome} ${x.quantidade}`).join(", ")}`, alturaBarras(status.length))) {
        barras("pg_grafico_status", status, (x) => x.quantidade, COR.atual, (x) => `${plural(x.quantidade, "contrato", "contratos")} (${pct((x.quantidade / t.alunos) * 100)})`, { precision: 0, callback: (v) => num(v, 0) });
    }
    const ocupacao = t.ocupacao_turmas || [];
    if (caixa("#pg_caixa_ocupacao", "pg_grafico_ocupacao", t, ocupacao, "Nenhuma turma em andamento com capacidade informada.",
        `Ocupação por turma: ${ocupacao.map((x) => `${x.descricao} ${pct(x.ocupacao)}`).join(", ")}`, alturaBarras(ocupacao.length))) {
        barras("pg_grafico_ocupacao", ocupacao, (x) => x.ocupacao, COR.atual, (x) => [`${pct(x.ocupacao)} ocupada`, `${inteiro(x.alunos)} de ${plural(x.capacidade, "lugar", "lugares")}`], { suggestedMax: 100, callback: (v) => `${num(v, 0)}%` });
    }
    const semanas = c.semanas || [];
    if (caixa("#pg_caixa_semanas", "pg_grafico_semanas", c, semanas, "Nenhuma chamada lançada no período.",
        `Frequência por semana: ${semanas.map((x) => `semana de ${dataBr(x.semana)} ${x.frequencia === null ? "sem base" : pct(x.frequencia)}`).join(", ")}`, 230)) {
        grafico("pg_grafico_semanas", {
            type: "bar",
            data: { labels: semanas.map((x) => dataBr(x.semana).slice(0, 5)), datasets: [{ data: semanas.map((x) => x.frequencia), backgroundColor: COR.atual, hoverBackgroundColor: COR.tooltip, maxBarThickness: 36 }] },
            options: {
                maintainAspectRatio: false, legend: { display: false },
                tooltips: tooltipMarca({
                    callbacks: {
                        title: (l) => `Semana de ${dataBr(semanas[l[0].index].semana)}`,
                        label: (l) => { const x = semanas[l.index]; return [`${x.frequencia === null ? "—" : pct(x.frequencia)} de frequência`, `${plural(x.presencas, "presença", "presenças")} e ${plural(x.faltas, "falta", "faltas")}`, `${plural(x.justificadas, "justificada", "justificadas")}`]; },
                    },
                }),
                scales: { xAxes: eixoX({ maxRotation: 0, autoSkip: true }), yAxes: eixoY({ min: 0, max: 100, maxTicksLimit: 6, callback: (v) => `${num(v, 0)}%` }) },
            },
        });
    }
}

// ---------- Listas para agir ----------

const selo = (tipo, texto) => `<span class="ti-selo ti-selo-${tipo}">${texto}</span>`;
const item = (link, titulo, selos, linha) => `<li class="ti-proj"><div class="ti-proj-topo"><a class="ti-proj-nome" ${link}>${escapar(titulo)}</a>${selos}</div><span class="ti-sub">${linha}</span></li>`;
const partes = (...textos) => textos.filter(Boolean).map(escapar).join(" · ");
const linkTela = (rota) => `href="${escapar(`${base()}/${rota}`)}"`;
const quando = (a) => `${diaDaSemana(a.data)}, ${dataBr(a.data)}${a.hora ? ` às ${a.hora}` : ""}`;

function lista(chave, bloco, itens, desenhar, vazio, total) {
    const ver = $(`.pg-ver[data-abrir="${chave}"]`);
    const rotulo = $(`#pg_titulo_${chave} small`);
    ver.toggleClass("d-none", bloqueado(bloco) || !itens.length);
    rotulo.text(!bloqueado(bloco) && total ? `· ${total}` : "");
    if (bloqueado(bloco)) return $(`#pg_lista_${chave}`).html(semAcesso(bloco));
    $(`#pg_lista_${chave}`).html(itens.length ? `<ul class="ti-projetos">${itens.map(desenhar).join("")}</ul>` : `<p class="ti-vazio">${vazio}</p>`);
}

function desenharListas({ turmas: t, chamadas: c }) {
    const de = (b, k) => (bloqueado(b) ? { itens: [], total: 0 } : b[k]);
    // Aula de hoje abre a chamada; aula futura (a chamada ainda não pode ser lançada) abre a turma nas Pautas
    lista("proximas", c, de(c, "proximas").itens, (a) => item(
        a.hoje === "S" ? linkTela(`pedagogia/pautas/chamada/${a.codigo}`) : `href="#" data-pautas-turma="${escapar(a.nome_turma)}"`,
        a.nome_turma, a.hoje === "S" ? selo("aviso", a.situacao === "LANCADA" ? "Hoje · lançada" : "Hoje") : "", partes(quando(a), a.nome_disciplina, a.nome_professor),
    ), "Nenhuma aula de hoje em diante.");
    lista("atrasadas", c, de(c, "atrasadas").itens, (a) => item(linkTela(`pedagogia/pautas/chamada/${a.codigo}`), a.nome_turma, selo("alerta", `há ${plural(a.dias, "dia", "dias")}`),
        partes(quando(a), a.nome_disciplina, a.nome_professor)), "Nenhuma chamada atrasada.", de(c, "atrasadas").total && plural(de(c, "atrasadas").total, "aula", "aulas"));
    lista("sem_contato", c, de(c, "sem_contato").itens, (f) => item(`href="#" data-contrato="${escapar(f.contrato)}"`, f.nome_aluno || `Contrato ${f.contrato}`,
        (f.evasao === "S" ? selo("alerta", "Em evasão") : "") + (Number(f.faltas_consecutivas) > 1 ? selo("aviso", `${inteiro(f.faltas_consecutivas)} faltas seguidas`) : ""),
        partes(`Faltou em ${dataBr(f.data)}`, f.nome_disciplina, f.nome_turma, `contrato ${f.contrato}`)),
    "Nenhuma falta sem contato no período.", de(c, "sem_contato").total && `${plural(de(c, "sem_contato").total, "falta", "faltas")} no período, sem justificativa nem reposição`);
    const turma = (x, selos) => item(linkTela(`pedagogia/cadastros/turmas/view/${x.codigo}`), x.descricao, selos,
        partes(x.nome_curso !== x.descricao && x.nome_curso, `${plural(x.alunos, "aluno", "alunos")}${x.capacidade ? ` de ${inteiro(x.capacidade)}` : ""}`, `${x.andamento === "A_INICIAR" ? "começa" : "começou"} em ${dataBr(x.data_inicio)}`, x.data_termino && `término ${dataBr(x.data_termino)}`));
    lista("com_vagas", t, de(t, "com_vagas").itens, (x) => turma(x, selo("neutro", plural(x.vagas, "vaga", "vagas")) + (x.andamento === "A_INICIAR" ? selo("neutro", "A iniciar") : "")),
        "Nenhuma turma aberta para matrícula com vaga.", de(t, "com_vagas").total && plural(de(t, "com_vagas").total, "turma", "turmas"));
    lista("terminando", t, de(t, "terminando").itens, (x) => turma(x, selo("aviso", x.data_termino === dia() ? "Termina hoje" : `Termina em ${dataBr(x.data_termino).slice(0, 5)}`)),
        "Nenhuma turma termina nos próximos 30 dias.", de(t, "terminando").total && plural(de(t, "terminando").total, "turma", "turmas"));
}

// ---------- Carga ----------

function preencher(alvo, itens, salvo) {
    $(alvo).append((itens || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join(""));
    if (salvo && $(alvo).find("option").filter((_, o) => o.value === String(salvo)).length) $(alvo).val(String(salvo));
}

async function carregar({ opcoes = false } = {}) {
    const meu = ++pedido;
    guardarSalvos(CHAVE, filtros);
    $("#pg_atualizar i").addClass("fa-spin");
    $("#pg_resumo").text("Calculando…");
    const params = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v));
    if (opcoes) params.set("opcoes", "1");
    const r = await consultar(`/pedagogia/painel?${params}`);
    if (meu !== pedido) return r;
    $("#pg_atualizar i").removeClass("fa-spin");
    if (!r.ok || !r.dados) {
        dados = null;
        $("#pg_resumo").text("");
        // Nada do cálculo anterior fica na tela com outros filtros
        $("#pg_hoje, #pg_periodo, #pg_extra").html("");
        $("#pg_texto_periodo").text("");
        ["status", "ocupacao", "semanas"].forEach((g) => { apagarGrafico(`pg_grafico_${g}`); $(`#pg_caixa_${g}`).html('<p class="ti-vazio">Sem dados.</p>'); });
        ["proximas", "atrasadas", "sem_contato", "com_vagas", "terminando"].forEach((l) => lista(l, null, [], null, "Sem dados."));
        avisar(escapar([404, 422, 503].includes(r.status) && r.mensagem ? r.mensagem : "Não foi possível calcular os números agora. Tente novamente."), "Dashboard da Pedagogia");
        return r;
    }
    dados = r.dados;
    $("#pg_bi").toggleClass("d-none", !dados.bi).attr("href", dados.bi || null);
    desenharHoje(dados);
    desenharPeriodo(dados);
    desenharGraficos(dados);
    desenharListas(dados);
    desenharExtra(dados.extra);
    $("#pg_texto_extra").text(`· ativas e não concluídas${filtros.curso ? " (o filtro de curso não vale aqui)" : ""}`);
    const texto = (id, padrao) => ($(id).val() ? $(id).find("option:selected").text() : padrao);
    $("#pg_resumo").text([texto("#pg_empresa", "Todas as suas empresas"), texto("#pg_curso", "todos os cursos"), texto("#pg_professor", "todos os professores")].join(" · "));
    return r;
}

$(async function () {
    const salvos = lerSalvos(CHAVE);
    if (PERIODOS.includes(salvos.periodo)) filtros.periodo = salvos.periodo;
    marcarSegmento(".pg-periodo", "periodo", filtros.periodo);

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };
    ligarSegmentos(".pg-periodo", "periodo", (v) => { filtros.periodo = v; recarregar(); });
    $("#pg_atualizar").on("click", () => carregar());
    $(document).on("change", ".pg-filtro", function () { filtros[$(this).data("campo")] = $(this).val() || ""; recarregar(); });

    $(document).on("click", ".tela-inicial [data-abrir]", function (e) {
        e.preventDefault();
        if (dados && ABRIR[$(this).data("abrir")]) ABRIR[$(this).data("abrir")]();
    });
    $(document).on("keydown", ".ti-kpi-link[data-abrir]", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(this).trigger("click"); }
    });
    $(document).on("click", ".ti-kpi-bloqueado", function () { avisar($(this).attr("data-aviso")); });
    $(document).on("click", "[data-pautas-turma]", function (e) { e.preventDefault(); abrirPautas({ texto: $(this).attr("data-pautas-turma"), data_de: dia() }); });
    $(document).on("click", "[data-contrato]", function (e) {
        e.preventDefault();
        abrirPresencas({ texto: String($(this).attr("data-contrato")), presenca: "FALTAS", situacao: "FALTA", contato: "N", ...noPeriodo() });
    });

    // A 1ª carga traz as listas de curso e professor; com filtros guardados, eles só valem se ainda estiverem na lista
    await carregarEmpresas("#pg_empresa", salvos.empresa);
    filtros.empresa = $("#pg_empresa").val() || "";
    const r = await carregar({ opcoes: true });
    if (r.ok && r.dados && r.dados.opcoes) {
        preencher("#pg_curso", r.dados.opcoes.cursos, salvos.curso);
        preencher("#pg_professor", r.dados.opcoes.professores, salvos.professor);
        filtros.curso = $("#pg_curso").val() || "";
        filtros.professor = $("#pg_professor").val() || "";
        if (filtros.curso || filtros.professor) carregar();
    }
});
