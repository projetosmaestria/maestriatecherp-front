import { criarListagem, registros } from "./utils/listagem.js";
import { ligarAcoes, desenharPrevia } from "./utils/acoes.js";
import { ligarRecibo } from "../utils/recibo.js";
import { abrirGeracao } from "./utils/geracao.js";
import { API, mesIso } from "./utils/formato.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > SPED > Gerar SPED PIS/COFINS: histórico das gerações com filtros, filtro avançado, colunas e
 * exportação; a faixa dos últimos 24 meses do CNPJ com a situação de cada um (clique filtra o mês); "Gerar arquivo" abre a
 * janela com a conferência e a geração em segundo plano (a grid se atualiza sozinha enquanto houver arquivo sendo gerado);
 * a prévia lateral mostra a apuração, os avisos e o erro.
 */

const TELA = "contabil_sped_contribuicoes";
const CHAVE_FILTROS = "contabil_sped_contribuicoes_filtros";
const CHAVE_AVANCADO = "contabil_sped_contribuicoes_filtro_avancado";
const SITUACOES = { CONCLUIDA: "concluídos", ERRO: "com erro", TRANSMITIDA: "transmitidos" };
const FINALIDADES = { ORIGINAL: "originais", RETIFICADORA: "retificadoras" };
const RECARGA_MS = 5000;
let filtroAvancado = null;
let pessoas = []; // uma por CNPJ (raiz); a filial é a da matriz

const mesValido = (v) => /^\d{4}-\d{2}$/.test(String(v || ""));
const mesBr = (v) => `${v.slice(5, 7)}/${v.slice(0, 4)}`;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    if ($("#filtro_filial").val() !== "") f.filial = $("#filtro_filial").val();
    if (mesValido($("#filtro_inicio").val())) f.periodo_inicio = $("#filtro_inicio").val();
    if (mesValido($("#filtro_fim").val())) f.periodo_fim = $("#filtro_fim").val();
    if (SITUACOES[$("#filtro_situacao").val()]) f.situacao = $("#filtro_situacao").val();
    if (FINALIDADES[$("#filtro_finalidade").val()]) f.finalidade = $("#filtro_finalidade").val();
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    if (salvos.filial !== undefined && $(`#filtro_filial option[value="${salvos.filial}"]`).length) $("#filtro_filial").val(salvos.filial);
    $("#filtro_inicio").val(mesValido(salvos.periodo_inicio) ? salvos.periodo_inicio : "");
    $("#filtro_fim").val(mesValido(salvos.periodo_fim) ? salvos.periodo_fim : "");
    $("#filtro_situacao").val(SITUACOES[salvos.situacao] ? salvos.situacao : "");
    $("#filtro_finalidade").val(FINALIDADES[salvos.finalidade] ? salvos.finalidade : "");
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial !== undefined) partes.push($("#filtro_filial option:selected").text());
    if (f.periodo_inicio && f.periodo_inicio === f.periodo_fim) partes.push(mesBr(f.periodo_inicio));
    else {
        if (f.periodo_inicio) partes.push(`a partir de ${mesBr(f.periodo_inicio)}`);
        if (f.periodo_fim) partes.push(`até ${mesBr(f.periodo_fim)}`);
    }
    if (f.situacao) partes.push(SITUACOES[f.situacao]);
    if (f.finalidade) partes.push(FINALIDADES[f.finalidade]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "arquivo" : "arquivos"}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

/* ------------------------------------------------------------------ faixa dos períodos */

const COR_PERIODO = { TRANSMITIDA: "btn-success", CONCLUIDA: "btn-info", PROCESSANDO: "btn-warning", ERRO: "btn-danger" };
const ROTULO_PERIODO = { TRANSMITIDA: "transmitido", CONCLUIDA: "concluído", PROCESSANDO: "gerando", ERRO: "erro" };
let periodoPadrao = null;
let avisoSemEmpresa = "Nenhuma empresa liberada para você.";
let pedidoFaixa = 0;

/** CNPJ da faixa: o do filtro ou o primeiro liberado por inteiro. */
const empresaDaFaixa = () => ($("#filtro_filial").val() !== "" ? Number($("#filtro_filial").val()) : (pessoas[0] && pessoas[0].filial) || null);

async function desenharFaixa(acoes) {
    const $f = $("#faixa_periodos");
    const filial = empresaDaFaixa();
    if (!filial) {
        $f.html(`<div class="card-body py-2 text-muted">${escapar(avisoSemEmpresa)}</div>`);
        return;
    }
    const vez = ++pedidoFaixa;
    const r = await api_requisicao("GET", `${API}/opcoes?filial=${filial}`);
    if (vez !== pedidoFaixa) return;
    if (!r.ok) {
        $f.html(`<div class="card-body py-2 text-muted">${r.status === 403 ? r.mensagem : "Não foi possível carregar os períodos agora."}</div>`);
        return;
    }
    periodoPadrao = { ano: r.dados.ano, mes: r.dados.mes };
    const nomeEmpresa = (pessoas.find((p) => p.filial === filial) || {}).nome || `Empresa ${filial}`;
    const filtroMes = $("#filtro_inicio").val() && $("#filtro_inicio").val() === $("#filtro_fim").val() ? $("#filtro_inicio").val() : "";
    const periodos = (Array.isArray(r.dados.periodos) ? r.dados.periodos : []).slice().reverse();
    const botoes = periodos.map((p) => {
        const valor = mesIso(p.ano, p.mes);
        const cor = COR_PERIODO[p.situacao] || "btn-outline-secondary";
        const ativo = valor === filtroMes;
        const titulo = `${p.texto}: ${p.situacao_nome}${p.geracoes > 1 ? ` (${p.geracoes} arquivos)` : ""}${ativo ? " · clique de novo para tirar o filtro" : " · clique para ver os arquivos do mês"}`;
        return `<button type="button" class="btn btn-sm ${cor}${ativo ? " active font-weight-bold" : ""}" style="padding:.15rem .5rem;font-size:.8rem${ativo ? ";box-shadow:0 0 0 .2rem rgba(30, 29, 63,.45)" : ""}"
            data-periodo="${valor}" aria-pressed="${ativo}" title="${escapar(titulo)}">${escapar(p.texto)}<span class="sr-only"> ${escapar(p.situacao_nome)}</span></button>`;
    }).join("");
    const legenda = Object.entries(ROTULO_PERIODO).map(([s, t]) => `<span class="badge ${COR_PERIODO[s].replace("btn-", "badge-")} mr-1">${t}</span>`).join("")
        + '<span class="badge badge-light border">não gerado</span>';
    $f.html(`
        <div class="card-body py-2">
            <div class="d-flex flex-wrap justify-content-between align-items-center mb-2" style="gap:.5rem">
                <div><span class="font-weight-bold">Últimos 24 meses</span> <span class="grid-subtitulo">· ${escapar(nomeEmpresa)}</span></div>
                <div class="small">${legenda}</div>
            </div>
            <div class="d-flex flex-wrap" style="gap:.3rem" role="group" aria-label="Situação do SPED PIS/COFINS por mês">${botoes}</div>
        </div>`);
    $f.find("[data-periodo]").on("click", function () { acoes.filtrarPeriodo($(this).attr("data-periodo")); });
}

/* ------------------------------------------------------------------ tela */

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let recarga = null;
    let detalheAtual = null;

    const opcoes = await api_get(`${API}/opcoes`).catch(() => null);
    const todas = opcoes && Array.isArray(opcoes.pessoas) ? opcoes.pessoas : [];
    pessoas = todas.filter((p) => p.completa);
    // O arquivo junta todas as filiais do CNPJ: sem alguma delas, o usuário não vê nem gera
    if (todas.length && !pessoas.length) avisoSemEmpresa = "O arquivo junta todas as empresas do mesmo CNPJ, e você não tem todas liberadas. Peça a um supervisor em Colaboradores > Liberação de filial.";
    $("#filtro_filial").append(pessoas.map((p) => $("<option>").val(p.filial).text(`${p.filial} - ${p.nome}${p.total_empresas > 1 ? ` (${p.total_empresas} empresas)` : ""}`)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: `${API}/filtros`,
        nomeSingular: "arquivo",
        nomePlural: "arquivos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get(`${API}/`, { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    // Prévia lateral da geração
    const painel = criarPainelDetalhe({
        chave: "sped_contribuicoes",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            detalheAtual = r.dados;
            return detalheAtual;
        },
        desenhar: desenharPrevia,
    });

    const faixa = () => desenharFaixa({ filtrarPeriodo });
    function recarregar() {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    }
    function filtrarPeriodo(valor) {
        const ativo = $("#filtro_inicio").val() === valor && $("#filtro_fim").val() === valor;
        $("#filtro_inicio, #filtro_fim").val(ativo ? "" : valor);
        recarregar();
        faixa();
    }
    function depoisDeGravar() {
        if (tabela) tabela.ajax.reload(null, false);
        faixa();
        if (painel.aberto()) painel.abrir(painel.atual());
    }

    // Enquanto houver arquivo em processamento, a grid e a faixa se atualizam sozinhas
    const acompanhar = (total, lista) => {
        descreverFiltros(total);
        clearTimeout(recarga);
        const processando = lista.some((r) => r.situacao === "PROCESSANDO");
        if (processando) {
            acompanhar.pendente = true;
            recarga = setTimeout(() => tabela.ajax.reload(null, false), RECARGA_MS);
        }
        else if (acompanhar.pendente) {
            acompanhar.pendente = false;
            faixa();
            if (painel.aberto()) painel.abrir(painel.atual());
        }
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: acompanhar, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    faixa();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    ligarPreviaGrid({ painel, container: "#datatable-list-sped-contrib", grid: "#datatable-sped-contrib-lista", tabela: () => tabela, abrir: (id) => painel.abrir(id) });
    $("#datatable-list-sped-contrib").on("click", "[data-ver-sped-pc]", function (e) {
        e.preventDefault();
        painel.abrir($(this).attr("data-ver-sped-pc"));
    });

    const abrirJanela = (extra = {}) => abrirGeracao({
        pessoas: todas,
        filial: empresaDaFaixa(),
        ...(periodoPadrao || {}),
        ...extra,
        aoGerar: (id, pedido) => {
            // Mostra o mês gerado (a grid acompanha o processamento)
            const valor = mesIso(pedido.ano, pedido.mes);
            $("#filtro_inicio, #filtro_fim").val(valor);
            $("#filtro_situacao").val("");
            recarregar();
            faixa();
        },
    });
    const registro = (id) => registros.get(String(id)) || (detalheAtual && String(detalheAtual.id) === String(id) ? detalheAtual : null);
    const acoes = {
        registro,
        aoGravar: depoisDeGravar,
        aoRetificar: (r) => abrirJanela({ filial: r.filial, ano: r.ano, mes: r.mes, finalidade: "RETIFICADORA" }),
        aoGerarMes: (r, mes) => abrirJanela({ filial: r.filial, ano: Number(mes.slice(0, 4)), mes: Number(mes.slice(5, 7)) }),
        aoVer: (id) => painel.abrir(id),
    };
    ligarAcoes("#datatable-list-sped-contrib", acoes);
    ligarAcoes(painel.elemento, acoes);
    ligarRecibo(painel.elemento, API, (id) => painel.abrir(id));
    $("#btnGerar").on("click", function () {
        if (this.hasAttribute("data-sem-permissao")) return;
        abrirJanela();
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial").on("change", () => { recarregar(); faixa(); });
    $("#filtro_inicio, #filtro_fim").on("change", () => { recarregar(); faixa(); });
    $("#filtro_situacao, #filtro_finalidade").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_inicio, #filtro_fim").val("");
        $("#filtro_filial, #filtro_situacao, #filtro_finalidade").val("");
        recarregar();
        faixa();
        $("#filtro_texto").trigger("focus");
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial !== undefined) extras.filial_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "periodo", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/sped_contributions/exportar/${formato}?${params}`, formato, tabela, titulo: "Gerações do SPED PIS/COFINS" });
    });

    $("#filtro_texto").trigger("focus");
});
