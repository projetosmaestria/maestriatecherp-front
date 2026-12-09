/*
 * Projetos > Horas > Carga de trabalho (app/Views/project/workload/index.php, estilos em dist/css/carga_trabalho.css).
 * Grade pessoa × semana (ou dia), somando todos os projetos, nas cores do cronograma: verde até 80% da capacidade,
 * amarelo de 80% a 100%, vermelho acima, cinza em ausência, férias ou feriado. A carga são as horas que faltam das
 * tarefas abertas (previstas − apontadas), espalhadas de hoje até o prazo; a tarefa atrasada cai em hoje.
 * O clique na célula lista as tarefas da pessoa no período (as de projetos que o usuário não vê vêm como "Outros
 * projetos"). Filtros no sessionStorage. API: GET /projeto_carga, /projeto_carga/detalhe e /projeto_carga/empresas
 * (1047.01). Decisões 10 a 12 da etapa 5 em ../api/docs/projetos/gestao_projetos_decisoes.md.
 */
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { buscarColaborador, nomeColaborador } from "../../helpers/buscas/colaborador.js";
import { configBuscaProjeto } from "../../helpers/buscas/financeiro.js";

const CHAVE = "saxweb:project/workload:filtros";
const base = () => window.base_url || "";
const DIA = 86400000;

const estado = { colaborador: null, projeto: null, empresa: "", inicio: "", fim: "", escala: "semana", dados: null };
let requisicao = 0;

// ---------------------------------------------------------------- datas e textos
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const paraDia = (s) => Math.round(Date.parse(`${String(s).slice(0, 10)}T00:00:00Z`) / DIA);
const paraData = (n) => new Date(n * DIA).toISOString().slice(0, 10);
const dataBr = (s) => (s ? String(s).slice(0, 10).split("-").reverse().join("/") : "");
const dataCurta = (s) => (s ? dataBr(s).slice(0, 5) : "");
const hoje = () => new Date().toLocaleDateString("sv-SE");
const segunda = (d) => d - ((new Date(d * DIA).getUTCDay() + 6) % 7);
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const horas = (min) => {
    const m = Math.round(Number(min) || 0);
    const h = Math.floor(m / 60);
    return m % 60 ? `${h}h${String(m % 60).padStart(2, "0")}` : `${h}h`;
};
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Período padrão: 8 semanas a partir da semana atual, ou 14 dias a partir de hoje. */
function periodoPadrao(escala) {
    const h = paraDia(hoje());
    if (escala === "dia") return { inicio: paraData(h), fim: paraData(h + 13) };
    const a = segunda(h);
    return { inicio: paraData(a), fim: paraData(a + 8 * 7 - 1) };
}

/** Cor da célula (a mesma regra do cronograma, visão Equipe). */
function classe(c) {
    if (c.passado) return "cg-passado";
    if (c.capacidade <= 0) return c.carga > 0 ? "cg-sobre" : c.ausencia ? "cg-ausente" : "cg-vazio";
    const taxa = c.carga / c.capacidade;
    return taxa > 1 ? "cg-sobre" : taxa > 0.8 ? "cg-cheio" : "cg-livre";
}

// ---------------------------------------------------------------- filtros
function salvar() {
    sessionStorage.setItem(CHAVE, JSON.stringify({ colaborador: estado.colaborador, projeto: estado.projeto, empresa: estado.empresa, inicio: estado.inicio, fim: estado.fim, escala: estado.escala }));
}

function parametros() {
    const p = new URLSearchParams({ escala: estado.escala });
    if (estado.inicio) p.set("inicio", estado.inicio);
    if (estado.fim) p.set("fim", estado.fim);
    if (estado.colaborador) p.set("colaborador", estado.colaborador.codigo);
    if (estado.projeto) p.set("projeto", estado.projeto.codigo);
    if (estado.empresa) p.set("empresa", estado.empresa);
    return p;
}

function textoFiltros() {
    const partes = [];
    if (estado.colaborador) partes.push(`Colaborador: ${estado.colaborador.nome}`);
    if (estado.empresa) partes.push(`Empresa: ${$("#filtro_empresa option:selected").text()}`);
    if (estado.projeto) partes.push(`Projeto: ${estado.projeto.nome}`);
    return partes.join(" · ");
}

function mostrarFiltros() {
    $("#filtro_colaborador_texto").val(estado.colaborador ? estado.colaborador.nome : "");
    $("#filtro_projeto_texto").val(estado.projeto ? estado.projeto.nome : "");
    $("#filtro_empresa").val(estado.empresa);
    $("#filtro_inicio").val(estado.inicio);
    $("#filtro_fim").val(estado.fim);
    $("#filtro_escala").val(estado.escala);
}

// ---------------------------------------------------------------- carregar e desenhar
async function carregar() {
    salvar();
    const minha = ++requisicao;
    const r = await api_requisicao("GET", `/projeto_carga?${parametros()}`);
    if (minha !== requisicao) return;
    if (!r.ok) {
        avisarErroApi(r, "Não foi possível calcular a carga de trabalho");
        $("#cg_quadro").html('<div class="text-center text-muted py-5">Não foi possível calcular a carga agora. Tente de novo.</div>');
        $("#cg_resumo").text("");
        return;
    }
    estado.dados = r.dados;
    // A API alinha o período (semana de segunda a domingo; limite de colunas): a tela mostra o que valeu
    estado.inicio = r.dados.periodo.inicio;
    estado.fim = r.dados.periodo.fim;
    $("#filtro_inicio").val(estado.inicio);
    $("#filtro_fim").val(estado.fim);
    salvar();
    desenhar();
}

function rotuloColuna(col, escala, h) {
    if (escala === "dia") {
        const d = new Date(`${col.inicio}T00:00:00Z`).getUTCDay();
        return `${dataCurta(col.inicio)}<small>${SEMANA[d]}${col.inicio === h ? " · hoje" : ""}</small>`;
    }
    const atual = col.inicio <= h && col.fim >= h;
    return `${dataCurta(col.inicio)} a ${dataCurta(col.fim)}<small>${atual ? "semana atual" : "semana"}</small>`;
}

function textoCelula(c) {
    const pct = c.percentual !== null && c.percentual !== undefined ? `${c.percentual}%` : c.carga > 0 ? "sem capacidade" : "";
    return `<span>${horas(c.carga)} / ${horas(c.capacidade)}</span>${pct ? `<span class="cg-pct">${pct}</span>` : ""}`;
}

function dicaCelula(p, col, c) {
    const linhas = [`${p.nome} · ${col.inicio === col.fim ? dataBr(col.inicio) : `${dataBr(col.inicio)} a ${dataBr(col.fim)}`}`];
    if (c.passado) return [...linhas, "Já passou: a carga conta de hoje em diante."].join("\n");
    linhas.push(`Carga (horas que faltam): ${horas(c.carga)} em ${plural(c.tarefas, "tarefa", "tarefas")}`);
    linhas.push(`Capacidade: ${horas(c.capacidade)}${c.jornada && c.jornada !== c.capacidade ? ` (jornada ${horas(c.jornada)})` : ""}`);
    if (c.atrasadas) linhas.push(`${plural(c.atrasadas, "tarefa atrasada", "tarefas atrasadas")} (o que falta conta em hoje)`);
    if (c.motivos && c.motivos.length) linhas.push(...c.motivos);
    return linhas.join("\n");
}

function desenhar() {
    const d = estado.dados;
    if (!d) return;
    const h = d.periodo.hoje;
    const escala = d.periodo.escala;
    const resumo = [`${plural(d.pessoas.length, "pessoa", "pessoas")}`, `${dataBr(d.periodo.inicio)} a ${dataBr(d.periodo.fim)}`];
    if (d.pessoas.length) resumo.push(`carga ${horas(d.total.carga)} de ${horas(d.total.capacidade)}${d.total.percentual !== null ? ` (${d.total.percentual}%)` : ""}`);
    if (d.total.acima) resumo.push(`${plural(d.total.acima, "período", "períodos")} acima da capacidade`);
    if (d.total.atrasadas) resumo.push(plural(d.total.atrasadas, "tarefa atrasada", "tarefas atrasadas"));
    const filtros = textoFiltros();
    $("#cg_resumo").text(resumo.join(" · ") + (filtros ? ` · ${filtros}` : ""));
    if (!d.pessoas.length) {
        $("#cg_quadro").html(`<div class="text-center text-muted py-5"><i class="fas fa-users fa-2x mb-2 d-block" aria-hidden="true"></i>
            Ninguém com jornada ou tarefa aberta com horas para os filtros escolhidos.</div>`);
        legenda();
        return;
    }
    const cab = d.colunas.map((col) => `<th scope="col" class="${col.inicio <= h && col.fim >= h ? "hoje" : ""}">${rotuloColuna(col, escala, h)}</th>`).join("");
    const linhas = d.pessoas.map((p, i) => {
        const sub = [];
        if (p.jornada_padrao) sub.push("jornada padrão");
        if (p.atrasadas) sub.push(`<span class="text-danger">${plural(p.atrasadas, "atrasada", "atrasadas")}</span>`);
        const celulas = p.celulas.map((c, k) => {
            const col = d.colunas[k];
            const icones = `${c.atrasadas ? '<i class="fas fa-exclamation-triangle cg-atraso" aria-hidden="true"></i>' : ""}${c.motivos && c.motivos.length && !c.passado ? '<i class="fas fa-umbrella-beach cg-aus" aria-hidden="true"></i>' : ""}`;
            return `<td><button type="button" class="cg-celula ${classe(c)}${c.passado ? " cg-fixa" : ""}" data-p="${i}" data-c="${k}" title="${esc(dicaCelula(p, col, c))}"
                aria-label="${esc(dicaCelula(p, col, c).replace(/\n/g, ". "))}">${icones}${c.passado ? "<span>—</span>" : textoCelula(c)}</button></td>`;
        }).join("");
        const t = p.total;
        return `<tr><th scope="row" class="cg-pessoa"><div class="cg-pessoa-nome" title="${esc(p.nome)}">${esc(p.nome)}</div>${sub.length ? `<div class="cg-pessoa-sub">${sub.join(" · ")}</div>` : ""}</th>
            ${celulas}<td class="cg-total"><button type="button" class="cg-celula" data-p="${i}" data-c="total" title="${esc(`${p.nome}: total do período`)}">${textoCelula(t)}</button></td></tr>`;
    }).join("");
    const rodape = d.totais.map((t) => `<td><div class="cg-celula cg-fixa">${textoCelula(t)}</div></td>`).join("");
    $("#cg_quadro").html(`<table class="cg-tabela cg-escala-${escala}">
        <thead><tr><th scope="col" class="cg-pessoa">Pessoa</th>${cab}<th scope="col">Total</th></tr></thead>
        <tbody>${linhas}</tbody>
        <tfoot><tr><th scope="row" class="cg-pessoa">Total do período</th>${rodape}<td><div class="cg-celula cg-fixa">${textoCelula(d.total)}</div></td></tr></tfoot>
    </table>`);
    legenda();
    // Começa mostrando a coluna de hoje (escala dia com o período começando antes)
    const atual = document.querySelector("#cg_quadro thead th.hoje");
    if (atual) {
        const quadro = document.getElementById("cg_quadro");
        const fixa = document.querySelector("#cg_quadro thead th.cg-pessoa");
        quadro.scrollLeft = Math.max(0, atual.offsetLeft - (fixa ? fixa.offsetWidth : 0));
    }
}

function legenda() {
    const cor = (c, t) => `<span><i class="cor" style="background:${c}"></i>${t}</span>`;
    $("#cg_legenda").html([
        cor("#c6ecd2", "Até 80% da capacidade"), cor("#fbe3a6", "De 80% a 100%"), cor("#f5b5b0", "Acima da capacidade"),
        cor("#d9dee4", "Ausência, férias ou feriado"),
        '<span><i class="fas fa-exclamation-triangle text-danger"></i>Tarefa atrasada (o que falta conta em hoje)</span>',
        '<span><i class="fas fa-umbrella-beach"></i>Ausência, férias ou feriado em parte do período</span>',
        "<span>Capacidade de hoje em diante: jornada menos ausências, férias e feriados (Horas &gt; Capacidade da equipe)</span>",
    ].join(""));
}

// ---------------------------------------------------------------- tarefas da célula
function modal() {
    let $m = $("#cg_modal");
    if (!$m.length) {
        $m = $(`<div class="modal fade" id="cg_modal" tabindex="-1" role="dialog" aria-labelledby="cg_modal_titulo" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-scrollable" role="document"><div class="modal-content">
                <div class="modal-header"><h5 class="modal-title" id="cg_modal_titulo"></h5>
                    <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button></div>
                <div class="modal-body" id="cg_modal_corpo"></div>
                <div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-dismiss="modal">Fechar</button></div>
            </div></div></div>`).appendTo("body");
    }
    return $m;
}

async function abrirDetalhe(p, inicio, fim) {
    const $m = modal();
    const periodo = inicio === fim ? dataBr(inicio) : `${dataBr(inicio)} a ${dataBr(fim)}`;
    $("#cg_modal_titulo").text(`${p.nome} · ${periodo}`);
    $("#cg_modal_corpo").html('<div class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando as tarefas...</div>');
    $m.modal("show");
    const r = await api_requisicao("GET", `/projeto_carga/detalhe?${new URLSearchParams({ colaborador: p.codigo, inicio, fim })}`);
    if (!r.ok) {
        $m.modal("hide");
        return avisarErroApi(r, "Não foi possível listar as tarefas");
    }
    const d = r.dados;
    const pct = d.capacidade > 0 ? ` (${Math.round((d.carga / d.capacidade) * 100)}%)` : "";
    let html = `<div class="cg-det-resumo"><span>Carga: <b>${horas(d.carga)}</b>${pct}</span><span>Capacidade: <b>${horas(d.capacidade)}</b></span>
        <span>${plural(d.tarefas.length + (d.outros ? d.outros.tarefas : 0), "tarefa", "tarefas")}</span></div>`;
    if (d.ausencias.length) {
        html += `<ul class="cg-det-ausencias">${d.ausencias.map((a) => `<li>${dataBr(a.data)}: ${esc(a.motivo)}${a.capacidade > 0 ? ` (capacidade ${horas(a.capacidade)})` : ""}</li>`).join("")}</ul>`;
    }
    if (!d.tarefas.length && !d.outros) {
        html += '<p class="text-muted mb-0">Nenhuma hora a fazer neste período.</p>';
    } else {
        html += '<ul class="cg-det-lista">';
        for (const t of d.tarefas) {
            const sub = [`${t.projeto_id} - ${esc(t.nome_projeto)}`, t.papel === "A" ? "auxiliar" : "responsável"];
            if (t.titulo_mae) sub.push(`subtarefa de ${esc(t.titulo_mae)}`);
            html += `<li class="cg-det-item${t.atrasada ? " atrasada" : ""}"><div>
                <div class="cg-det-titulo"><a href="${base()}/project/tasks/view/${t.id}">${t.id} - ${esc(t.titulo)}</a>
                    ${t.atrasada ? '<span class="badge badge-danger ml-1">Atrasada</span>' : ""}</div>
                <div class="cg-det-sub">${sub.join(" · ")}</div>
                <div class="cg-det-sub">Prazo ${dataBr(t.prazo)}${t.atrasada ? " (o que falta conta em hoje)" : ""}</div></div>
                <div class="cg-det-horas"><b>${horas(t.minutos_periodo)}</b>no período · faltam ${horas(t.faltam)}</div></li>`;
        }
        if (d.outros) {
            const o = d.outros;
            html += `<li class="cg-det-item outros"><div><div class="cg-det-titulo"><i class="fas fa-lock mr-1 text-muted" aria-hidden="true"></i>Outros projetos</div>
                <div class="cg-det-sub">${plural(o.tarefas, "tarefa", "tarefas")} em ${plural(o.projetos, "projeto", "projetos")} de que você não participa${o.atrasadas ? ` · ${plural(o.atrasadas, "atrasada", "atrasadas")}` : ""}</div></div>
                <div class="cg-det-horas"><b>${horas(o.minutos_periodo)}</b>no período</div></li>`;
        }
        html += "</ul>";
    }
    $("#cg_modal_corpo").html(html);
}

// ---------------------------------------------------------------- eventos
function mudarPeriodo(sentido) {
    const a = paraDia(estado.inicio);
    const b = paraDia(estado.fim);
    const passo = (b - a + 1) * sentido;
    estado.inicio = paraData(a + passo);
    estado.fim = paraData(b + passo);
    mostrarFiltros();
    carregar();
}

let espera = null;
const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };

async function carregarEmpresas() {
    const r = await api_requisicao("GET", "/projeto_carga/empresas");
    if (!r.ok) return;
    const $s = $("#filtro_empresa");
    for (const e of r.dados) $s.append(new Option(`${e.filial} - ${e.nome}`, String(e.filial)));
    $s.val(estado.empresa);
    if ($s.val() !== estado.empresa) { estado.empresa = ""; $s.val(""); }
}

$(async function () {
    let salvos = {};
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE) || "{}") || {}; } catch (e) { salvos = {}; }
    estado.escala = salvos.escala === "dia" ? "dia" : "semana";
    const padrao = periodoPadrao(estado.escala);
    estado.inicio = /^\d{4}-\d{2}-\d{2}$/.test(salvos.inicio || "") ? salvos.inicio : padrao.inicio;
    estado.fim = /^\d{4}-\d{2}-\d{2}$/.test(salvos.fim || "") ? salvos.fim : padrao.fim;
    estado.colaborador = salvos.colaborador && salvos.colaborador.codigo ? salvos.colaborador : null;
    estado.projeto = salvos.projeto && salvos.projeto.codigo ? salvos.projeto : null;
    estado.empresa = salvos.empresa ? String(salvos.empresa) : "";
    mostrarFiltros();
    await carregarEmpresas();
    carregar();

    $("#btnBuscarColaborador, #filtro_colaborador_texto").on("click", () => buscarColaborador({
        titulo: "Escolher o colaborador",
        aoSelecionar: (r) => { estado.colaborador = { codigo: Number(r.codigo), nome: `${r.codigo} - ${nomeColaborador(r)}` }; mostrarFiltros(); carregar(); },
        aoLimpar: () => { estado.colaborador = null; mostrarFiltros(); carregar(); },
        temValor: () => !!estado.colaborador,
    }));
    $("#btnBuscarProjeto, #filtro_projeto_texto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Escolher o projeto", filtros: true }),
        aoSelecionar: (r) => { estado.projeto = { codigo: Number(r.id_projeto), nome: `${r.id_projeto} - ${r.descricao}` }; mostrarFiltros(); carregar(); },
        aoLimpar: () => { estado.projeto = null; mostrarFiltros(); carregar(); },
        temValor: () => !!estado.projeto,
    }));
    $("#filtro_empresa").on("change", function () { estado.empresa = this.value; carregar(); });
    $("#filtro_inicio, #filtro_fim").on("change", function () {
        const v = this.value;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
        if (this.id === "filtro_inicio") estado.inicio = v; else estado.fim = v;
        if (estado.fim < estado.inicio) [estado.inicio, estado.fim] = [estado.fim, estado.inicio];
        recarregar();
    });
    $("#filtro_escala").on("change", function () {
        estado.escala = this.value === "dia" ? "dia" : "semana";
        Object.assign(estado, periodoPadrao(estado.escala));
        mostrarFiltros();
        carregar();
    });
    $("#btnAnterior").on("click", () => mudarPeriodo(-1));
    $("#btnProximo").on("click", () => mudarPeriodo(1));
    $("#btnHoje").on("click", () => { Object.assign(estado, periodoPadrao(estado.escala)); mostrarFiltros(); carregar(); });
    $("#btnLimparFiltros").on("click", () => {
        Object.assign(estado, { colaborador: null, projeto: null, empresa: "", escala: "semana" }, periodoPadrao("semana"));
        mostrarFiltros();
        carregar();
    });
    $("#cg_quadro").on("click", "button.cg-celula", function () {
        const d = estado.dados;
        const p = d && d.pessoas[Number(this.dataset.p)];
        if (!p) return;
        if (this.dataset.c === "total") return abrirDetalhe(p, d.periodo.inicio, d.periodo.fim);
        const c = p.celulas[Number(this.dataset.c)];
        const col = d.colunas[Number(this.dataset.c)];
        if (!c || !col || c.passado) return;
        // Na semana atual, os dias que já passaram não têm carga: o detalhe começa em hoje
        abrirDetalhe(p, col.inicio < d.periodo.hoje ? d.periodo.hoje : col.inicio, col.fim);
    });
    $(".cg-exportar").on("click", function (e) {
        e.preventDefault();
        const p = parametros();
        const filtros = textoFiltros();
        if (filtros) p.set("filtros_texto", filtros);
        location.href = `${base()}/project/workload/exportar/${this.dataset.formato}?${p}`;
    });
});
