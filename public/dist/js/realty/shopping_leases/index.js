import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesLocacao, lembrar } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Shopping > Locações > Lista de locações: listagem com filtros na tela (situação, término vencido, empresa), filtro
 * avançado, colunas escolhidas, prévia lateral, menu "Mais ações", exportação, relatório de locações e remoção dos
 * selecionados (tudo ou nada; com ordem, extra ou título não é removida).
 */

const TELA = "locacoes_shopping";
const CHAVE_FILTROS = "locacoes_shopping_filtros";
const CHAVE_AVANCADO = "locacoes_shopping_filtro_avancado";
const ATIVO_PADRAO = "S";
const SELETORES = { ativo: "#filtro_ativo", vencida: "#filtro_vencida", filial: "#filtro_filial" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.entries(SELETORES).forEach(([campo, seletor]) => { if ($(seletor).val()) filtros[campo] = $(seletor).val(); });
    return filtros;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), ativo: $("#filtro_ativo").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(SELETORES).forEach((s) => $(s).val(""));
    $("#filtro_ativo").val(ATIVO_PADRAO);
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            const valor = String(salvos[campo] || "");
            // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
            $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : (campo === "ativo" ? ATIVO_PADRAO : ""));
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.ativo) partes.push(f.ativo === "S" ? "ativas" : "inativas");
    if (f.vencida) partes.push("término vencido");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text([`${qtd} ${total === 1 ? "locação" : "locações"}`, ...partes].join(" · "));
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/shp_locacao/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

/** 409: locações com ordem de faturamento, extra ou título. */
function avisarBloqueados(bloqueados, mensagem, qtdSelecionados) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhuma locação foi removida", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome)}</b>: ${escapar(b.usos.join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhuma locação foi removida",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionados ? "As locações selecionadas já têm movimento e não podem" : `${bloqueados.length} das ${qtdSelecionados} locações selecionadas já têm movimento e não podem`} ser removidas:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Desmarque essas locações e remova as demais. Para encerrar uma locação com movimento, use Mais ações &gt; Inativar locação.</p>`,
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);

    // Filtro avançado: condições com qualquer campo da locação (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/shp_locacao/filtros",
        nomeSingular: "locação",
        nomePlural: "locações",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/shp_locacao/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();

    /** URL da exportação com os filtros e a ordem atuais da grid (e os parâmetros a mais do relatório). */
    const urlExportacao = (formato, extras = {}) => {
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(","), ...extras };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) complemento.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "codigo", direcao });
        return `${window.base_url || ""}/realty/shopping_leases/exportar/${formato}?${params}`;
    };

    /** Relatório de locações (menu Exportar): as selecionadas ou, sem seleção, as do período de cadastro escolhido. */
    const abrirRelatorio = async () => {
        const aviso = avisoPermissao("relatorio");
        if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        const ids = selecionados();
        const iso = (d) => d.toLocaleDateString("sv-SE");
        const inicio = new Date();
        inicio.setFullYear(inicio.getFullYear() - 1);
        const resposta = await Swal.fire({
            title: "Relatório de locações",
            html: `<div class="text-left">
                <div class="form-group">
                    <label for="rel_modelo">Relatório por</label>
                    <select id="rel_modelo" class="form-control">
                        <option value="box">Box</option>
                        <option value="locatario">Locatário</option>
                        <option value="proprietario">Proprietário</option>
                    </select>
                </div>
                <div class="custom-control custom-checkbox mb-3">
                    <input type="checkbox" class="custom-control-input" id="rel_agrupar">
                    <label class="custom-control-label" for="rel_agrupar">Agrupar, com o total de cada grupo</label>
                </div>
                ${ids.length ? `<p class="mb-0">Com ${ids.length === 1 ? "a <b>1</b> locação selecionada" : `as <b>${ids.length}</b> locações selecionadas`}.</p>` : `
                <div class="form-row">
                    <div class="form-group col-6"><label for="rel_inicio">Cadastro de</label><input type="date" id="rel_inicio" class="form-control" value="${iso(inicio)}"></div>
                    <div class="form-group col-6"><label for="rel_fim">até</label><input type="date" id="rel_fim" class="form-control" value="${iso(new Date())}"></div>
                </div>
                <div class="form-group">
                    <label for="rel_filial">Empresa</label>
                    <select id="rel_filial" class="form-control">${$("#filtro_filial").html()}</select>
                </div>
                <div class="custom-control custom-checkbox">
                    <input type="checkbox" class="custom-control-input" id="rel_ativas" checked>
                    <label class="custom-control-label" for="rel_ativas">Só locações ativas</label>
                </div>`}</div>`,
            showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
            didOpen: () => $("#rel_filial").val($("#filtro_filial").val()),
            preConfirm: () => {
                const dados = { relatorio: "locacoes", modelo: $("#rel_modelo").val(), agrupar: $("#rel_agrupar").is(":checked") ? "S" : "N" };
                if (ids.length) return { ...dados, ids: ids.join(",") };
                const [de, ate] = [$("#rel_inicio").val(), $("#rel_fim").val()];
                if (de && ate && de > ate) { Swal.showValidationMessage("A data final deve ser igual ou depois da inicial."); return false; }
                if (de) dados.cadastro_inicio = de;
                if (ate) dados.cadastro_fim = ate;
                if ($("#rel_ativas").is(":checked")) dados.ativo = "S";
                if ($("#rel_filial").val()) Object.assign(dados, { filial: $("#rel_filial").val(), filial_nome: $("#rel_filial option:selected").text() });
                return dados;
            },
        });
        if (!resposta.isConfirmed) return;
        // Total só para decidir se sai na hora ou em segundo plano (acima de 1.000)
        const d = resposta.value;
        let total = ids.length;
        if (!total) {
            const filtros = Object.fromEntries(Object.entries(d).filter(([k]) => ["cadastro_inicio", "cadastro_fim", "ativo", "filial"].includes(k)));
            const r = await api_get("/shp_locacao/", { ...filtros, somente_total: 1 }).catch(() => null);
            total = Number(r && r.total) || 0;
            if (r && !total) return Swal.fire({ icon: "info", title: "Nenhuma locação", text: "Não há locações cadastradas no período e nos filtros escolhidos." });
        }
        abrirExportacao({ url: `${window.base_url || ""}/realty/shopping_leases/exportar/pdf?${new URLSearchParams(d)}`, formato: "pdf", total, titulo: "Relatório de locações do Shopping" });
    };
    $("#btnRelatorio").on("click", (e) => { e.preventDefault(); abrirRelatorio(); });

    configurarAcoes({
        depoisDeMudar: () => { if (painel.aberto()) painel.abrir(painel.atual()); recarregar(); },
    });
    ligarAcoesLocacao();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid), aoLinha: lembrar }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { guardarFiltros(); tabela.ajax.reload(); }, 350);
    });
    $(Object.values(SELETORES).join(", ")).on("change", () => { guardarFiltros(); tabela.ajax.reload(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia da locação: o clique na linha abre o painel lateral; duplo clique ou Enter abre a locação
    const painel = criarPainelDetalhe({ chave: "locacoes_shopping", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-locacoes", grid: "#datatable-locacoes-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/shopping_leases/view/" + codigo; },
    });

    $("#datatable-list-locacoes").on("change", "#datatable-locacoes-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnAbrirRemover").on("click", () => { if (selecionados().length) $("#modalDelete").modal("show"); });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;

        // Tudo ou nada: se alguma selecionada tiver ordem, extra ou título, a API não exclui nenhum e responde 409
        const resultado = await api_requisicao("DELETE", "/shp_locacao/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        if (painel.aberto()) painel.fechar();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as locações com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
