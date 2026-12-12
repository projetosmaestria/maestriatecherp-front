import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo, ligarPrevia } from "./utils/detalhe.js";
import { ligarAcoesOportunidade } from "./utils/acoes.js";
import { moedaBr, rota } from "./utils/comum.js";

/*
 * CRM e BI > Oportunidades (190 - CRM Lista de Oportunidades do desktop): listagem no padrão das telas, com filtros
 * na barra (situação, estratégia, fase, status, probabilidade, colaborador, responsável e período), filtro avançado,
 * colunas escolhidas pelo usuário, prévia com as fases, Mais ações, exportação e os totais dos filtrados.
 */

const CHAVE_FILTROS = "crm_oportunidades_filtros";
const CHAVE_AVANCADO = "crm_oportunidades_filtro_avancado";
const SELECTS = ["situacao", "estrategia", "fase", "status", "probabilidade", "colaborador", "responsavel", "data_campo"];
const PADRAO = { situacao: "A", data_campo: "termino" };
let filtroAvancado = null;
let opcoes = { estrategias: [], fases: [] };

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    SELECTS.forEach((c) => { f[c] = $("#filtro_" + c).val() || ""; });
    f.data_de = $("#filtro_data_de").val();
    f.data_ate = $("#filtro_data_ate").val();
    if (!f.data_de && !f.data_ate) delete f.data_campo;
    return f;
}

function lerFiltros() {
    const filtros = Object.fromEntries(Object.entries(lerFiltrosRapidos()).filter(([, v]) => v !== ""));
    // Situação "Todas" vai vazia (a API sem o filtro traz abertas e encerradas)
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        const f = lerFiltrosRapidos();
        f.data_campo = $("#filtro_data_campo").val();
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(f));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

/** Fases do filtro: as da estratégia escolhida (em ordem) ou todas. */
function preencherFases(valor = "") {
    const e = opcoes.estrategias.find((x) => String(x.codigo) === String($("#filtro_estrategia").val()));
    const lista = e ? e.fases.map((f) => ({ valor: f.fase, texto: f.descricao })) : opcoes.fases;
    const $f = $("#filtro_fase").empty().append(new Option("Todas", ""));
    lista.forEach((f) => $f.append(new Option(f.texto, f.valor)));
    $f.val(lista.some((f) => String(f.valor) === String(valor)) ? String(valor) : "");
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const f = { ...PADRAO, ...(salvos || {}) };
    $("#filtro_texto").val(f.texto || "");
    SELECTS.filter((c) => c !== "fase").forEach((c) => $("#filtro_" + c).val(f[c] !== undefined ? String(f[c]) : ""));
    if (!$("#filtro_data_campo").val()) $("#filtro_data_campo").val("termino");
    preencherFases(f.fase || "");
    $("#filtro_data_de").val(f.data_de || "");
    $("#filtro_data_ate").val(f.data_ate || "");
}

const textoSelecionado = (c) => ($("#filtro_" + c).val() ? $(`#filtro_${c} option:selected`).text() : "");

function descreverFiltros(total, totais) {
    const f = lerFiltros();
    const partes = [];
    ["estrategia", "fase", "status", "probabilidade"].forEach((c) => { if (f[c]) partes.push(textoSelecionado(c)); });
    if (f.colaborador) partes.push(`colaborador ${textoSelecionado("colaborador")}`);
    if (f.responsavel) partes.push(`responsável ${textoSelecionado("responsavel")}`);
    if (f.data_de || f.data_ate) {
        const br = (d) => d.split("-").reverse().join("/");
        partes.push(`${textoSelecionado("data_campo").toLowerCase()} ${f.data_de ? `de ${br(f.data_de)} ` : ""}${f.data_ate ? `até ${br(f.data_ate)}` : ""}`.trim());
    }
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const situacao = { A: "aberta", E: "encerrada" }[f.situacao || ""];
    const nome = `oportunidade${total === 1 ? "" : "s"}${situacao ? ` ${situacao}${total === 1 ? "" : "s"}` : ""}`;
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
    const t = totais || {};
    $("#totais_oportunidades").html(total ? `
        <div><small class="text-muted d-block">Produtos</small><strong class="grid-numero">${moedaBr(t.produtos)}</strong></div>
        <div><small class="text-muted d-block">Serviços</small><strong class="grid-numero">${moedaBr(t.servicos)}</strong></div>
        <div><small class="text-muted d-block">Total dos filtrados</small><strong class="grid-numero">${moedaBr(t.total)}</strong></div>` : "");
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da oportunidade (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "crm_oportunidades",
        catalogo: "/crm_oportunidade/filtros",
        nomeSingular: "oportunidade",
        nomePlural: "oportunidades",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/crm_oportunidade/", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [listas, , colunasGrid] = await Promise.all([
        api_get("/crm_oportunidade/opcoes", {}).catch(() => null),
        filtroAvancado.restaurar(lerAvancadoSalvo()),
        carregarColunasGrid("crm_oportunidades"),
    ]);
    if (listas) {
        opcoes = listas;
        listas.estrategias.forEach((e) => $("#filtro_estrategia").append(new Option(e.texto, e.codigo)));
        listas.status.forEach((s) => $("#filtro_status").append(new Option(s.texto, s.codigo)));
        listas.colaboradores.forEach((c) => {
            $("#filtro_colaborador").append(new Option(c.texto, c.valor));
            $("#filtro_responsavel").append(new Option(c.texto, c.valor));
        });
    } else {
        toastr["warning"]("Não foi possível carregar as listas dos filtros. Recarregue a página.");
    }
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "crm_oportunidades", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_estrategia").on("change", () => preencherFases($("#filtro_fase").val()));
    $("#filtro_situacao, #filtro_estrategia, #filtro_fase, #filtro_status, #filtro_probabilidade, #filtro_colaborador, #filtro_responsavel, #filtro_data_de, #filtro_data_ate").on("change", recarregar);
    $("#filtro_data_campo").on("change", () => {
        if ($("#filtro_data_de").val() || $("#filtro_data_ate").val()) recarregar();
        else guardarFiltros();
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto, #filtro_data_de, #filtro_data_ate").val("");
        SELECTS.forEach((c) => $("#filtro_" + c).val(PADRAO[c] || ""));
        preencherFases("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: o clique na linha abre o painel lateral; duplo clique ou Enter abre a oportunidade
    const painel = criarPainelDetalhe({ chave: "crm_oportunidades", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPrevia(painel);
    ligarAcoesOportunidade({
        // Depois de mudar a fase ou incluir uma nota: atualiza a grid e a prévia aberta
        aoAtualizar: (codigo) => {
            if (tabela) tabela.ajax.reload(null, false);
            if (painel.atual() === String(codigo)) painel.abrir(codigo);
        },
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-oportunidades", grid: "#datatable-oportunidades-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = rota(`/view/${codigo}`); },
    });

    $("#datatable-list-oportunidades").on("change", "#datatable-oportunidades-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // A API devolve o motivo (403 com o caminho da permissão, 409 com os vínculos); com alguma em uso, nenhuma sai
        let resultado = await api_requisicao("DELETE", "/crm_oportunidade/" + ids);
        // Com tarefas ligadas, a API pede a confirmação com a quantidade: elas saem junto
        if (resultado.status === 409 && resultado.dados && resultado.dados.codigo === "confirmar_tarefas") {
            const confirma = await Swal.fire({
                icon: "warning", title: "Excluir também as tarefas?", text: resultado.mensagem,
                showCancelButton: true, confirmButtonText: "Excluir tudo", cancelButtonText: "Cancelar", confirmButtonColor: "#d33",
            });
            if (!confirma.isConfirmed) return;
            resultado = await api_requisicao("DELETE", `/crm_oportunidade/${ids}?tarefas=1`);
        }
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.mensagem || "Oportunidade(s) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto() && ids.split(",").includes(painel.atual())) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as oportunidades com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        ["estrategia", "fase", "status", "colaborador", "responsavel"].forEach((c) => { if (filtros[c]) extras[c + "_texto"] = textoSelecionado(c); });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao });
        const url = `${rota("/exportar/" + formato)}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: "Oportunidades" });
    });

    // Relatório de oportunidades (PDF do desktop): filtros e ordem atuais + itens a exibir e agrupamento com subtotais
    $("#btnRelatorioOportunidades").on("click", async (e) => {
        e.preventDefault();
        const salvo = JSON.parse(localStorage.getItem("crm_relatorio_oportunidades") || "{}");
        const marcado = (c) => (salvo[c] ? "checked" : "");
        const grupos = { "": "Sem agrupar", colaborador: "Colaborador", responsavel: "Responsável", cliente: "Cliente", status: "Status", evento: "Evento", estrategia: "Estratégia" };
        const escolha = await Swal.fire({
            title: "Relatório de oportunidades",
            html: `<div class="text-left">
                <p class="text-muted small mb-2">Sai com os filtros e a ordem atuais da listagem (até 3.000 oportunidades).</p>
                <label class="d-block mb-1 font-weight-bold">Exibir</label>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="rel_produtos" ${marcado("produtos")}><label class="custom-control-label" for="rel_produtos">Produtos</label></div>
                <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="rel_servicos" ${marcado("servicos")}><label class="custom-control-label" for="rel_servicos">Serviços</label></div>
                <div class="custom-control custom-checkbox mb-3"><input type="checkbox" class="custom-control-input" id="rel_pedidos" ${marcado("pedidos")}><label class="custom-control-label" for="rel_pedidos">Pedidos gerados</label></div>
                <label class="d-block mb-1 font-weight-bold" for="rel_agrupar">Agrupar por (com subtotais)</label>
                <select id="rel_agrupar" class="form-control">${Object.entries(grupos).map(([v, t]) => `<option value="${v}" ${salvo.agrupar === v ? "selected" : ""}>${t}</option>`).join("")}</select>
            </div>`,
            showCancelButton: true,
            confirmButtonText: "Gerar PDF",
            cancelButtonText: "Cancelar",
            focusConfirm: false,
            preConfirm: () => ({
                produtos: $("#rel_produtos").is(":checked"),
                servicos: $("#rel_servicos").is(":checked"),
                pedidos: $("#rel_pedidos").is(":checked"),
                agrupar: $("#rel_agrupar").val() || "",
            }),
        });
        if (!escolha.isConfirmed) return;
        localStorage.setItem("crm_relatorio_oportunidades", JSON.stringify(escolha.value));

        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = lerFiltros();
        const extras = {};
        ["estrategia", "fase", "status", "colaborador", "responsavel"].forEach((c) => { if (filtros[c]) extras[c + "_texto"] = textoSelecionado(c); });
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const opcoes = escolha.value;
        const params = new URLSearchParams({
            ...filtros, ...extras, ordem: ordenacao[coluna] || "codigo", direcao, agrupar: opcoes.agrupar,
            produtos: opcoes.produtos ? "1" : "0", servicos: opcoes.servicos ? "1" : "0", pedidos: opcoes.pedidos ? "1" : "0",
        });

        Swal.fire({ title: "Gerando o relatório…", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        try {
            const resposta = await fetch(`${rota("/relatorio")}?${params}`, { credentials: "same-origin" });
            const tipo = resposta.headers.get("Content-Type") || "";
            if (!resposta.ok || !tipo.includes("pdf")) {
                const texto = await resposta.text();
                Swal.fire({ icon: "warning", title: "Não foi possível gerar o relatório", text: resposta.ok ? "Tente novamente." : texto.slice(0, 500) });
                return;
            }
            const arquivo = URL.createObjectURL(await resposta.blob());
            const link = Object.assign(document.createElement("a"), { href: arquivo, download: `relatorio-oportunidades.pdf` });
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(arquivo), 60000);
            Swal.close();
        } catch (erro) {
            Swal.fire({ icon: "error", title: "Não foi possível gerar o relatório", text: "Verifique a conexão e tente novamente." });
        }
    });

    $("#filtro_texto").trigger("focus");
});
