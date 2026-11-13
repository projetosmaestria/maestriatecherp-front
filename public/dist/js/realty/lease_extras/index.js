import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesExtra, lembrar, lancamento } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";
import { avisoPermissao } from "../../helpers/permissao.js";

/*
 * Imobiliária > Lançamentos extras da locação: listagem com filtros na tela (situação, cobrança/desconto, período de
 * vencimento, empresa), filtro avançado, colunas escolhidas, prévia lateral, menu "Mais ações", exportação, relatório
 * agrupado, totais de cobranças e de descontos (separados) e remoção dos selecionados (tudo ou nada; em prévia ou
 * faturado não é removido; em aberto já numa ordem de aluguel pede confirmação).
 */

const TELA = "extras_locacao";
const CHAVE_FILTROS = "extras_locacao_filtros";
const CHAVE_AVANCADO = "extras_locacao_filtro_avancado";
// Como a consulta do desktop abre: em aberto (com a prévia) e faturados
const SITUACAO_PADRAO = "A,P,F";
const SELETORES = { situacao: "#filtro_situacao", deb_cre: "#filtro_deb_cre", inicio: "#filtro_inicio", fim: "#filtro_fim", filial: "#filtro_filial" };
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
            if ($(seletor).is("select")) {
                // Valor que deixou de existir (ex.: empresa não liberada) volta para o padrão
                $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : (campo === "situacao" ? SITUACAO_PADRAO : ""));
            } else {
                $(seletor).val(/^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : "");
            }
        });
    } catch (e) { /* armazenamento indisponível */ }
}

const dataBr = (d) => d.split("-").reverse().join("/");

function descreverFiltros({ total, cobrancas, descontos }) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    partes.push($("#filtro_situacao option:selected").text());
    if (f.deb_cre) partes.push(f.deb_cre === "C" ? "só cobranças" : "só descontos");
    if (f.inicio || f.fim) partes.push(`vencimento ${f.inicio ? `de ${dataBr(f.inicio)}` : ""}${f.fim ? ` até ${dataBr(f.fim)}` : ""}`.trim());
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    $("#resumo_filtros").text(`${qtd} ${total === 1 ? "lançamento" : "lançamentos"} · ${partes.join(" · ")}`);
    // Cobranças e descontos sempre separados (nunca somados juntos)
    $("#totais_extras").html(total
        ? `<span class="mr-3" title="Somam ao aluguel">Cobranças: <b class="grid-numero">${moeda(cobrancas)}</b></span><span class="mr-3" title="Abatem do aluguel">Descontos: <b class="grid-numero text-danger">${moeda(descontos)}</b></span>`
        : "");
}

/** Empresas liberadas (filtro "Empresa"). */
async function carregarOpcoes() {
    const resposta = await api_get("/locacao_extra/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
}

/** 409: lançamentos em prévia ou faturados. */
function avisarBloqueados(bloqueados, mensagem, qtdSelecionados) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhum lançamento foi removido", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome)}</b>: ${escapar(b.usos.join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhum lançamento foi removido",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionados ? "Os lançamentos selecionados não podem" : `${bloqueados.length} dos ${qtdSelecionados} lançamentos selecionados não podem`} ser removidos:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Desmarque esses lançamentos e remova os demais. Para remover um lançamento em prévia, exclua ou cancele antes a prévia da ordem de aluguel.</p>`,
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

    // Filtro avançado: condições com qualquer campo do lançamento e da locação (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/locacao_extra/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/locacao_extra/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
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
        const params = new URLSearchParams({ ...filtros, ...complemento, ordem: ordenacao[coluna] || "vencimento", direcao });
        return `${window.base_url || ""}/realty/lease_extras/exportar/${formato}?${params}`;
    };

    /** Relatório agrupado (Mais ações e menu Exportar): os selecionados ou, sem seleção, os filtrados; sem os cancelados. */
    const abrirRelatorioAgrupado = async () => {
        const aviso = avisoPermissao("relatorio");
        if (aviso) return Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
        const ids = selecionados();
        const total = ids.length || (tabela ? tabela.page.info().recordsDisplay : 0);
        const resposta = await Swal.fire({
            icon: "question",
            title: "Relatório agrupado",
            html: `<p class="text-left mb-2">${ids.length
                ? `Com os <b>${ids.length}</b> lançamento(s) selecionado(s).`
                : `Com os <b>${total.toLocaleString("pt-BR")}</b> lançamento(s) dos filtros atuais.`} Os cancelados não entram (como no SAX desktop).</p>
                <label for="relatorio_agrupar" class="d-block text-left mb-1">Agrupar por</label>
                <select id="relatorio_agrupar" class="form-control">
                    <option value="imovel">Imóvel</option>
                    <option value="servico">Serviço</option>
                    <option value="">Não agrupar</option>
                </select>`,
            showCancelButton: true, confirmButtonText: "Gerar PDF", cancelButtonText: "Cancelar",
            preConfirm: () => document.getElementById("relatorio_agrupar").value,
        });
        if (!resposta.isConfirmed) return;
        const extras = { relatorio: "agrupado", agrupar: resposta.value || "" };
        if (ids.length) extras.ids = ids.join(",");
        abrirExportacao({ url: urlExportacao("pdf", extras), formato: "pdf", total, titulo: "Relatório de extras da locação" });
    };

    configurarAcoes({
        depoisDeMudar: () => { if (painel.aberto()) painel.abrir(painel.atual()); recarregar(); },
        relatorio: abrirRelatorioAgrupado,
    });
    ligarAcoesExtra();
    $("#btnRelatorioAgrupado").on("click", (e) => { e.preventDefault(); abrirRelatorioAgrupado(); });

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

    // Prévia do lançamento: o clique na linha abre o painel lateral; duplo clique ou Enter abre o lançamento
    const painel = criarPainelDetalhe({ chave: "extras_locacao", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-extras", grid: "#datatable-extras-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/lease_extras/view/" + codigo; },
    });

    $("#datatable-list-extras").on("change", "#datatable-extras-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Antes de confirmar a remoção: avisa os em aberto que já estão numa ordem de aluguel (saem dela)
    $("#btnAbrirRemover").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const naOrdem = ids.map(lancamento).filter((r) => r && r.situacao === "A" && Number(r.ordem) > 0);
        if (naOrdem.length) {
            const itens = naOrdem.map((r) => `<li>Lançamento ${escapar(r.codigo)} (${escapar(r.servico_nome || `serviço ${r.servico}`)}, locação ${escapar(r.locacao)}): ordem nº ${escapar(r.ordem)}</li>`).join("");
            const resposta = await Swal.fire({
                icon: "warning",
                title: "Lançamentos já numa ordem de aluguel",
                html: `<p class="text-left">${naOrdem.length === 1 ? "Este lançamento em aberto já está" : `${naOrdem.length} lançamentos em aberto já estão`} numa ordem de aluguel e ${naOrdem.length === 1 ? "sairá" : "sairão"} dela:</p>
                    <ul class="text-left small mb-0" style="max-height:200px;overflow:auto">${itens}</ul>`,
                showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar",
            });
            if (!resposta.isConfirmed) return;
        }
        $("#modalDelete").modal("show");
    });

    $("#btnRemover").on("click", async () => {
        const ids = selecionados().join(",");
        if (!ids) return;

        // Tudo ou nada: se algum selecionado estiver em prévia ou faturado, a API não exclui nenhum e responde 409
        const resultado = await api_requisicao("DELETE", "/locacao_extra/" + ids);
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

    // Exporta todos os lançamentos com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        abrirExportacao({ url: urlExportacao(formato), formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
