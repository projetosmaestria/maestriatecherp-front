import { criarListagem } from "./utils/listagem.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { configurarAcoes, ligarAcoesImovel, lembrar } from "./utils/acoes.js";
import { ligarRelatorios } from "./utils/relatorios.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

const TELA = "imoveis";
const CHAVE_FILTROS = "imoveis_filtros";
const CHAVE_AVANCADO = "imoveis_filtro_avancado";
const ROTULOS = {
    ativo: { S: "Ativos", N: "Inativos" },
    locacao: { S: "Com locação ativa", N: "Sem locação ativa" },
    tipo_admin: { P: "Própria", A: "Administrada", sem: "Sem tipo" },
};
const SELETORES = { filial: "#filtro_filial", ativo: "#filtro_ativo", locacao: "#filtro_locacao", tipo_admin: "#filtro_tipo" };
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            const valor = String(salvos[campo] || "");
            // Valor que deixou de existir (ex.: empresa não liberada) volta para "Todos"
            $(seletor).val($(seletor).find("option").filter((_, o) => o.value === valor).length ? valor : "");
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    ["ativo", "locacao", "tipo_admin"].forEach((c) => { if (f[c]) partes.push(ROTULOS[c][f[c]]); });
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "imóvel" : "imóveis";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Opções da API: empresas liberadas (filtro "Empresa") e se o cliente tem o módulo Shopping. */
async function carregarOpcoes() {
    const resposta = await api_get("/imovel/opcoes").catch(() => null);
    const empresas = resposta && Array.isArray(resposta.empresas) ? resposta.empresas : [];
    empresas.forEach((e) => $("#filtro_filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    return { shopping: !!(resposta && resposta.shopping) };
}

/** 409: imóveis com movimento, com o que os usa. */
function avisarBloqueados(bloqueados, mensagem, qtdSelecionados) {
    if (!bloqueados.length) return Swal.fire({ icon: "warning", title: "Nenhum imóvel foi removido", html: escapar(mensagem || "") });
    const itens = bloqueados.map((b) => `<li><b>${escapar(b.nome)}</b> (cód. ${escapar(b.codigo)}): ${escapar(b.usos.join(", "))}</li>`).join("");
    return Swal.fire({
        icon: "warning",
        title: "Nenhum imóvel foi removido",
        html: `<p class="text-left">${bloqueados.length === qtdSelecionados ? "Os imóveis selecionados têm movimento" : `${bloqueados.length} dos ${qtdSelecionados} imóveis selecionados têm movimento`} e não podem ser removidos:</p>
            <ul class="text-left small mb-2" style="max-height:240px;overflow:auto">${itens}</ul>
            <p class="text-left small text-muted mb-0">Desmarque esses imóveis e remova os demais, ou inative-os pelo menu "Mais ações".</p>`,
    });
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    // Filtro avançado: condições com qualquer campo do imóvel (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/imovel/filtros",
        nomeSingular: "imóvel",
        nomePlural: "imóveis",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/imovel/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    const [, colunasGrid, opcoes] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA), carregarOpcoes()]);
    restaurarFiltros();
    configurarAcoes({ comShopping: opcoes.shopping, depoisDeMudar: () => { if (painel.aberto()) painel.abrir(painel.atual()); recarregar(); } });
    ligarAcoesImovel();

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
        $("#filtro_texto").val("");
        Object.values(SELETORES).forEach((s) => $(s).val(""));
        guardarFiltros();
        tabela.ajax.reload();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do imóvel: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    const painel = criarPainelDetalhe({ chave: "imoveis", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-properties", grid: "#datatable-imoveis-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/realty/properties/view/" + codigo; },
    });

    $("#datatable-list-properties").on("change", "#datatable-imoveis-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Tudo ou nada: se algum selecionado tiver movimento, a API não exclui nenhum e responde 409 com os que impedem
        const resultado = await api_requisicao("DELETE", "/imovel/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"](resultado.dados.message, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Relatórios (Relação de imóveis e Imóveis por proprietário) dos selecionados ou dos filtrados
    ligarRelatorios({ tabela: () => tabela, lerFiltros, filtroAvancado, shopping: opcoes.shopping });

    // Exporta todos os imóveis com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_nome = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "identificacao", direcao });
        const url = `${window.base_url || ""}/realty/properties/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
