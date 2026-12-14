import { api_get } from "../../helpers/api/get.js";
import { api_requisicao } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { criarPainelDetalhe } from "../../helpers/painel_detalhe.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo, ligarPrevia } from "./utils/detalhe.js";
import { ligarAcoesLead, gravarFase, lembrar, definirOpcoes } from "./utils/acoes.js";
import { seloProbabilidade, seloCor, seloConvertido, seloVencido, seloRetorno, rota, nomeOpcao, codigoOpcao, convertido } from "./utils/comum.js";
import { corParaHex } from "../../general/status/utils/cores.js";

/*
 * CRM e BI > Funil de leads (Funil de Leads do desktop, u_dashboardcrmleadpipeline.pas; permissão 191.01): uma coluna
 * por fase da estratégia (GET /crm_lead/funil) com a quantidade de leads; cartões com nome, contato, probabilidade,
 * situação, vendedor, vencimento, retorno e tarefas, os mais quentes primeiro. Os filtros são os da listagem de leads
 * (a fase vira a coluna) e valem também nas quantidades. Clique no cartão: prévia; duplo clique ou Enter: abre o lead;
 * arrastar o cartão para outra coluna muda a fase (PUT /crm_lead/:id/fase, 191.03). Lead convertido não muda de fase.
 * No celular as colunas ficam uma abaixo da outra e o cabeçalho recolhe/abre a fase.
 */

const CHAVE_FILTROS = "crm_leads_funil_filtros";
const SELECTS = ["estrategia", "probabilidade", "convertido", "evento", "situacao", "vendedor", "operador", "captador", "data_campo", "vencidos"];
const PADRAO = { convertido: "N", data_campo: "cadastro" };
const PESSOAS = ["vendedor", "operador", "captador"];
let opcoes = null;
let dados = null;
let painel = null;
let carregando = 0;

function lerFiltros() {
    const f = { texto: $("#filtro_texto").val().trim() };
    SELECTS.forEach((c) => { f[c] = $("#filtro_" + c).val() || ""; });
    f.data_de = $("#filtro_data_de").val();
    f.data_ate = $("#filtro_data_ate").val();
    if (!f.data_de && !f.data_ate) delete f.data_campo;
    // Com mais de um responsável, o funil pede todos (como o padrão da listagem)
    if (PESSOAS.some((p) => f[p])) f.responsaveis_modo = "todos";
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}

function guardarFiltros() {
    try {
        const f = lerFiltros();
        f.data_campo = $("#filtro_data_campo").val();
        f.convertido = $("#filtro_convertido").val();
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(f));
    } catch (e) { /* armazenamento indisponível */ }
}

const comFases = (e) => Array.isArray(e.fases) && e.fases.length > 0;

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const f = { ...PADRAO, ...(salvos || {}) };
    $("#filtro_texto").val(f.texto || "");
    SELECTS.filter((c) => c !== "estrategia").forEach((c) => $("#filtro_" + c).val(f[c] !== undefined ? String(f[c]) : ""));
    if (!$("#filtro_data_campo").val()) $("#filtro_data_campo").val("cadastro");
    $("#filtro_data_de").val(f.data_de || "");
    $("#filtro_data_ate").val(f.data_ate || "");
    // Estratégia: a salva, senão a primeira com fases, senão a primeira
    const salva = opcoes.estrategias.find((e) => String(codigoOpcao(e)) === String(f.estrategia || ""));
    const escolhida = salva || opcoes.estrategias.find(comFases) || opcoes.estrategias[0];
    $("#filtro_estrategia").val(escolhida ? String(codigoOpcao(escolhida)) : "");
}

function limparFiltros() {
    $("#filtro_texto, #filtro_data_de, #filtro_data_ate").val("");
    SELECTS.filter((c) => c !== "estrategia").forEach((c) => $("#filtro_" + c).val(PADRAO[c] || ""));
}

const textoSelecionado = (c) => ($("#filtro_" + c).val() ? $(`#filtro_${c} option:selected`).text() : "");

function resumo() {
    if (!dados) { $("#resumo_filtros").text(""); return; }
    const f = lerFiltros();
    const partes = [];
    ["evento", "situacao", "probabilidade"].forEach((c) => { if (f[c]) partes.push(textoSelecionado(c)); });
    const pessoas = PESSOAS.filter((p) => f[p]).map((p) => `${p} ${textoSelecionado(p)}`);
    if (pessoas.length) partes.push(pessoas.join(" e "));
    if (f.data_de || f.data_ate) {
        partes.push(`${textoSelecionado("data_campo").toLowerCase()} ${f.data_de ? `de ${dataBr(f.data_de)} ` : ""}${f.data_ate ? `até ${dataBr(f.data_ate)}` : ""}`.trim());
    }
    if (f.convertido) partes.push(f.convertido === "S" ? "convertidos" : "não convertidos");
    if (f.vencidos) partes.push(f.vencidos === "S" ? "vencidos" : "em dia");
    if (f.texto) partes.push(`"${f.texto}"`);
    const n = dados.quantidade;
    $("#resumo_filtros").text(`${n.toLocaleString("pt-BR")} lead${n === 1 ? "" : "s"}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

/* ------------------------------------------------------------------ Quadro */

function cartao(l, fase) {
    lembrar({ ...l, fase });
    const tarefas = Number(l.tarefas_atrasadas) > 0
        ? `<span class="text-danger" title="Tarefas atrasadas"><i class="fas fa-tasks mr-1"></i>${l.tarefas_atrasadas} atrasada${Number(l.tarefas_atrasadas) === 1 ? "" : "s"}</span>`
        : (Number(l.tarefas_abertas) > 0 ? `<span class="text-muted" title="Tarefas abertas"><i class="fas fa-tasks mr-1"></i>${l.tarefas_abertas}</span>` : "");
    const arrastar = fase !== null && !convertido(l) && !avisoPermissao("alterar") ? 'draggable="true"' : "";
    const contato = [l.telefone, l.email].filter(Boolean).map(escapar).join(" · ");
    const selos = [seloConvertido(l), seloVencido(l), l.situacao ? seloCor(l.situacao, l.situacao_cor) : ""].filter(Boolean).join(" ");
    return `
        <div class="funil-cartao" tabindex="0" role="button" data-codigo="${escapar(l.codigo)}" data-fase="${fase ?? ""}" ${arrastar}
            aria-label="Lead ${escapar(l.codigo)}: ${escapar(l.nome || "")}">
            <div class="grid-titulo">${escapar(l.nome) || `Lead ${escapar(l.codigo)}`}</div>
            <div class="grid-subtitulo">Nº ${escapar(l.codigo)}${l.evento ? ` · ${escapar(l.evento)}` : ""}</div>
            ${contato ? `<div class="grid-subtitulo text-truncate">${contato}</div>` : ""}
            <div class="funil-rodape">
                ${seloProbabilidade(l.probabilidade)}
                <span class="${l.vencido && !convertido(l) ? "text-danger font-weight-bold" : "text-muted"}" title="Vencimento do lead">${l.vencimento ? `<i class="far fa-calendar mr-1"></i>${dataBr(l.vencimento)}` : ""}</span>
            </div>
            <div class="funil-rodape">
                <span class="text-muted text-truncate" title="Vendedor">${l.vendedor ? `<i class="fas fa-user-tie mr-1"></i>${escapar(l.vendedor)}` : ""}</span>
                ${tarefas}
            </div>
            ${l.proximo_retorno ? `<div class="mt-1">${seloRetorno(l.proximo_retorno, false)}</div>` : ""}
            ${selos ? `<div class="mt-1">${selos}</div>` : ""}
        </div>`;
}

function coluna(c, maior) {
    const parte = maior > 0 ? Math.round((c.quantidade / maior) * 100) : 0;
    const percentual = dados.quantidade ? (c.quantidade / dados.quantidade) * 100 : 0;
    const cor = Number(c.cor) ? corParaHex(c.cor) : "#9aa5b1";
    const restantes = c.quantidade - c.cartoes.length;
    return `
        <section class="funil-coluna" data-fase="${c.fase ?? ""}" ${c.fora ? 'data-fora="1"' : ""} aria-label="Fase ${escapar(c.nome)}">
            <header class="funil-cabecalho" style="--funil-cor:${cor}" title="${c.fora ? "Leads numa fase que não faz parte da estratégia (ou sem fase)" : ""}">
                <h2><span>${c.fora ? "" : `<span class="text-muted mr-1">${c.ordem}.</span>`}${escapar(c.nome)}${c.encerra === "S" ? ' <i class="fas fa-flag-checkered text-muted" title="Encerra a estratégia"></i>' : ""}</span>
                    <span class="badge badge-light border">${c.quantidade.toLocaleString("pt-BR")}</span></h2>
                <div class="d-flex justify-content-end"><small class="text-muted">${percentual.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% dos leads</small></div>
                <div class="funil-barra" aria-hidden="true"><span style="width:${parte}%"></span></div>
            </header>
            <div class="funil-lista">
                ${c.cartoes.map((l) => cartao(l, c.fase)).join("") || '<div class="funil-mais">Nenhum lead.</div>'}
                ${restantes > 0 ? `<div class="funil-mais">+ ${restantes.toLocaleString("pt-BR")} lead${restantes === 1 ? "" : "s"} nesta fase. <a href="#" data-ver-lista="${c.fase ?? ""}">Ver na lista</a></div>` : ""}
            </div>
        </section>`;
}

function desenhar() {
    const $q = $("#funil_quadro");
    if (!dados || !dados.colunas.length) {
        $q.html('<div class="alert alert-info w-100 mb-0">Esta estratégia não tem fases. Cadastre as fases em CRM e BI &gt; Cadastros &gt; Estratégias.</div>');
        return;
    }
    const maior = Math.max(...dados.colunas.map((c) => c.quantidade), 0);
    $q.html(dados.colunas.map((c) => coluna(c, maior)).join(""));
    if (painel && painel.aberto()) $q.find(`.funil-cartao[data-codigo="${painel.atual()}"]`).addClass("funil-ativo");
}

async function carregar() {
    guardarFiltros();
    const filtros = lerFiltros();
    if (!filtros.estrategia) {
        dados = null;
        $("#funil_quadro").html('<div class="alert alert-info w-100 mb-0">Cadastre uma estratégia com fases em CRM e BI &gt; Cadastros &gt; Estratégias para ver o funil.</div>');
        resumo();
        return;
    }
    const minha = ++carregando;
    $("#funil_quadro").css("opacity", 0.6);
    const r = await api_requisicao("GET", `/crm_lead/funil?${new URLSearchParams(filtros).toString()}`);
    if (minha !== carregando) return;
    $("#funil_quadro").css("opacity", 1);
    if (!r.ok) {
        dados = null;
        $("#funil_quadro").html(`<div class="alert alert-warning w-100 mb-0">${escapar(r.mensagem || "Não foi possível carregar o funil agora. Tente novamente.")}</div>`);
        resumo();
        return;
    }
    dados = r.dados;
    desenhar();
    resumo();
}

/* ------------------------------------------------------------------ Arrastar para mudar a fase */

function ligarArrastar() {
    let arrastando = null;
    $("#funil_quadro")
        .on("dragstart", ".funil-cartao[draggable=true]", function (e) {
            arrastando = { codigo: String($(this).data("codigo")), fase: String($(this).data("fase")) };
            e.originalEvent.dataTransfer.effectAllowed = "move";
            e.originalEvent.dataTransfer.setData("text/plain", arrastando.codigo);
        })
        .on("dragend", ".funil-cartao", () => { arrastando = null; $(".funil-coluna").removeClass("funil-alvo"); })
        .on("dragover", ".funil-coluna:not([data-fora])", function (e) {
            if (!arrastando || String($(this).data("fase")) === arrastando.fase) return;
            e.preventDefault();
            $(".funil-coluna").not(this).removeClass("funil-alvo");
            $(this).addClass("funil-alvo");
        })
        .on("dragleave", ".funil-coluna", function (e) {
            if (!this.contains(e.originalEvent.relatedTarget)) $(this).removeClass("funil-alvo");
        })
        .on("drop", ".funil-coluna:not([data-fora])", async function (e) {
            e.preventDefault();
            $(".funil-coluna").removeClass("funil-alvo");
            if (!arrastando) return;
            const { codigo, fase: origem } = arrastando;
            const destino = String($(this).data("fase"));
            arrastando = null;
            if (!destino || destino === origem) return;
            // A API confere a permissão (191.03) e as regras da troca de fase; o aoAtualizar recarrega o quadro
            await gravarFase({ codigo }, destino);
        });
}

/** Colaboradores dos filtros: os da API do lead ou, sem eles, o cadastro de colaboradores ativos. */
async function carregarColaboradores(listas) {
    if (listas && Array.isArray(listas.colaboradores)) return listas.colaboradores.map((c) => ({ valor: codigoOpcao(c), texto: c.texto ?? c.nome }));
    const r = await api_get("/colaborador/", { ativo: "S", limit: 1000, offset: 0, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null);
    return (r && Array.isArray(r.data) ? r.data : []).map((c) => ({ valor: c.codigo, texto: String(c.nome || c.apelido || c.codigo).trim() }));
}

/* ------------------------------------------------------------------ Início */

$(async function () {
    const listas = await api_get("/crm_lead/opcoes", {}).catch(() => null);
    if (!listas) {
        $("#funil_quadro").html('<div class="alert alert-warning w-100 mb-0">Não foi possível carregar as listas. Recarregue a página.</div>');
        return;
    }
    opcoes = { estrategias: [], eventos: [], situacoes: [], ...listas };
    definirOpcoes(opcoes);
    opcoes.estrategias.forEach((e) => $("#filtro_estrategia").append(new Option(`${nomeOpcao(e)}${comFases(e) ? "" : " (sem fases)"}`, codigoOpcao(e))));
    opcoes.eventos.forEach((e) => $("#filtro_evento").append(new Option(nomeOpcao(e), codigoOpcao(e))));
    opcoes.situacoes.forEach((s) => $("#filtro_situacao").append(new Option(nomeOpcao(s), codigoOpcao(s))));
    const colaboradores = await carregarColaboradores(listas);
    PESSOAS.forEach((p) => colaboradores.forEach((c) => $("#filtro_" + p).append(new Option(c.texto, c.valor))));
    restaurarFiltros();

    // Prévia: a mesma da listagem; depois de mudar a fase, incluir nota, atribuir ou converter, o funil e a prévia são atualizados
    painel = criarPainelDetalhe({
        chave: "crm_leads_funil", carregar: carregarResumo, desenhar: desenharResumo,
        aoFechar: () => $(".funil-cartao").removeClass("funil-ativo"),
    });
    ligarPrevia(painel);
    ligarAcoesLead({
        aoAtualizar: async (codigo) => {
            await carregar();
            if (painel.aberto() && (codigo === null || painel.atual() === String(codigo))) painel.abrir(painel.atual());
        },
    });

    const abrirPrevia = (codigo) => {
        $(".funil-cartao").removeClass("funil-ativo");
        $(`.funil-cartao[data-codigo="${codigo}"]`).addClass("funil-ativo");
        painel.abrir(codigo);
    };
    $("#funil_quadro")
        .on("click", ".funil-cartao", function () { abrirPrevia(String($(this).data("codigo"))); })
        .on("dblclick", ".funil-cartao", function () { location.href = rota(`/view/${$(this).data("codigo")}`); })
        .on("keydown", ".funil-cartao", function (e) {
            if (e.key === "Enter") location.href = rota(`/view/${$(this).data("codigo")}`);
            if (e.key === " ") { e.preventDefault(); abrirPrevia(String($(this).data("codigo"))); }
        })
        .on("click", ".funil-cabecalho", function () {
            if (window.matchMedia("(max-width: 767.98px)").matches) $(this).closest(".funil-coluna").toggleClass("funil-recolhida");
        })
        .on("click", "[data-ver-lista]", function (e) {
            e.preventDefault();
            // Abre a lista de leads com os mesmos filtros e a fase da coluna
            const f = lerFiltros();
            const fase = $(this).attr("data-ver-lista");
            try { sessionStorage.setItem("crm_leads_filtros", JSON.stringify({ ...f, fase, data_campo: $("#filtro_data_campo").val() })); } catch (er) { /* sem armazenamento */ }
            location.href = rota();
        });
    $(document).on("keydown", (e) => { if (e.key === "Escape" && painel.aberto()) painel.fechar(); });
    ligarArrastar();

    let espera = null;
    $("#filtro_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(carregar, 400); });
    $("#filtros-funil select, #filtro_data_de, #filtro_data_ate").on("change", carregar);
    $("#btnAtualizarFunil").on("click", carregar);
    $("#btnLimparFiltros").on("click", () => { limparFiltros(); carregar(); });

    // Atualização automática a cada 2 minutos (como o timer do desktop), só com a aba visível e sem janela aberta
    setInterval(() => {
        if (document.visibilityState === "visible" && !$(".modal.show, .swal2-container").length) carregar();
    }, 120000);

    await carregar();
});
