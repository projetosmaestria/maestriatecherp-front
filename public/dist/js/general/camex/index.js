import { criarListagem } from "./utils/listagem.js";
import { ligarAcoes } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

const CHAVE_FILTROS = "camex_filtros";
const CHAVE_AVANCADO = "camex_filtro_avancado";
const PADRAO = { texto: "", tipo: "", uso: "" };
let filtroAvancado = null;

const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return { texto: $("#filtro_texto").val().trim(), tipo: $("#filtro_tipo").val() || "", uso: $("#filtro_uso").val() || "" };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_tipo").val(f.tipo || "");
    $("#filtro_uso").val(f.uso || "");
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
        if (salvos) aplicarFiltros({ ...PADRAO, ...salvos });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.tipo) partes.push(f.tipo === "M" ? "manuais" : "do script do Maestria ERP");
    if (f.uso) partes.push({ S: "com produtos", I: "com produtos importados", N: "sem produtos" }[f.uso]);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "item" : "itens";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Versão da tabela no banco da empresa (scripts da MaestriaTech executados pelo SAX desktop)
async function mostrarVersao() {
    const v = await api_get("/camex/versao", {}).catch(() => null);
    if (!v || v.itens === undefined) {
        $("#versao_camex_texto").text("Não foi possível consultar a versão da tabela.");
        return;
    }
    const itens = `${Number(v.itens).toLocaleString("pt-BR")} ${v.itens === 1 ? "item" : "itens"}`;
    const manuais = v.manuais ? `, ${Number(v.manuais).toLocaleString("pt-BR")} incluído${v.manuais === 1 ? "" : "s"} manualmente` : "";
    const data = v.atualizada_em ? ` em ${v.atualizada_em.slice(0, 10).split("-").reverse().join("/")} às ${v.atualizada_em.slice(11, 16)}` : "";
    $("#versao_camex_texto").html(v.versao
        ? `Versão da tabela: <strong>${escapar(v.versao)}</strong>, atualizada${data} · ${itens}${manuais}.`
        : `A tabela ainda não foi atualizada pelos scripts do Maestria ERP (sem versão registrada) · ${itens}${manuais}.`);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };
    mostrarVersao();
    ligarAcoes("#datatable-list-camex");

    // Filtro avançado: condições com qualquer campo do item (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "camex",
        catalogo: "/camex/filtros",
        nomeSingular: "item",
        nomePlural: "itens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/camex/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("camex")]);
    restaurarFiltros();

    const selecionados = () => tabela.column(0).checkboxes.selected().toArray();
    const atualizarBotaoRemover = () => {
        const qtd = selecionados().length;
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
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "camex", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_tipo, #filtro_uso").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre o item; caixa de seleção, botões e menus mantêm o próprio comportamento
    $("#datatable-list-camex").on("click", "#datatable-camex-lista tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, td:first-child, a, button, input, .dropdown-menu, .dtr-control").length) return;
        const dados = tabela.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/general/camex/view/" + dados[0];
    });

    $("#datatable-list-camex").on("change", "#datatable-camex-lista input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    // Remoção dos selecionados: a confirmação informa os produtos importados que deixam de ter a regra dos 4%
    $("#btnAbrirRemover").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const efeito = await api_get(`/camex/exclusao/${ids.join(",")}`, {}).catch(() => null);
        const qtd = ids.length;
        let aviso = "";
        if (efeito && efeito.produtos_importados) {
            aviso = `<p class="mb-0"><strong>${efeito.produtos_importados.toLocaleString("pt-BR")} produto${efeito.produtos_importados === 1 ? "" : "s"} importado${efeito.produtos_importados === 1 ? "" : "s"}</strong>
                com ${efeito.ncms.length === 1 ? `o NCM ${escapar(efeito.ncms[0])}` : `estes NCMs (${efeito.ncms.map(escapar).join(", ")})`}
                deixa${efeito.produtos_importados === 1 ? "" : "m"} de usar a alíquota interestadual de 4% na emissão de notas do SAX desktop.</p>`;
        } else if (efeito) {
            aviso = '<p class="mb-0 text-muted small">Nenhum produto importado deixa de usar a alíquota interestadual de 4%.</p>';
        }
        const r = await Swal.fire({
            icon: "warning",
            title: qtd === 1 ? "Remover o item selecionado?" : `Remover os ${qtd} itens selecionados?`,
            html: `<p>A remoção não pode ser desfeita.</p>${aviso}`,
            showCancelButton: true,
            confirmButtonText: "Remover",
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#c0392b",
            focusCancel: true,
        });
        if (!r.isConfirmed) return;

        // A API devolve o motivo (403 com o caminho da permissão)
        const resultado = await api_requisicao("DELETE", "/camex/" + ids.join(","));
        if (!resultado.ok) {
            avisarErroApi(resultado, "Não foi possível remover");
            return;
        }
        toastr["success"](qtd === 1 ? "Item removido." : `${qtd} itens removidos.`, "Sucesso");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        mostrarVersao();
    });

    // Exporta todos os itens com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "ncm", direcao });
        const url = `${window.base_url || ""}/general/camex/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela, titulo: $(".tela-cabecalho h1").first().text().trim() });
    });

    $("#filtro_texto").trigger("focus");
});
