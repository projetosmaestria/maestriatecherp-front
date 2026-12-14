import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { criarPainelDetalhe } from "../../helpers/painel_detalhe.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";
import { carregarResumo, desenharResumo, ligarPrevia } from "./utils/detalhe.js";
import { ligarAcoesOportunidade, gravarFase, lembrar } from "./utils/acoes.js";
import { seloProbabilidade, seloCor, moedaBr, rota, resumoTexto } from "./utils/comum.js";
import { corParaHex } from "../../general/status/utils/cores.js";

/*
 * CRM e BI > Funil de vendas (190.07 - Exibir Funil de Vendas do desktop, TFRM_DashboardCRMPipeLine), refeito:
 * uma coluna por fase da estratégia (GET /crm_oportunidade/funil), com a quantidade, o valor e a parte do total;
 * cartões com cliente, valor, probabilidade, previsão (vencida em vermelho) e tarefas atrasadas. Os filtros valem
 * também nos totais (no desktop só a estratégia valia). Clique no cartão: prévia; duplo clique ou Enter: abre a
 * oportunidade; arrastar o cartão para outra coluna muda a fase (PUT /crm_oportunidade/:id/fase, 190.03).
 * No celular as colunas ficam uma abaixo da outra e o cabeçalho recolhe/abre a fase.
 */

const CHAVE_FILTROS = "crm_funil_filtros";
const SELECTS = ["estrategia", "situacao", "probabilidade", "status", "colaborador", "responsavel", "data_campo"];
const PADRAO = { situacao: "A", data_campo: "termino" };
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
    return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
}

function guardarFiltros() {
    try {
        const f = lerFiltros();
        f.data_campo = $("#filtro_data_campo").val();
        f.situacao = $("#filtro_situacao").val();
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(f));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const f = { ...PADRAO, ...(salvos || {}) };
    $("#filtro_texto").val(f.texto || "");
    SELECTS.filter((c) => c !== "estrategia").forEach((c) => $("#filtro_" + c).val(f[c] !== undefined ? String(f[c]) : ""));
    if (!$("#filtro_data_campo").val()) $("#filtro_data_campo").val("termino");
    $("#filtro_data_de").val(f.data_de || "");
    $("#filtro_data_ate").val(f.data_ate || "");
    // Estratégia: a salva, senão a única ativa, senão a primeira ativa
    const ativas = opcoes.estrategias.filter((e) => e.ativo !== "N" && e.fases.length);
    const salva = opcoes.estrategias.find((e) => String(e.codigo) === String(f.estrategia || ""));
    const escolhida = salva || ativas[0] || opcoes.estrategias[0];
    $("#filtro_estrategia").val(escolhida ? String(escolhida.codigo) : "");
}

function limparFiltros() {
    $("#filtro_texto").val("");
    ["probabilidade", "status", "colaborador", "responsavel"].forEach((c) => $("#filtro_" + c).val(""));
    $("#filtro_situacao").val("A");
    $("#filtro_data_campo").val("termino");
    $("#filtro_data_de, #filtro_data_ate").val("");
}

const textoSelecionado = (c) => ($("#filtro_" + c).val() ? $(`#filtro_${c} option:selected`).text() : "");

function resumo() {
    if (!dados) { $("#resumo_filtros").text(""); return; }
    const f = lerFiltros();
    const partes = [];
    if (f.status) partes.push(textoSelecionado("status"));
    if (f.probabilidade) partes.push(textoSelecionado("probabilidade"));
    if (f.colaborador) partes.push(`colaborador ${textoSelecionado("colaborador")}`);
    if (f.responsavel) partes.push(`responsável ${textoSelecionado("responsavel")}`);
    if (f.data_de || f.data_ate) {
        partes.push(`${textoSelecionado("data_campo").toLowerCase()} ${f.data_de ? `de ${dataBr(f.data_de)} ` : ""}${f.data_ate ? `até ${dataBr(f.data_ate)}` : ""}`.trim());
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    const situacao = { A: "aberta", E: "encerrada" }[f.situacao || ""];
    const n = dados.quantidade;
    const nome = `oportunidade${n === 1 ? "" : "s"}${situacao ? ` ${situacao}${n === 1 ? "" : "s"}` : ""}`;
    $("#resumo_filtros").text(`${n.toLocaleString("pt-BR")} ${nome} · ${moedaBr(dados.total)}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

/* ------------------------------------------------------------------ Quadro */

function cartao(o, fase) {
    lembrar({ ...o, fase });
    const vencida = o.atrasada === "S";
    const tarefas = Number(o.tarefas_atrasadas) > 0
        ? `<span class="text-danger" title="Tarefas atrasadas"><i class="fas fa-tasks mr-1"></i>${o.tarefas_atrasadas} atrasada${Number(o.tarefas_atrasadas) === 1 ? "" : "s"}</span>`
        : (Number(o.tarefas_abertas) > 0 ? `<span class="text-muted" title="Tarefas abertas"><i class="fas fa-tasks mr-1"></i>${o.tarefas_abertas}</span>` : "");
    const arrastar = fase !== null && !avisoPermissao("alterar") ? 'draggable="true"' : "";
    return `
        <div class="funil-cartao" tabindex="0" role="button" data-codigo="${escapar(o.codigo)}" data-fase="${fase ?? ""}" ${arrastar}
            aria-label="Oportunidade ${escapar(o.codigo)}: ${escapar(resumoTexto(o.descricao, 60))}">
            <div class="grid-titulo">${escapar(resumoTexto(o.descricao, 90)) || `Oportunidade ${escapar(o.codigo)}`}</div>
            <div class="grid-subtitulo">Nº ${escapar(o.codigo)} · ${escapar(o.cliente_nome || "Sem cliente")}${o.cliente_cidade ? ` · ${escapar(o.cliente_cidade)}${o.cliente_uf ? ` - ${escapar(o.cliente_uf)}` : ""}` : ""}</div>
            <div class="funil-rodape">
                <strong class="grid-numero">${moedaBr(o.total)}</strong>
                ${seloProbabilidade(o.probabilidade)}
            </div>
            <div class="funil-rodape">
                <span class="${vencida ? "text-danger font-weight-bold" : "text-muted"}" title="Previsão de término">${o.data_termino ? `<i class="far fa-calendar mr-1"></i>${dataBr(o.data_termino)}` : ""}</span>
                ${tarefas}
            </div>
            ${o.status_nome ? `<div class="mt-1">${seloCor(o.status_nome, o.status_cor)}</div>` : ""}
        </div>`;
}

function coluna(c, maior) {
    const parte = maior > 0 ? Math.round(((dados.total > 0 ? c.total : c.quantidade) / maior) * 100) : 0;
    const percentual = dados.total > 0 ? (c.total / dados.total) * 100 : (dados.quantidade ? (c.quantidade / dados.quantidade) * 100 : 0);
    const cor = c.cor ? corParaHex(c.cor) : "#9aa5b1";
    const restantes = c.quantidade - c.cartoes.length;
    return `
        <section class="funil-coluna" data-fase="${c.fase ?? ""}" ${c.fora ? 'data-fora="1"' : ""} aria-label="Fase ${escapar(c.nome)}">
            <header class="funil-cabecalho" style="--funil-cor:${cor}" title="${c.fora ? "Oportunidades numa fase que não faz parte da estratégia" : ""}">
                <h2><span>${c.fora ? "" : `<span class="text-muted mr-1">${c.ordem}.</span>`}${escapar(c.nome)}${c.encerra === "S" ? ' <i class="fas fa-flag-checkered text-muted" title="Encerra a estratégia"></i>' : ""}</span>
                    <span class="badge badge-light border">${c.quantidade.toLocaleString("pt-BR")}</span></h2>
                <div class="d-flex justify-content-between"><span class="funil-valor">${moedaBr(c.total)}</span><small class="text-muted">${percentual.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do total</small></div>
                <div class="funil-barra" aria-hidden="true"><span style="width:${parte}%"></span></div>
            </header>
            <div class="funil-lista">
                ${c.cartoes.map((o) => cartao(o, c.fase)).join("") || '<div class="funil-mais">Nenhuma oportunidade.</div>'}
                ${restantes > 0 ? `<div class="funil-mais">+ ${restantes.toLocaleString("pt-BR")} oportunidade${restantes === 1 ? "" : "s"} nesta fase. <a href="#" data-ver-lista="${c.fase ?? ""}">Ver na lista</a></div>` : ""}
            </div>
        </section>`;
}

function desenhar() {
    const $q = $("#funil_quadro");
    if (!dados || !dados.colunas.length) {
        $q.html('<div class="alert alert-info w-100 mb-0">Esta estratégia não tem fases. Cadastre as fases em CRM e BI &gt; Cadastros &gt; Estratégias.</div>');
        return;
    }
    const maior = Math.max(...dados.colunas.map((c) => (dados.total > 0 ? c.total : c.quantidade)), 0);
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
    const r = await api_requisicao("GET", `/crm_oportunidade/funil?${new URLSearchParams(filtros).toString()}`);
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
            const r = await gravarFase({ codigo }, destino);
            if (r) await carregar();
        });
}

/* ------------------------------------------------------------------ Início */

$(async function () {
    const listas = await api_get("/crm_oportunidade/opcoes", {}).catch(() => null);
    if (!listas) {
        $("#funil_quadro").html('<div class="alert alert-warning w-100 mb-0">Não foi possível carregar as listas. Recarregue a página.</div>');
        return;
    }
    opcoes = listas;
    listas.estrategias.forEach((e) => $("#filtro_estrategia").append(new Option(`${e.texto}${e.ativo === "N" ? " (inativa)" : ""}`, e.codigo)));
    listas.status.forEach((s) => $("#filtro_status").append(new Option(s.texto, s.codigo)));
    listas.colaboradores.forEach((c) => {
        $("#filtro_colaborador").append(new Option(c.texto, c.valor));
        $("#filtro_responsavel").append(new Option(c.texto, c.valor));
    });
    restaurarFiltros();

    // Prévia: a mesma da listagem; depois de mudar a fase ou incluir uma nota, o funil e a prévia são atualizados
    painel = criarPainelDetalhe({
        chave: "crm_funil", carregar: carregarResumo, desenhar: desenharResumo,
        aoFechar: () => $(".funil-cartao").removeClass("funil-ativo"),
    });
    ligarPrevia(painel);
    ligarAcoesOportunidade({
        aoAtualizar: async (codigo) => {
            await carregar();
            if (painel.aberto() && painel.atual() === String(codigo)) painel.abrir(codigo);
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
            // Abre a lista com os mesmos filtros e a fase da coluna
            const f = lerFiltros();
            const fase = $(this).attr("data-ver-lista");
            try { sessionStorage.setItem("crm_oportunidades_filtros", JSON.stringify({ ...f, situacao: f.situacao || "", fase })); } catch (er) { /* sem armazenamento */ }
            location.href = rota();
        });
    $(document).on("keydown", (e) => { if (e.key === "Escape" && painel.aberto()) painel.fechar(); });
    ligarArrastar();

    let espera = null;
    $("#filtro_texto").on("input", () => { clearTimeout(espera); espera = setTimeout(carregar, 400); });
    $("#filtros-funil select, #filtro_data_de, #filtro_data_ate").on("change", carregar);
    $("#btnAtualizarFunil").on("click", carregar);
    $("#btnLimparFiltros").on("click", () => { limparFiltros(); carregar(); });

    await carregar();
});
