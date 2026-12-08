import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, excluir } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Financeiro > Pagamentos > Férias > Controle de férias (TFRM_ConsultaFerias do desktop): busca, situação, vencimento
 * (vencidos ou a vencer no prazo do parâmetro), fim do período aquisitivo, departamento e colaboradores ativos, mais o
 * filtro avançado, as colunas, a prévia, o menu Mais ações (alterar, aviso de férias, lançar para o colaborador,
 * excluir), a exclusão em lote e a exportação (o relatório do desktop).
 */

const CHAVE_FILTROS = "ferias_filtros";
const CHAVE_AVANCADO = "ferias_filtro_avancado";
const CAMPOS = ["situacao", "vencimento", "aquisicao_de", "aquisicao_ate", "departamento", "colaboradores"];
const PADRAO = () => ({ texto: "", situacao: "", vencimento: "", aquisicao_de: "", aquisicao_ate: "", departamento: "", colaboradores: "", colaborador: "" });
let filtroAvancado = null;
let colaboradorFiltrado = null; // { codigo, nome } do "Ver só os períodos do colaborador"

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    f.colaborador = colaboradorFiltrado ? String(colaboradorFiltrado.codigo) : "";
    return f;
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    CAMPOS.forEach((c) => {
        $(`#filtro_${c}`).val(f[c] || "");
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
    colaboradorFiltrado = f.colaborador ? { codigo: f.colaborador, nome: f.colaborador_nome || "" } : null;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), colaborador_nome: colaboradorFiltrado ? colaboradorFiltrado.nome : "" }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function lerSalvo(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; }
}

const plural = (n, um, varios) => `${Number(n).toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

function mostrarResumo(total, resumo) {
    const partes = [plural(total, "lançamento", "lançamentos")];
    if (resumo) {
        if (resumo.vencidos) partes.push(`<a href="#" class="text-danger font-weight-bold" data-atalho-vencimento="vencidos">${plural(resumo.vencidos, "vencido", "vencidos")}</a>`);
        if (resumo.a_vencer) partes.push(`<a href="#" class="text-warning font-weight-bold" data-atalho-vencimento="a_vencer" title="Data limite nos próximos ${resumo.prazo} dias">${plural(resumo.a_vencer, "a vencer", "a vencer")} em ${resumo.prazo} dias</a>`);
        partes.push(`${resumo.aberto} aberto${resumo.aberto === 1 ? "" : "s"} · ${resumo.parcial} parcia${resumo.parcial === 1 ? "l" : "is"} · ${resumo.total} tota${resumo.total === 1 ? "l" : "is"}`);
    }
    if (colaboradorFiltrado) {
        partes.push(`<span class="badge badge-info">Colaborador ${escapar(colaboradorFiltrado.codigo)}${colaboradorFiltrado.nome ? ` - ${escapar(colaboradorFiltrado.nome)}` : ""}
            <a href="#" class="text-white ml-1" id="limpar_colaborador" aria-label="Tirar o filtro do colaborador">&times;</a></span>`);
    }
    $("#resumo_filtros").html(partes.join(" · "));
}

$(async function () {
    // Mensagem da gravação feita no cadastro
    try {
        const aviso = sessionStorage.getItem("ferias_aviso");
        if (aviso) { sessionStorage.removeItem("ferias_aviso"); toastr["success"](aviso, "Sucesso"); }
    } catch (e) { /* sem armazenamento */ }

    // Departamentos para o filtro
    await api_get("/ferias/opcoes").then((r) => {
        ((r && r.departamentos) || []).forEach((d) => $("#filtro_departamento").append(`<option value="${d.codigo}">${escapar(d.nome)}</option>`));
    }).catch(() => {});
    aplicarFiltros(lerSalvo(CHAVE_FILTROS) || PADRAO());

    let tabela = null;
    let campoOrdem = () => "limite";
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: "ferias",
        catalogo: "/ferias/filtros",
        nomeSingular: "lançamento de férias",
        nomePlural: "lançamentos de férias",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/ferias/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("ferias")]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnExcluirSelecionados").toggleClass("d-none", qtd === 0).find("span").text(`Excluir (${qtd})`);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, campoOrdem } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "ferias", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-ferias-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    const abrir = (codigo) => { location.href = `${window.base_url || ""}/financial/vacations/edit/${codigo}`; };
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-ferias-lista", tabela: () => tabela, abrir });
    const aposAcao = () => { previa.fechar(); tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); };
    ligarAcoes({
        registro: (codigo) => registros.get(String(codigo)),
        filtrarColaborador: (r) => {
            if (!r.colaborador) return;
            previa.fechar();
            colaboradorFiltrado = { codigo: r.colaborador, nome: r.colaborador_nome };
            $("#filtro_colaboradores").val("todos");
            recarregar();
        },
        aoConcluir: aposAcao,
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    CAMPOS.forEach((c) => $(`#filtro_${c}`).on("change", recarregar));
    $("#resumo_filtros").on("click", "[data-atalho-vencimento]", function (e) {
        e.preventDefault();
        $("#filtro_vencimento").val($(this).data("atalho-vencimento"));
        recarregar();
    }).on("click", "#limpar_colaborador", (e) => {
        e.preventDefault();
        colaboradorFiltrado = null;
        recarregar();
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exclusão dos selecionados (tudo ou nada)
    $("#btnExcluirSelecionados").on("click", async (e) => {
        e.preventDefault();
        if ($(e.currentTarget).is("[data-sem-permissao]")) return;
        const ids = selecionados();
        const descricao = ids.length === 1 ? `o lançamento ${ids[0]}` : `os ${ids.length} lançamentos selecionados`;
        if (ids.length && (await excluir(ids, descricao))) aposAcao();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const filtros = lerFiltros();
        const extras = { departamento_texto: filtros.departamento ? $("#filtro_departamento option:selected").text() : "" };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const params = new URLSearchParams({ ...filtros, ...extras, colunas: colunasGrid.atuais.join(","), ordem: campoOrdem(coluna), direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/vacations/exportar/${formato}?${params}`, formato, tabela, titulo: "Controle de férias" });
    });

    $("#filtro_texto").trigger("focus");
});
