import { criarListagem } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "./utils/detalhe.js";
import { ligarAcoesColaborador, lembrar } from "./utils/acoes.js";

/* Parâmetros > Colaboradores: listagem com filtros, colunas, filtro avançado, exportação, prévia e Mais ações. */

const CHAVE_FILTROS = "colaboradores_filtros";
const CHAVE_AVANCADO = "colaboradores_filtro_avancado";
const SELECTS = ["tipo", "ativo", "acesso", "bloqueado", "supervisor", "grupo", "departamento"];
const PADRAO = { texto: "", tipo: "", ativo: "S", acesso: "", bloqueado: "", supervisor: "", grupo: "", departamento: "" };
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    SELECTS.forEach((s) => (f[s] = $(`#filtro_${s}`).val() || ""));
    return f;
}

// Nomes da API para os filtros da barra
function paraApi(f) {
    const p = { texto: f.texto, tipo: f.tipo, ativo: f.ativo, acesso: f.acesso, bloqueado: f.bloqueado, supervisor: f.supervisor };
    if (f.grupo) p.grupo_usuario_id = f.grupo;
    if (f.departamento) p.departamento_id = f.departamento;
    Object.keys(p).forEach((k) => p[k] === "" && delete p[k]);
    return p;
}

function lerFiltros() {
    const p = paraApi(lerFiltrosRapidos());
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) p.avancado = JSON.stringify(avancado);
    return p;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerSessao(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

function aplicarFiltros(f) {
    const v = { ...PADRAO, ...(f || {}) };
    $("#filtro_texto").val(v.texto || "");
    SELECTS.forEach((s) => $(`#filtro_${s}`).val(v[s] ?? ""));
}

function descreverFiltros(total) {
    const f = lerFiltrosRapidos();
    const partes = [];
    SELECTS.forEach((s) => { if (f[s] !== "" && !(s === "ativo" && f[s] === "S")) partes.push($(`#filtro_${s} option:selected`).text().toLowerCase()); });
    if (f.ativo === "S") partes.unshift("ativos");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    const nome = total === 1 ? "colaborador" : "colaboradores";
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${nome}${partes.length ? ` · ${partes.join(" · ")}` : ""}`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "colaboradores",
        catalogo: "/colaborador/filtros",
        nomeSingular: "colaborador",
        nomePlural: "colaboradores",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/colaborador/", { ...paraApi(lerFiltrosRapidos()), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });

    // Grupos e departamentos das listas da barra vêm do catálogo do filtro avançado
    const [catalogo, , colunasGrid] = await Promise.all([
        api_get("/colaborador/filtros", {}).catch(() => null),
        filtroAvancado.restaurar(lerSessao(CHAVE_AVANCADO)),
        carregarColunasGrid("colaboradores"),
    ]);
    const opcoes = (campo) => ((catalogo && catalogo.campos) || []).find((c) => c.campo === campo)?.opcoes || [];
    opcoes("grupo_usuario").forEach((o) => $("#filtro_grupo").append(new Option(o.texto, o.valor)));
    opcoes("departamento").forEach((o) => $("#filtro_departamento").append(new Option(o.texto, o.valor)));
    aplicarFiltros(lerSessao(CHAVE_FILTROS));

    const atualizarBotaoRemover = () => {
        if (!tabela) return;
        const qtd = tabela.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionados"}`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid),
            aoReceber: (lista) => lista.forEach(lembrar),
        }));
        tabela.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "colaboradores", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(SELECTS.map((s) => `#filtro_${s}`).join(", ")).on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha abre o painel; duplo clique ou Enter abre o cadastro
    const painel = criarPainelDetalhe({ chave: "colaboradores", carregar: carregarResumo, desenhar: desenharResumo });
    ligarAcoesColaborador({
        aoAlterar: (codigo) => {
            if (tabela) tabela.ajax.reload(null, false);
            if (painel.aberto() && String(painel.atual()) === String(codigo)) painel.abrir(codigo);
        },
    });
    ligarPreviaGrid({
        painel, container: "#datatable-list-collaborators", grid: "#datatable-colaboradores-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = (window.base_url || "") + "/general/collaborators/view/" + codigo; },
    });
    $("#datatable-list-collaborators").on("change", "#datatable-colaboradores-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;
        const resultado = await api_requisicao("DELETE", "/colaborador/" + ids);
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"]("Colaborador(es) removido(s).", "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    // Exporta todos os colaboradores com os filtros e a ordem atuais (sem senhas nem dados de RH)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.grupo_usuario_id) extras.grupo_texto = $("#filtro_grupo option:selected").text();
        if (filtros.departamento_id) extras.departamento_texto = $("#filtro_departamento option:selected").text();
        if (!filtros.ativo) filtros.ativo = "";
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        const url = `${window.base_url || ""}/general/collaborators/exportar/${formato}?${params}`;
        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
