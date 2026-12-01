import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesRoteiro } from "./utils/acoes.js";

/*
 * PPCP > Cadastros > Roteiros de produção — listagem no padrão de Cadastros > Fornecedores: filtros na tela,
 * filtro avançado, colunas escolhidas, exportação, prévia lateral e "Mais ações". API: /operacoes.
 */

const TELA = "roteiros_producao";
const CHAVE_FILTROS = "roteiros_producao_filtros";
const CHAVE_AVANCADO = "roteiros_producao_filtro_avancado";
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        tipo: $("#filtro_tipo").val(),
        grupo_id: $("#filtro_grupo").val(),
        setor_id: $("#filtro_setor").val(),
        celula_id: $("#filtro_celula").val(),
        uso: $("#filtro_uso").val(),
    };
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
        $("#filtro_tipo").val(salvos.tipo || "");
        $("#filtro_grupo").val(salvos.grupo_id || "");
        $("#filtro_setor").val(salvos.setor_id || "");
        $("#filtro_celula").val(salvos.celula_id || "");
        $("#filtro_uso").val(salvos.uso || "");
    } catch (e) { /* armazenamento indisponível */ }
}

const textoSelecionado = (id) => ($(id).val() ? $(`${id} option:selected`).text() : "");

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.tipo) partes.push(f.tipo === "G" ? "roteiros de grupo" : "roteiros de produto");
    if (f.grupo_id) partes.push(`grupo ${textoSelecionado("#filtro_grupo")}`);
    if (f.setor_id) partes.push(`setor ${textoSelecionado("#filtro_setor")}`);
    if (f.celula_id) partes.push(`célula ${textoSelecionado("#filtro_celula")}`);
    if (f.uso) partes.push(textoSelecionado("#filtro_uso").toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "roteiro" : "roteiros";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Setores, células e grupos de produtos para os filtros rápidos (as mesmas listas do filtro avançado)
async function carregarListas() {
    const [setores, celulas, grupos] = await Promise.all([
        api_get("/operacoes/buscas/setores", { limit: 100 }).catch(() => null),
        api_get("/operacoes/buscas/celulas", { limit: 100 }).catch(() => null),
        api_get("/operacoes/buscas/grupos", { limit: 100, todos: 1 }).catch(() => null),
    ]);
    ((grupos && grupos.data) || []).forEach((g) => $("#filtro_grupo").append(new Option(`${g.nome}${g.ativo === "N" ? " (inativo)" : ""}`, g.codigo)));
    ((setores && setores.data) || []).forEach((s) => $("#filtro_setor").append(new Option(s.nome, s.codigo)));
    ((celulas && celulas.data) || []).forEach((c) => $("#filtro_celula").append(new Option(c.nome, c.codigo)));
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo do roteiro (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/operacoes/filtros",
        nomeSingular: "roteiro",
        nomePlural: "roteiros",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/operacoes/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, , colunasGrid] = await Promise.all([carregarListas(), filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const atualizarBotaoRemover = () => {
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_tipo, #filtro_grupo, #filtro_setor, #filtro_celula, #filtro_uso").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        $("#filtro_tipo, #filtro_grupo, #filtro_setor, #filtro_celula, #filtro_uso").val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do roteiro: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    ligarAcoesRoteiro();
    const painel = criarPainelDetalhe({ chave: TELA, carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-routings", grid: "#datatable-roteiros-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/ppcp/routings/view/" + codigo; },
    });

    // "Marcar como padrão" (Mais ações): o selo muda na grid e na prévia aberta
    document.addEventListener("roteiro:alterado", () => {
        tabela.ajax.reload(null, false);
        if (painel.aberto() && painel.atual()) painel.abrir(painel.atual());
    });

    $("#datatable-list-routings").on("change", "#datatable-roteiros-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Roteiro de grupo: avisa antes o que acontece com os produtos do grupo sem roteiro próprio
        const previa = await api_requisicao("GET", `/operacoes/${ids}/exclusao`);
        if (previa.ok && previa.dados && (previa.dados.avisos || []).length && !(previa.dados.bloqueios || []).length) {
            const ok = await Swal.fire({
                icon: "warning", title: "Produtos do grupo serão afetados",
                html: `<ul class="text-left mb-2">${previa.dados.avisos.map((a) => `<li>${$("<div>").text(a).html()}</li>`).join("")}</ul><p class="mb-0">Deseja remover mesmo assim?</p>`,
                showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar",
            });
            if (!ok.isConfirmed) return;
        }

        // A API devolve o motivo (403 com o caminho da permissão, 409 com os roteiros usados em OPs)
        const resultado = await api_requisicao("DELETE", "/operacoes/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](resultado.dados && resultado.dados.message ? resultado.dados.message : "Roteiro(s) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os roteiros com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(","), setor: textoSelecionado("#filtro_setor"), celula: textoSelecionado("#filtro_celula"), grupo: textoSelecionado("#filtro_grupo") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "produto", direcao });
        const url = `${window.base_url || ""}/ppcp/routings/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
