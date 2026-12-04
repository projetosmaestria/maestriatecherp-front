import { abrirMensagemXkeychat } from "../../helpers/xkeychat_mensagem.js";
import { criarListagem, vinculo, ORIGENS } from "./utils/listagem.js";
import { ligarAcoesAniversariante, clienteDe } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo } from "../clients/utils/detalhe.js";
import { ligarAcoesCliente } from "../clients/utils/acoes.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

/*
 * Clientes > Aniversariantes: aniversários de clientes (pessoa jurídica: fundação), contatos e sócios num período
 * (Hoje, Esta semana, Este mês, Próximo mês, de dia/mês até dia/mês ou o ano inteiro), na ordem dos próximos
 * aniversários. Clique na linha abre a prévia do cliente; duplo clique abre o cadastro do cliente.
 */

const CHAVE_FILTROS = "aniversariantes_filtros";
const CHAVE_AVANCADO = "aniversariantes_filtro_avancado";
const SELECTS = ["#filtro_periodo", "#filtro_origem", "#filtro_pessoa", "#filtro_vendedor_id", "#filtro_ativo"];
const PADRAO = { texto: "", periodo: "hoje", de: "", ate: "", origem: "", pessoa: "F", vendedor_id: "", ativo: "S" };
let filtroAvancado = null;

// ---------- Período ----------

const p2 = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const diaMes = (d) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}`;
const bissexto = (ano) => (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;

/** "dd/mm" válido -> { dia, mes } (29/02 aceito); null se inválido. */
function lerDiaMes(texto) {
    const m = /^(\d{1,2})\/(\d{1,2})$/.exec(String(texto || "").trim());
    if (!m) return null;
    const [dia, mes] = [Number(m[1]), Number(m[2])];
    const maximo = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
    return maximo && dia >= 1 && dia <= maximo ? { dia, mes } : null;
}

/** Data AAAA-MM-DD do dia/mês no ano (29/02 vira 28/02 em ano comum; a API trata o 29/02 do mesmo jeito). */
function noAno({ dia, mes }, ano) {
    return `${ano}-${p2(mes)}-${p2(mes === 2 && dia === 29 && !bissexto(ano) ? 28 : dia)}`;
}

/** Parâmetros do período para a API: { de, ate } (o ano diz se vira o ano), { todos: 1 } ou null (dia/mês incompleto). */
function periodoApi(f) {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    switch (f.periodo) {
        case "semana": {
            const inicio = new Date(ano, hoje.getMonth(), hoje.getDate() - hoje.getDay());
            const fim = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + 6);
            return { de: iso(inicio), ate: iso(fim) };
        }
        case "mes":
            return { de: iso(new Date(ano, hoje.getMonth(), 1)), ate: iso(new Date(ano, hoje.getMonth() + 1, 0)) };
        case "proximo_mes":
            return { de: iso(new Date(ano, hoje.getMonth() + 1, 1)), ate: iso(new Date(ano, hoje.getMonth() + 2, 0)) };
        case "todos":
            return { todos: 1 };
        case "personalizado": {
            const de = lerDiaMes(f.de);
            const ate = lerDiaMes(f.ate);
            if (!de || !ate) return null;
            // "Até" antes do "De" no calendário: o período vira o ano
            const vira = ate.mes * 100 + ate.dia < de.mes * 100 + de.dia;
            return { de: noAno(de, ano), ate: noAno(ate, vira ? ano + 1 : ano) };
        }
        default:
            return { de: iso(hoje), ate: iso(hoje) };
    }
}

function descreverPeriodo(f) {
    const p = periodoApi(f);
    if (!p) return "período incompleto";
    if (p.todos) return "o ano inteiro";
    const br = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const nomes = { hoje: "hoje", semana: "esta semana", mes: "este mês", proximo_mes: "próximo mês" };
    const intervalo = p.de === p.ate ? br(p.de) : `${br(p.de)} a ${br(p.ate)}`;
    return nomes[f.periodo] ? `${nomes[f.periodo]} (${intervalo})` : intervalo;
}

// ---------- Filtros ----------

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        periodo: $("#filtro_periodo").val(),
        de: $("#filtro_de").val().trim(),
        ate: $("#filtro_ate").val().trim(),
        origem: $("#filtro_origem").val(),
        pessoa: $("#filtro_pessoa").val(),
        vendedor_id: $("#filtro_vendedor_id").prop("disabled") ? "" : ($("#filtro_vendedor_id").val() || ""),
        ativo: $("#filtro_ativo").val(),
    };
}

/** Filtros rápidos no formato da API (sem o avançado). */
function paramsRapidos() {
    const f = lerFiltrosTela();
    const p = periodoApi(f) || periodoApi({ periodo: "hoje" });
    const params = { ...p, pessoa: f.pessoa, ativo: f.ativo };
    if (f.texto) params.texto = f.texto;
    if (f.origem) params.origem = f.origem;
    if (f.vendedor_id !== "") params.vendedor_id = f.vendedor_id;
    return params;
}

function paramsApi() {
    const params = paramsRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) params.avancado = JSON.stringify(avancado);
    return params;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosTela()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function aplicarNaTela(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_periodo").val(f.periodo || PADRAO.periodo);
    $("#filtro_de").val(f.de || "");
    $("#filtro_ate").val(f.ate || "");
    $("#filtro_origem").val(f.origem || "");
    $("#filtro_pessoa").val(f.pessoa || PADRAO.pessoa);
    if (!$("#filtro_vendedor_id").prop("disabled")) $("#filtro_vendedor_id").val(f.vendedor_id ?? "");
    $("#filtro_ativo").val(f.ativo ?? PADRAO.ativo);
    // Opção que não existe mais na lista volta para a primeira
    SELECTS.forEach((s) => { if ($(s).val() === null) $(s).prop("selectedIndex", 0); });
    mostrarPersonalizado();
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) aplicarNaTela({ ...PADRAO, ...salvos });
    } catch (e) { /* armazenamento indisponível */ }
}

function mostrarPersonalizado() {
    const personalizado = $("#filtro_periodo").val() === "personalizado";
    $(".filtro-periodo-personalizado").toggleClass("d-none", !personalizado);
    if (personalizado) {
        const hoje = new Date();
        if (!$("#filtro_de").val()) $("#filtro_de").val(diaMes(hoje));
        if (!$("#filtro_ate").val()) $("#filtro_ate").val(diaMes(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 30)));
    }
    ["#filtro_de", "#filtro_ate"].forEach((s) => $(s).toggleClass("is-invalid", personalizado && !!$(s).val() && !lerDiaMes($(s).val())));
}

function textoSelecionado(seletor) {
    return $(seletor).val() ? $(`${seletor} option:selected`).text() : "";
}

function descreverFiltros(total, resposta) {
    const f = lerFiltrosTela();
    const partes = [descreverPeriodo(f)];
    if (f.origem) partes.push(`${ORIGENS[f.origem][0].toLowerCase()}s`);
    partes.push({ F: "pessoas físicas", J: "pessoas jurídicas (fundação)", todas: "pessoas físicas e jurídicas" }[f.pessoa] || "");
    if (f.ativo === "S") partes.push("clientes ativos");
    if (f.ativo === "N") partes.push("clientes inativos");
    if (resposta.carteira || $("#filtro_vendedor_id").prop("disabled")) partes.push("minha carteira");
    else if (f.vendedor_id !== "") partes.push(`vendedor ${textoSelecionado("#filtro_vendedor_id")}`);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "aniversariante" : "aniversariantes"} · ${partes.filter(Boolean).join(" · ")}`);
}

async function carregarVendedores() {
    if ($("#filtro_vendedor_id").prop("disabled")) return;
    const r = await api_get("/colaborador/", { ativo: "S", limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    (r && Array.isArray(r.data) ? r.data : []).forEach((v) => $("#filtro_vendedor_id").append(new Option(v.apelido || v.nome, v.codigo)));
}

// Máscara dd/mm
function mascaraDiaMes(e) {
    const d = e.target.value.replace(/\D/g, "").slice(0, 4);
    e.target.value = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    let linhas = new Map();
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "aniversariantes",
        catalogo: "/aniversariante/filtros",
        nomeSingular: "aniversariante",
        nomePlural: "aniversariantes",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/aniversariante/", { ...paramsRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarVendedores(), filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("aniversariantes")]);
    restaurarFiltros();
    mostrarPersonalizado();

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, linhas } = criarListagem({ getParams: paramsApi, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "aniversariantes", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    const recarregarDepois = () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    };
    $("#filtro_texto").on("input", recarregarDepois);
    $("#filtro_de, #filtro_ate").on("input", (e) => {
        mascaraDiaMes(e);
        mostrarPersonalizado();
        if (lerDiaMes($("#filtro_de").val()) && lerDiaMes($("#filtro_ate").val())) recarregarDepois();
    });
    $(SELECTS.join(", ")).on("change", () => { mostrarPersonalizado(); recarregar(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarNaTela(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do cliente (a do cadastro de clientes), com o aniversário da pessoa no alto
    const painel = criarPainelDetalhe({
        chave: "aniversariantes",
        carregar: (chave) => carregarResumo(clienteDe(chave)),
        desenhar: (c) => {
            const r = desenharResumo(c);
            const a = linhas.get(String(painel.atual()));
            if (a) {
                const quem = a.origem === "C" ? (a.fundacao === "S" ? "Fundação" : "Aniversário do cliente") : `Aniversário de ${escapar(a.nome)}`;
                const papel = a.origem === "C" ? "" : ` <span class="grid-subtitulo">(${escapar(vinculo(a).split(" de ")[0])})</span>`;
                r.corpo = `<section class="pd-secao"><h3><i class="fas fa-birthday-cake mr-1"></i>${quem}${papel}</h3>
                    <div class="pd-linha"><span>Data</span><span>${escapar(a.dia_mes)}${a.hoje === "S" ? ' <span class="badge badge-warning">Hoje</span>' : ""}</span></div>
                    ${a.idade !== null ? `<div class="pd-linha"><span>${a.fundacao === "S" ? "Anos de fundação" : "Idade"}</span><span>${a.idade}${Number(a.faz) > Number(a.idade) ? ` (faz ${a.faz})` : ""}</span></div>` : ""}
                </section>` + r.corpo;
            }
            return r;
        },
    });
    ligarAcoesCliente({ aoAlterar: (codigo) => { if (clienteDe(painel.atual()) === String(codigo)) painel.abrir(painel.atual()); } });
    const abrirCliente = (chave) => { location.href = `${window.base_url || ""}/general/clients/view/${encodeURIComponent(clienteDe(chave))}`; };
    const previa = ligarPreviaGrid({
        painel, container: "#datatable-list-aniversariantes", grid: "#datatable-aniversariantes", tabela: () => tabela, abrir: abrirCliente,
    });
    ligarAcoesAniversariante({ abrirPrevia: (chave) => { previa.mostrar(chave); painel.elemento[0].focus({ preventScroll: true }); } });

    // Exporta todos os aniversariantes com os filtros e a ordem atuais da grid
    // WhatsApp em lote pelo MaestriaTech Chat aos aniversariantes marcados (1032.03; a API confere de novo)
    $("#btnWhatsappLote").on("click", () => {
        const marcados = tabela ? tabela.column(0).checkboxes.selected().toArray() : [];
        abrirMensagemXkeychat({
            clientes: marcados.map((chave) => String(chave).split("-")[0]), origem: "aniversario", titulo: "Parabéns pelo WhatsApp (MaestriaTech Chat)",
            textoPadrao: "Olá, {primeiro_nome}! Feliz aniversário! Desejamos muitas felicidades.",
        });
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const params = paramsApi();
        const extras = { colunas: colunasGrid.atuais.join(","), vendedor: textoSelecionado("#filtro_vendedor_id") };
        if (params.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const query = new URLSearchParams({ ...params, ...extras, ordem: ordenacao[coluna] || "aniversario", direcao });
        const url = `${window.base_url || ""}/general/birthdays/exportar/${formato}?${query}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
