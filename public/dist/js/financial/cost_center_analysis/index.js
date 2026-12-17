import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, moeda, dataBr, base } from "../../helpers/acoes_registro.js";
import { api_get } from "../../helpers/api/get.js";
import {
    selecaoMultipla, marcarSelecionados, selecionados, configBuscaPlanoFinanceiro, configBuscaCentroCusto, configBuscaProjeto,
} from "../../helpers/buscas/financeiro.js";

/*
 * Financeiro > Relatórios gerenciais > Análise por centro de custo (desktop FINANCEIRO/u_relAnaliseFinanceira.pas).
 * Recebimentos e pagamentos do período divididos pelo rateio, agrupados por centro de custo, plano financeiro ou
 * projeto, com o resultado (recebimentos − pagamentos). A API (/analise_centro_custo) monta tudo; esta tela cuida dos
 * filtros, dos cartões do resumo, da grid (analítico: títulos com a linha da natureza e do grupo; sintético: um total
 * por grupo) e da exportação.
 */

const CHAVE_FILTROS = "analise_centro_custo_filtros";
const NATUREZA = { recebimentos: "Recebimentos", pagamentos: "Pagamentos" };
const SITUACAO = { baixado: ["Baixado", "badge-success"], pendente: ["Pendente", "badge-warning"], perdido: ["Perdido", "badge-danger"] };
const LISTAS = { planos: "filtro_planos", centros: "filtro_centros", projetos: "filtro_projetos" };

let opcoes = null;
let tabela = null;
let ultimo = null;
// Enquanto aplicarFiltros preenche a tela, os eventos de change não recarregam a grid
let aplicando = false;

const padrao = () => {
    const p = (opcoes && opcoes.padroes) || {};
    return {
        tipo_data: p.tipo_data || "lancamento", data_inicial: p.data_inicial || "", data_final: p.data_final || "", filial: "",
        agrupar: p.agrupar || "centro_custo", tipo: "analitico", naturezas: "", situacao: p.situacao || "todas", texto: "",
        planos: [], centros: [], projetos: [],
    };
};
const textoSelecionado = (id) => ($(`#${id}`).val() ? $(`#${id} option:selected`).text().trim() : "");
const sinal = (v) => (Number(v) < 0 ? "ac-negativo" : Number(v) > 0 ? "ac-positivo" : "");
const inteiro = (v) => Number(v || 0).toLocaleString("pt-BR");
const plural = (n, um, varios) => `${inteiro(n)} ${Number(n) === 1 ? um : varios}`;

/** Naturezas que a grid mostra: a escolhida ou todas as liberadas. */
function naturezasDaTela(f = lerFiltrosTela()) {
    const liberadas = ((opcoes && opcoes.naturezas) || []).map((n) => n.valor);
    return f.naturezas && liberadas.includes(f.naturezas) ? [f.naturezas] : liberadas;
}

/* ---------------------------------------------------------------- filtros */

function lerFiltrosTela() {
    const f = {
        tipo_data: $("#filtro_tipo_data").val() || "lancamento",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        filial: $("#filtro_filial").val() || "",
        agrupar: $("#filtro_agrupar").val() || "centro_custo",
        tipo: $("#filtro_tipo").val() === "sintetico" ? "sintetico" : "analitico",
        naturezas: $("#filtro_naturezas").val() || "",
        situacao: $("#filtro_situacao").val() || "todas",
        texto: String($("#filtro_texto").val() || "").trim(),
    };
    for (const [nome, id] of Object.entries(LISTAS)) f[nome] = $(`#${id}`).hasClass("select2-hidden-accessible") ? selecionados($(`#${id}`)) : [];
    return f;
}

function parametros(f = lerFiltrosTela()) {
    const codigos = (lista) => lista.map((i) => i.codigo).join(",");
    const p = {
        tipo: f.tipo, agrupar: f.agrupar, tipo_data: f.tipo_data, data_inicial: f.data_inicial, data_final: f.data_final, filial: f.filial,
        naturezas: f.naturezas, situacao: f.situacao, texto: f.texto, planos: codigos(f.planos), centros: codigos(f.centros), projetos: codigos(f.projetos),
    };
    return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
}

/** Erro dos filtros que impede a consulta (a API valida de novo) ou "". */
function problemaDosFiltros(f = lerFiltrosTela()) {
    if (!opcoes || !opcoes.naturezas.length) return "Você não tem permissão para ver recebimentos (375.01) nem pagamentos (386.01).";
    if (!opcoes.empresas.length) return "Você não tem empresas liberadas para emitir esta análise.";
    if (!f.data_inicial || !f.data_final) return "Informe a data inicial e a final do período.";
    if (f.data_final < f.data_inicial) return "A data final é anterior à inicial.";
    const meses = (Number(f.data_final.slice(0, 4)) - Number(f.data_inicial.slice(0, 4))) * 12 + Number(f.data_final.slice(5, 7)) - Number(f.data_inicial.slice(5, 7)) + 1;
    const limite = (opcoes.limites && opcoes.limites.meses) || 60;
    if (meses > limite) return `Escolha um período de até ${limite / 12} anos.`;
    const max = (opcoes.limites && opcoes.limites.lista) || 200;
    for (const [nome, rotulo] of [["planos", "planos financeiros"], ["centros", "centros de custo"], ["projetos", "projetos"]]) {
        if (f[nome].length > max) return `Escolha até ${max} ${rotulo}.`;
    }
    return "";
}

function aplicarFiltros(f) {
    aplicando = true;
    const tem = (lista, valor) => (lista || []).some((o) => String(o.valor) === String(valor));
    $("#filtro_tipo_data").val(tem(opcoes.tipos_data, f.tipo_data) ? f.tipo_data : padrao().tipo_data);
    $("#filtro_data_inicial").val(/^\d{4}-\d{2}-\d{2}$/.test(f.data_inicial || "") ? f.data_inicial : padrao().data_inicial);
    $("#filtro_data_final").val(/^\d{4}-\d{2}-\d{2}$/.test(f.data_final || "") ? f.data_final : padrao().data_final);
    $("#filtro_filial").val(opcoes.empresas.some((e) => String(e.valor) === String(f.filial)) ? String(f.filial) : "");
    $("#filtro_agrupar").val(tem(opcoes.agrupamentos, f.agrupar) ? f.agrupar : padrao().agrupar);
    $("#filtro_tipo").val(f.tipo === "sintetico" ? "sintetico" : "analitico");
    $("#filtro_naturezas").val(tem(opcoes.naturezas, f.naturezas) ? f.naturezas : "");
    $("#filtro_situacao").val(tem(opcoes.situacoes, f.situacao) ? f.situacao : "todas");
    $("#filtro_texto").val(f.texto || "");
    for (const [nome, id] of Object.entries(LISTAS)) {
        if (nome === "projetos" && !opcoes.projeto) continue;
        marcarSelecionados($(`#${id}`), Array.isArray(f[nome]) ? f[nome] : []);
    }
    aplicando = false;
    contarMaisFiltros();
}

function contarMaisFiltros() {
    const f = lerFiltrosTela();
    const n = [f.naturezas, f.situacao !== "todas", f.planos.length, f.centros.length, f.projetos.length, f.texto].filter(Boolean).length;
    $(".mf-qtd").text(n || "").toggleClass("d-none", !n);
    return n;
}

function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela())); } catch (e) { /* armazenamento indisponível */ }
}
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

function descrever() {
    const f = lerFiltrosTela();
    const problema = problemaDosFiltros(f);
    $("#aviso_analise").text(problema).toggleClass("d-none", !problema);
    if (problema) {
        $("#resumo_filtros").text("");
        desenharCartoes(null);
        return;
    }
    const partes = [`${textoSelecionado("filtro_tipo_data")}: ${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`,
        f.filial ? textoSelecionado("filtro_filial") : "todas as empresas liberadas", naturezasDaTela(f).map((n) => NATUREZA[n]).join(" e ").toLowerCase()];
    if (f.situacao !== "todas") partes.push(textoSelecionado("filtro_situacao").toLowerCase());
    for (const [nome, rotulo] of [["centros", "centro de custo"], ["planos", "plano"], ["projetos", "projeto"]]) {
        if (f[nome].length === 1) partes.push(`${rotulo} ${f[nome][0].codigo} - ${f[nome][0].nome}`);
        else if (f[nome].length) partes.push(`${f[nome].length} ${rotulo === "plano" ? "planos" : rotulo === "projeto" ? "projetos" : "centros de custo"}`);
    }
    if (f.texto) partes.push(`busca "${f.texto}"`);
    $("#resumo_filtros").text(partes.join(" · "));
}

/* ---------------------------------------------------------------- cartões do resumo */

function cartaoNatureza(nat, s) {
    const classe = nat === "recebimentos" ? "ac-receber" : "ac-pagar";
    const baixado = nat === "recebimentos" ? "recebido" : "pago";
    return `<div class="ac-cartao ${classe}"><h2>${NATUREZA[nat]}</h2><div class="ac-valor">${moeda(s.valor)}</div>`
        + `<div class="ac-detalhe">${plural(s.titulos, "título", "títulos")} · ${baixado} ${moeda(s.valor_pago)} · em aberto ${moeda(s.em_aberto)}</div></div>`;
}

function desenharCartoes(d) {
    if (!d || !d.resumo) { $("#cartoes_resumo").html(""); return; }
    const r = d.resumo;
    const cartoes = (d.naturezas || []).filter((n) => r[n]).map((n) => cartaoNatureza(n, r[n]));
    if (r.resultado) {
        cartoes.push(`<div class="ac-cartao ac-resultado" title="Recebimentos − pagamentos"><h2>Resultado previsto</h2>`
            + `<div class="ac-valor ${sinal(r.resultado.previsto)}">${moeda(r.resultado.previsto)}</div>`
            + `<div class="ac-detalhe">Realizado (recebido − pago): <b class="${sinal(r.resultado.realizado)}">${moeda(r.resultado.realizado)}</b></div></div>`);
    } else if ((d.liberadas || []).length < 2) {
        cartoes.push('<div class="ac-cartao ac-resultado"><h2>Resultado</h2><div class="ac-detalhe">O resultado precisa das duas permissões: '
            + "recebimentos (375.01) e pagamentos (386.01).</div></div>");
    }
    $("#cartoes_resumo").html(cartoes.join(""));
}

/* ---------------------------------------------------------------- grid */

const valor = (v) => `<span class="grid-numero${Number(v) < 0 ? " text-danger" : ""}">${moeda(v)}</span>`;
const par = (rotulo, v, classe = "") => `<span class="ac-par ${classe}"><small>${rotulo}</small> ${moeda(v)}</span>`;
const codigoNome = (codigo, nome) => (Number(codigo) ? `${codigo} - ${nome || ""}`.replace(/ - $/, "") : "");

function celulaTitulo(t) {
    const doc = [t.documento || `Título ${t.codigo}`, t.parcela ? `parc. ${t.parcela}` : ""].filter(Boolean).join(" · ");
    const sub = [t.empresa_nome, t.competencia ? `Comp. ${t.competencia}` : ""].filter(Boolean).join(" · ");
    return `<div class="grid-titulo">${escapar(t.pessoa_nome)}</div><div class="grid-subtitulo">${escapar(doc)}${sub ? ` · ${escapar(sub)}` : ""}</div>`;
}

function celulaClassificacao(t, agrupar) {
    const itens = [
        agrupar !== "plano_financeiro" && t.plano_financeiro ? ["Plano", codigoNome(t.plano_financeiro, t.plano_financeiro_nome)] : null,
        agrupar !== "centro_custo" && t.centro_custo ? ["C. custo", codigoNome(t.centro_custo, t.centro_custo_nome)] : null,
        agrupar !== "projeto" && t.atividade_nome ? ["Projeto", t.atividade_nome] : null,
    ].filter(Boolean);
    return itens.length ? itens.map(([r, v]) => `<div class="grid-subtitulo"><b>${r}:</b> ${escapar(v)}</div>`).join("") : '<span class="text-muted">—</span>';
}

function celulaSituacao(t) {
    const [rotulo, classe] = SITUACAO[t.situacao] || [t.situacao, "badge-secondary"];
    return `<span class="badge ${classe}">${rotulo}</span>${t.data_pagamento ? `<div class="grid-subtitulo">${dataBr(t.data_pagamento)}</div>` : ""}`;
}

function celulaValor(t) {
    const rateio = t.rateio_percentual !== undefined && t.rateio_percentual !== null && Number(t.rateio_percentual) < 100
        ? `<div class="grid-subtitulo" title="Parte do rateio do título"><i class="fas fa-percentage"></i> ${Number(t.rateio_percentual).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%</div>` : "";
    return `${valor(t.valor)}${rateio}`;
}

function colunas(f = lerFiltrosTela()) {
    const num = "text-right text-nowrap";
    if (f.tipo === "sintetico") {
        const nats = naturezasDaTela(f);
        const cols = [{ rotulo: lerRotuloAgrupar(), classe: "grid-quebra", prioridade: 1, celula: (g) => `<div class="grid-titulo">${escapar(g.nome)}</div>`
            + `${g.com_rateio ? '<div class="grid-subtitulo"><i class="fas fa-percentage"></i> com títulos rateados</div>' : ""}` }];
        for (const n of nats) {
            const baixado = n === "recebimentos" ? "Recebido" : "Pago";
            cols.push({ rotulo: NATUREZA[n], classe: num, prioridade: n === "recebimentos" ? 2 : 3, celula: (g) => {
                const s = g[n] || { titulos: 0, valor: 0, valor_pago: 0, em_aberto: 0 };
                return `<span class="ac-par font-weight-bold">${moeda(s.valor)}</span>${par(baixado, s.valor_pago)}${par("Em aberto", s.em_aberto)}`
                    + `<span class="ac-par"><small>${plural(s.titulos, "título", "títulos")}</small></span>`;
            } });
        }
        if (nats.length === 2) {
            cols.push({ rotulo: "Resultado", titulo: "Recebimentos − pagamentos", classe: num, prioridade: 2, celula: (g) => (g.resultado
                ? `<span class="ac-par font-weight-bold ${sinal(g.resultado.previsto)}">${moeda(g.resultado.previsto)}</span>${par("Realizado", g.resultado.realizado, sinal(g.resultado.realizado))}`
                : "—") });
        }
        return cols;
    }
    return [
        { rotulo: "Cliente / fornecedor", classe: "grid-quebra", prioridade: 1, ordem: "pessoa_nome", celula: celulaTitulo },
        { rotulo: "Vencimento", classe: "text-nowrap", prioridade: 4, ordem: "vencimento", celula: (t) => dataBr(t.vencimento) },
        { rotulo: "Lançamento", classe: "text-nowrap", prioridade: 8, ordem: "data_lancamento", celula: (t) => dataBr(t.data_lancamento) },
        { rotulo: "Classificação", titulo: "Plano financeiro, centro de custo e projeto que não são o agrupamento", classe: "grid-quebra", prioridade: 7,
            celula: (t) => celulaClassificacao(t, f.agrupar) },
        { rotulo: "Situação", classe: "text-nowrap", prioridade: 6, ordem: "data_pagamento", celula: celulaSituacao },
        { rotulo: "Valor", classe: num, prioridade: 2, ordem: "valor", celula: celulaValor },
        { rotulo: "Pago / recebido", classe: num, prioridade: 5, ordem: "valor_pago", celula: (t) => valor(t.valor_pago) },
    ];
}

function lerRotuloAgrupar() {
    return $("#filtro_agrupar").val() === "nenhum" ? "Total" : textoSelecionado("filtro_agrupar") || "Grupo";
}

/**
 * Analítico: antes da primeira parte de cada natureza, a linha da natureza; antes da primeira parte de cada grupo dentro
 * da natureza, a linha do grupo com o subtotal (a API manda os subtotais dos grupos da página, por "natureza|grupo").
 */
function desenharGrupos(d) {
    if (!d || d.tipo !== "analitico" || !tabela) return;
    const visiveis = tabela.columns(":visible").count();
    let natAnterior = null;
    let grupoAnterior = null;
    tabela.rows({ page: "current" }).every(function () {
        const $no = $(this.node());
        const nat = $no.attr("data-natureza");
        const grupo = $no.attr("data-grupo");
        if (nat === undefined) return;
        const novos = [];
        if (nat !== natAnterior) {
            const s = (d.resumo || {})[nat] || {};
            novos.push(`<tr class="ac-natureza"><td colspan="${visiveis}">${NATUREZA[nat] || nat} · ${moeda(s.valor)}</td></tr>`);
            natAnterior = nat;
            grupoAnterior = null;
        }
        if (d.agrupar !== "nenhum" && grupo !== grupoAnterior) {
            const s = (d.subtotais || {})[`${nat}|${grupo}`] || {};
            const baixado = nat === "recebimentos" ? "recebido" : "pago";
            novos.push(`<tr class="ac-grupo"><td colspan="${visiveis}"><div>${escapar(d.agrupamento || "")}: ${escapar(s.nome || $no.attr("data-grupo-nome"))}</div>`
                + `<div class="ac-grupo-totais">${plural(s.titulos, "título", "títulos")} · ${baixado} ${moeda(s.valor_pago)} · em aberto ${moeda(s.em_aberto)}`
                + ` · <b>total ${moeda(s.valor)}</b></div></td></tr>`);
            grupoAnterior = grupo;
        }
        if (novos.length) $no.before(novos.join(""));
    });
}

async function consultar(params) {
    const busca = new URLSearchParams(params);
    const resposta = await fetch(`${api_url}/analise_centro_custo/?${busca}`, { method: "GET", headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados, mensagem: (dados && dados.message) || "" };
}

function montarGrid() {
    if (tabela) { tabela.destroy(); tabela = null; }
    const f = lerFiltrosTela();
    const cols = colunas(f);
    const ordens = cols.map((c) => c.ordem || null);
    $("#datatable-list-analise").html(`
        <table id="datatable-analise" class="table grid-padrao w-100">
            <thead><tr>${cols.map((c) => `<th class="${c.classe.replace(/text-nowrap|grid-quebra/g, "").trim()}"${c.titulo ? ` title="${escapar(c.titulo)}"` : ""}>${escapar(c.rotulo)}</th>`).join("")}</tr></thead>
            <tbody></tbody>
        </table>`);
    let pagina = null;
    tabela = $("#datatable-analise").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: f.tipo === "analitico",
        order: [],
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
        language: {
            ...IDIOMA_DATATABLE,
            processing: "Montando a análise…",
            emptyTable: "Nenhum título no período e nos filtros escolhidos.",
            lengthMenu: f.tipo === "sintetico" ? "_MENU_ grupos por página" : "_MENU_ títulos por página",
        },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        columnDefs: cols.map((c, i) => ({ targets: i, className: c.classe, orderable: !!c.ordem, responsivePriority: c.prioridade || i + 5 })),
        createdRow: (linha, dados, indice) => {
            const t = pagina && pagina.tipo === "analitico" && pagina.data[indice];
            if (t) $(linha).attr({ "data-natureza": t.natureza, "data-grupo": t.grupo_chave, "data-grupo-nome": t.grupo_nome });
        },
        drawCallback: () => { descrever(); desenharCartoes(ultimo); desenharGrupos(pagina); },
        ajax: (data, callback) => {
            const vazio = () => { ultimo = null; pagina = null; callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] }); };
            if (problemaDosFiltros()) { vazio(); return; }
            const params = { ...parametros(), offset: data.start, limit: data.length };
            const ordem = data.order && data.order[0];
            if (ordem && ordens[ordem.column]) Object.assign(params, { ordem: ordens[ordem.column], direcao: ordem.dir });
            consultar(params)
                .then((r) => {
                    if (!r.ok || !r.dados) {
                        vazio();
                        if (r.status === 422 && r.mensagem) toastr["warning"](r.mensagem);
                        else avisarErroApi(r, "Não foi possível montar a análise por centro de custo");
                        return;
                    }
                    ultimo = r.dados;
                    pagina = r.dados;
                    const total = Number(r.dados.total) || 0;
                    callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: (r.dados.data || []).map((o) => cols.map((c) => c.celula(o))) });
                })
                .catch((erro) => {
                    console.error("Análise por centro de custo:", erro);
                    vazio();
                    toastr["error"]("Não foi possível montar a análise por centro de custo agora. Tente novamente.");
                });
        },
    });
    // O modo responsivo esconde/mostra colunas: as linhas de natureza e de grupo acompanham as colunas visíveis
    tabela.on("responsive-resize", () => $("#datatable-analise tr.ac-natureza td, #datatable-analise tr.ac-grupo td").attr("colspan", tabela.columns(":visible").count()));
}

/* ---------------------------------------------------------------- opções */

const opcoesDe = (lista) => (lista || []).map((o) => `<option value="${escapar(o.valor)}">${escapar(o.texto)}</option>`).join("");

async function carregarOpcoes() {
    const r = await api_get("/analise_centro_custo/opcoes", {}).catch(() => null);
    const valida = r !== null && typeof r === "object" && Array.isArray(r.naturezas);
    if (!valida) {
        toastr["error"](String(r || "").includes("403")
            ? "Você não tem permissão para ver recebimentos (375.01) nem pagamentos (386.01)." : "Não foi possível carregar as opções da tela.");
    }
    opcoes = valida ? r : {
        naturezas: [], empresas: [], projeto: false, padroes: {}, limites: { meses: 60, lista: 200 },
        agrupamentos: [{ valor: "centro_custo", texto: "Centro de custo" }], tipos_data: [{ valor: "lancamento", texto: "Lançamento" }],
        situacoes: [{ valor: "todas", texto: "Todas" }],
    };
    $("#filtro_tipo_data").html(opcoesDe(opcoes.tipos_data));
    $("#filtro_agrupar").html(opcoesDe(opcoes.agrupamentos));
    $("#filtro_situacao").html(opcoesDe(opcoes.situacoes));
    $("#filtro_filial").html('<option value="">(Todas)</option>' + opcoesDe(opcoes.empresas));
    $("#filtro_naturezas").html((opcoes.naturezas.length > 1 ? '<option value="">Recebimentos e pagamentos</option>' : "")
        + opcoes.naturezas.map((n) => `<option value="${escapar(n.valor)}">Só ${escapar(n.texto.toLowerCase())}</option>`).join(""));
    selecaoMultipla($("#filtro_centros"), configBuscaCentroCusto(), { placeholder: "Todos" });
    selecaoMultipla($("#filtro_planos"), configBuscaPlanoFinanceiro(), { placeholder: "Todos" });
    if (opcoes.projeto) {
        $("#grupo_projetos").removeClass("d-none");
        selecaoMultipla($("#filtro_projetos"), configBuscaProjeto(), { placeholder: "Todos" });
    }
}

function exportar(formato) {
    const atual = lerFiltrosTela();
    const problema = problemaDosFiltros(atual);
    if (problema) { toastr["warning"](problema); return; }
    const nomes = (lista) => lista.map((i) => `${i.codigo} - ${i.nome}`).join("; ").slice(0, 300);
    const params = {
        ...parametros(atual),
        filial_nome: textoSelecionado("filtro_filial"), planos_nome: nomes(atual.planos), centros_nome: nomes(atual.centros), projetos_nome: nomes(atual.projetos),
    };
    const busca = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "")));
    abrirExportacao({ url: `${base()}/financial/cost_center_analysis/exportar/${formato}?${busca}`, formato, tabela, titulo: "Análise por centro de custo" });
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros({ ...padrao(), ...(lerSalvo() || {}) });

    const recarregar = () => { if (aplicando) return; guardarFiltros(); contarMaisFiltros(); if (tabela) tabela.ajax.reload(); };
    // A visão, o agrupamento e as naturezas mudam as colunas: remonta a grid
    const remontar = () => { if (aplicando) return; guardarFiltros(); contarMaisFiltros(); montarGrid(); };
    montarGrid();

    $("#filtro_tipo, #filtro_agrupar, #filtro_naturezas").on("change", remontar);
    $("#filtro_tipo_data, #filtro_data_inicial, #filtro_data_final, #filtro_filial, #filtro_situacao").on("change", recarregar);
    Object.values(LISTAS).forEach((id) => $(`#${id}`).on("change", recarregar));
    let espera = null;
    $("#filtro_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(recarregar, 400); });

    $("#btnMaisFiltros").on("click", function () {
        const aberto = $("#painel_mais_filtros").toggleClass("d-none").is(":visible");
        $(this).attr("aria-expanded", aberto ? "true" : "false").toggleClass("active", aberto);
    });
    if (contarMaisFiltros()) $("#btnMaisFiltros").trigger("click");

    $("#btnLimparFiltros").on("click", () => {
        const atual = lerFiltrosTela();
        // Mantém o período e a empresa; volta o resto ao padrão
        aplicarFiltros({ ...padrao(), tipo_data: atual.tipo_data, data_inicial: atual.data_inicial, data_final: atual.data_final, filial: atual.filial });
        remontar();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
});
