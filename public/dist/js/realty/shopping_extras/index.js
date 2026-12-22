import { criarListagem, textoTotais } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesExtra, lembrar } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { dataBr, escapar } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Shopping > Faturamento > Extras: listagem com filtros na tela (situação, débito ou crédito, tipo, empresa, vencimento),
 * totais de débitos, créditos e saldo dos registros filtrados, filtro avançado, colunas escolhidas, prévia lateral, menu
 * "Mais ações", exportação, relatório de extras e remoção dos selecionados (tudo ou nada; em ordem ou em nota não é removido).
 */

const TELA = "extras_shopping";
const CHAVE_FILTROS = "extras_shopping_filtros";
const CHAVE_AVANCADO = "extras_shopping_filtro_avancado";
const SITUACAO_PADRAO = "A";
const SELETORES = {
    situacao: "#filtro_situacao", deb_cre: "#filtro_deb_cre", tipo: "#filtro_tipo", filial: "#filtro_filial",
    vencimento_inicio: "#filtro_vencimento_inicio", vencimento_fim: "#filtro_vencimento_fim",
};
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), situacao: $("#filtro_situacao").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function filtrosPadrao() {
    $("#filtro_texto").val("");
    Object.values(SELETORES).forEach((s) => $(s).val(""));
    $("#filtro_situacao").val(SITUACAO_PADRAO);
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            const valor = String(salvos[campo] || "");
            if ($(seletor).is("input")) { $(seletor).val(valor); return; }
            // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
            $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : (campo === "situacao" ? SITUACAO_PADRAO : ""));
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total, totais }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.situacao) partes.push({ A: "em aberto", O: "em ordem", F: "faturados" }[f.situacao]);
    if (f.deb_cre) partes.push(f.deb_cre === "C" ? "créditos" : "débitos");
    if (f.tipo) partes.push($("#filtro_tipo option:selected").text().toLowerCase());
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.vencimento_inicio || f.vencimento_fim) {
        partes.push(`vencimento${f.vencimento_inicio ? ` de ${dataBr(f.vencimento_inicio)}` : ""}${f.vencimento_fim ? ` até ${dataBr(f.vencimento_fim)}` : ""}`);
    }
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text([`${qtd} ${total === 1 ? "extra" : "extras"}`, ...partes].join(" · "));
    $("#totais_extras").html(totais && total ? textoTotais(totais) : "");
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/shp_extra/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

/** 409: extras em ordem de faturamento ou em nota. */
function avisarBloqueados(bloqueados, mensagem, qtdSelecionados) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhum extra foi removido", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome)}</b>: ${escapar(b.usos.join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhum extra foi removido",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionados ? "Os extras selecionados não podem" : `${bloqueados.length} dos ${qtdSelecionados} extras selecionados não ${bloqueados.length === 1 ? "pode" : "podem"}`} ser removidos:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Desmarque esses extras e remova os demais. Só o que está em aberto pode ser removido.</p>`,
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

    // Filtro avançado: condições com qualquer campo do extra (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/shp_extra/filtros",
        nomeSingular: "extra",
        nomePlural: "extras",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/shp_extra/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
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
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || colunasGrid.atuais[coluna - 1] || "vencimento", direcao });
        return `${window.base_url || ""}/realty/shopping_extras/exportar/${formato}?${params}`;
    };

    /** Relatório de extras (menu Exportar): os selecionados ou, sem seleção, os do período de vencimento escolhido. */
    const abrirRelatorio = async () => {
        const aviso = avisoPermissao("relatorio");
        if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
        const ids = selecionados();
        const campos = { rel_situacao: "#filtro_situacao", rel_tipo: "#filtro_tipo", rel_filial: "#filtro_filial" };
        const resposta = await Swal.fire({
            title: "Relatório de extras",
            html: `<div class="text-left">
                <div class="form-group">
                    <label for="rel_modelo">Relatório por</label>
                    <select id="rel_modelo" class="form-control">
                        <option value="box">Box</option>
                        <option value="servico">Serviço</option>
                        <option value="locatario">Locatário atual</option>
                        <option value="proprietario">Proprietário</option>
                    </select>
                </div>
                <div class="custom-control custom-checkbox mb-3">
                    <input type="checkbox" class="custom-control-input" id="rel_agrupar" checked>
                    <label class="custom-control-label" for="rel_agrupar">Agrupar, com o total de cada grupo</label>
                </div>
                ${ids.length ? `<p class="mb-0">Com ${ids.length === 1 ? "o <b>1</b> extra selecionado" : `os <b>${ids.length}</b> extras selecionados`}.</p>` : `
                <div class="form-row">
                    <div class="form-group col-6"><label for="rel_inicio">Vencimento de</label><input type="date" id="rel_inicio" class="form-control"></div>
                    <div class="form-group col-6"><label for="rel_fim">até</label><input type="date" id="rel_fim" class="form-control"></div>
                    <div class="form-group col-6"><label for="rel_situacao">Situação</label><select id="rel_situacao" class="form-control">${$("#filtro_situacao").html()}</select></div>
                    <div class="form-group col-6"><label for="rel_tipo">Tipo</label><select id="rel_tipo" class="form-control">${$("#filtro_tipo").html()}</select></div>
                </div>
                <div class="form-group mb-0"><label for="rel_filial">Empresa</label><select id="rel_filial" class="form-control">${$("#filtro_filial").html()}</select></div>`}</div>`,
            showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
            didOpen: () => {
                Object.entries(campos).forEach(([id, seletor]) => $(`#${id}`).val($(seletor).val()));
                $("#rel_inicio").val($("#filtro_vencimento_inicio").val());
                $("#rel_fim").val($("#filtro_vencimento_fim").val());
            },
            preConfirm: () => {
                const dados = { relatorio: "extras", modelo: $("#rel_modelo").val(), agrupar: $("#rel_agrupar").is(":checked") ? "S" : "N" };
                if (ids.length) return { ...dados, ids: ids.join(",") };
                const [de, ate] = [$("#rel_inicio").val(), $("#rel_fim").val()];
                if (de && ate && de > ate) { Swal.showValidationMessage("A data final deve ser igual ou depois da inicial."); return false; }
                if (de) dados.vencimento_inicio = de;
                if (ate) dados.vencimento_fim = ate;
                if ($("#rel_situacao").val()) dados.situacao = $("#rel_situacao").val();
                if ($("#rel_tipo").val()) dados.tipo = $("#rel_tipo").val();
                if ($("#rel_filial").val()) Object.assign(dados, { filial: $("#rel_filial").val(), filial_nome: $("#rel_filial option:selected").text() });
                return dados;
            },
        });
        if (!resposta.isConfirmed) return;
        // Total só para decidir se sai na hora ou em segundo plano (acima de 1.000)
        const d = resposta.value;
        let total = ids.length;
        if (!total) {
            const filtros = Object.fromEntries(Object.entries(d).filter(([k]) => ["vencimento_inicio", "vencimento_fim", "situacao", "tipo", "filial"].includes(k)));
            const r = await api_get("/shp_extra/", { ...filtros, somente_total: 1 }).catch(() => null);
            total = Number(r && r.total) || 0;
            if (r && !total) return Swal.fire({ icon: "info", title: "Nenhum extra", text: "Não há extras no período e nos filtros escolhidos." });
        }
        abrirExportacao({ url: `${window.base_url || ""}/realty/shopping_extras/exportar/pdf?${new URLSearchParams(d)}`, formato: "pdf", total, titulo: "Relatório de extras do Shopping" });
    };
    $("#btnRelatorio").on("click", (e) => { e.preventDefault(); abrirRelatorio(); });

    configurarAcoes({
        depoisDeExcluir: () => {
            if (painel.aberto()) painel.fechar();
            tabela.column(0).checkboxes.deselectAll();
            recarregar();
        },
        depoisDeFaturar: (codigo) => {
            if (painel.aberto()) painel.abrir(codigo);
            recarregar();
        },
    });
    ligarAcoesExtra();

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

    // Prévia do extra: o clique na linha abre o painel lateral; duplo clique ou Enter abre o extra
    const painel = criarPainelDetalhe({ chave: "extras_shopping", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-extras", grid: "#datatable-extras-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/shopping_extras/view/" + codigo; },
    });

    $("#datatable-list-extras").on("change", "#datatable-extras-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnAbrirRemover").on("click", () => { if (selecionados().length) $("#modalDelete").modal("show"); });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;

        // Tudo ou nada: se algum selecionado estiver em ordem ou em nota, a API não exclui nenhum e responde 409
        const resultado = await api_requisicao("DELETE", "/shp_extra/" + ids);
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

    // Exporta todos os extras com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
