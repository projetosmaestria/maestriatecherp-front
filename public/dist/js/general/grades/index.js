import { criarListagem, escapar } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesGrade } from "./utils/acoes.js";

const CHAVE_FILTROS = "grades_filtros";
const CHAVE_AVANCADO = "grades_filtro_avancado";
// Filtros de lista: id do campo -> valor padrão
const FILTROS = { grupo: "", marca: "", ativo: "S" };
let filtroAvancado = null;

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim() };
    Object.keys(FILTROS).forEach((campo) => (filtros[campo] = $("#filtro_" + campo).val() ?? ""));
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

function lerSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function aplicar(campo, valor, padrao) {
    $("#filtro_" + campo).val(valor ?? padrao);
    // Opção que não existe mais na lista volta ao padrão
    if ($("#filtro_" + campo).val() === null) $("#filtro_" + campo).val(padrao);
}

const opcoes = (lista, rotulo) => lista.map((r) => `<option value="${r.codigo}">${escapar(rotulo(r))}</option>`).join("");

async function carregarListas(salvos) {
    const [grupos, marcas] = await Promise.all([
        api_get("/grupo/", { limit: -1, ordem: JSON.stringify([{ campo: "nome", ordem: "asc" }]) }).catch(() => null),
        api_get("/marca/", { limit: -1, ordem: JSON.stringify([{ campo: "descricao", ordem: "asc" }]) }).catch(() => null),
    ]);
    $("#filtro_grupo").append(opcoes(grupos && Array.isArray(grupos.data) ? grupos.data : [], (g) => g.nome));
    $("#filtro_marca").append(opcoes(marcas && Array.isArray(marcas.data) ? marcas.data : [], (m) => m.descricao));
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.keys(FILTROS).forEach((campo) => aplicar(campo, salvos[campo], FILTROS[campo]));
}

const textoOpcao = (campo) => $(`#filtro_${campo} option:selected`).text();

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativo === "S") partes.push("ativas");
    if (f.ativo === "N") partes.push("inativas");
    ["grupo", "marca"].forEach((campo) => { if (f[campo] !== "") partes.push(textoOpcao(campo).toLowerCase()); });
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "grade" : "grades";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/** Lista as grades em uso que impediram a exclusão (nenhuma das selecionadas é excluída). */
function avisarBloqueadas(bloqueados, mensagem, selecionadas) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(typeof i === "string" ? i : (i.descricao || i.nome || JSON.stringify(i)))}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionadas > 1 ? "Nenhuma das selecionadas foi excluída. Estão em uso:" : "Está em uso:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">Grade com variação movimentada não pode ser excluída: desmarque-a e exclua as demais, ou abra o cadastro e marque a situação como inativa.</p>`;
    return Swal.fire({ icon: "warning", title: "Grade em uso", html, confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi" });
}

$(async function () {
    await carregarListas(lerSalvos());
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da grade (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "grades",
        catalogo: "/grade/filtros",
        nomeSingular: "grade",
        nomePlural: "grades",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/grade/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("grades")]);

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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "grades", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    Object.keys(FILTROS).forEach((campo) => $("#filtro_" + campo).on("change", recarregar));

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $("#filtro_texto").val("");
        Object.entries(FILTROS).forEach(([campo, padrao]) => $("#filtro_" + campo).val(padrao));
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia da grade: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro
    ligarAcoesGrade();
    const painel = criarPainelDetalhe({ chave: "grades", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#grid-lista", grid: "#datatable-grades-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/general/grades/view/" + codigo; },
    });

    $("#grid-lista").on("change", "#datatable-grades-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        if (!ids.length) return;

        // Se alguma selecionada estiver em uso, a API não exclui nenhuma e responde 409 com as que impedem
        const resultado = await api_requisicao("DELETE", "/grade/" + ids.join(","));
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueadas((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }
        toastr["success"](resultado.mensagem || "Grade(s) removida(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todas as grades com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        ["grupo", "marca"].forEach((campo) => { if (filtros[campo] !== "") extras[campo + "_nome"] = textoOpcao(campo); });
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if ($(this).data("composicao")) extras.composicao = "1";
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "descricao", direcao });
        const url = `${window.base_url || ""}/general/grades/exportar/${formato}?${params}`;
        const titulo = $(".tela-cabecalho h1").first().text().trim() + (extras.composicao ? " com composição e serviços" : "");

        abrirExportacao({ url, formato, tabela, titulo });
    });

    $("#filtro_texto").trigger("focus");
});
