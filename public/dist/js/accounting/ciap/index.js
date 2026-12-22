import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, creditar, gerarParcelas, abrirSincronizacao, enviar } from "./utils/acoes.js";
import { abrirPeriodo } from "./utils/periodo.js";
import { api_get } from "../../helpers/api/get.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { moeda } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > SPED > CIAP (u_consultaCiap.pas do desktop): bens do ativo imobilizado com crédito do ICMS.
 * Filtros, filtro avançado, colunas, exportação, prévia lateral e Mais ações; em lote, crédito, parcelas e remoção
 * (tudo ou nada); "Buscar no espelho" inclui os bens das notas de compra e "CIAP do mês" mostra o índice e o crédito.
 */

const TELA = "contabil_ciap";
const CHAVE_FILTROS = "contabil_ciap_filtros";
const CHAVE_AVANCADO = "contabil_ciap_filtro_avancado";
const CAMPOS = { filial: "#filtro_filial", situacao: "#filtro_situacao", data_inicial: "#filtro_data_inicial", data_final: "#filtro_data_final" };
const dataBr = (d) => d.split("-").reverse().join("/");
let filtroAvancado = null;

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    Object.entries(CAMPOS).forEach(([campo, sel]) => { if ($(sel).val()) f[campo] = $(sel).val(); });
    return f;
}

function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function restaurarFiltros() {
    let salvos = null;
    try { salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { /* armazenamento indisponível */ }
    if (!salvos) return;
    $("#filtro_texto").val(salvos.texto || "");
    Object.entries(CAMPOS).forEach(([campo, sel]) => {
        const valor = salvos[campo] || "";
        if (!$(sel).is("select") || $(sel).find("option").toArray().some((o) => o.value === String(valor))) $(sel).val(valor);
    });
}

function descreverFiltros(total, totais) {
    const f = lerFiltros();
    const partes = [];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.data_inicial) partes.push(`entrada a partir de ${dataBr(f.data_inicial)}`);
    if (f.data_final) partes.push(`entrada até ${dataBr(f.data_final)}`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "bem" : "bens"}${total ? `, ${moeda(totais.valor)} a creditar, saldo de ${moeda(totais.saldo)}` : ""}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};

    const opcoes = await api_get("/contabil_ciap/opcoes").catch(() => null);
    const empresas = opcoes && Array.isArray(opcoes.empresas) ? opcoes.empresas : [];
    $("#filtro_filial").append(empresas.map((e) => $("<option>").val(e.valor).text(e.texto)));

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/contabil_ciap/filtros",
        nomeSingular: "bem",
        nomePlural: "bens",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contabil_ciap/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { /* armazenamento indisponível */ }
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid(TELA)]);
    restaurarFiltros();

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarSelecionados = () => {
        const qtd = selecionados().length;
        $("#btnRemover").prop("disabled", !qtd).html(`<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : ""}`);
        $("#qtd_selecionados").text(qtd ? `(${qtd})` : "");
        $(".acao-lote").toggleClass("text-muted", !qtd);
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#datatable-list-ciap").on("change", "#datatable-ciap-lista input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    // Prévia: clique na linha abre ao lado; duplo clique, Enter ou "Abrir cadastro" abre o bem
    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#datatable-list-ciap", grid: "#datatable-ciap-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/accounting/ciap/view/${encodeURIComponent(codigo)}`; },
    });
    const aposAcao = () => {
        const aberto = previa.aberto() ? previa.atual() : null;
        tabela.ajax.reload(null, false);
        if (aberto !== null) previa.abrir(aberto);
    };
    // Mais ações da grid e da prévia (o painel fica fora do container da grid)
    ligarAcoes("body", { registro: (codigo) => registros.get(codigo), aoConcluir: aposAcao });

    const recarregar = () => {
        guardarFiltros();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(Object.values(CAMPOS).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        $(["#filtro_texto", ...Object.values(CAMPOS)].join(", ")).val("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    /* ---------------- ações em lote (tudo ou nada: a API lista o que impede) */
    const limparSelecao = () => { tabela.column(0).checkboxes.deselectAll(); atualizarSelecionados(); };
    const semPermissao = (el) => el.hasAttribute("data-sem-permissao");
    const negado = (acao) => {
        const aviso = avisoPermissao(acao);
        if (aviso) Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonText: "Entendi" });
        return !!aviso;
    };

    $(".acao-lote").on("click", async function (e) {
        e.preventDefault();
        if (semPermissao(this)) return;
        const codigos = selecionados();
        if (!codigos.length) {
            Swal.fire({ icon: "info", title: "Selecione os bens", text: "Marque a caixa de seleção dos bens na lista.", confirmButtonText: "Entendi" });
            return;
        }
        const lote = $(this).data("lote");
        if (lote === "gerar" && negado(codigos.length > 1 ? "gerar-todos" : "gerar")) return;
        const feito = lote === "gerar" ? await gerarParcelas(codigos, codigos.some((c) => (registros.get(String(c)) || { geradas: 1 }).geradas)) : await creditar(codigos, lote === "ativar" ? "S" : "N");
        if (feito) { limparSelecao(); aposAcao(); }
    });

    $("#btnRemover").on("click", async function () {
        if (semPermissao(this)) return;
        const codigos = selecionados();
        if (!codigos.length) return;
        const confirmar = await Swal.fire({
            icon: "warning",
            title: codigos.length === 1 ? "Remover o bem selecionado?" : `Remover os ${codigos.length} bens selecionados?`,
            text: "As parcelas também são removidas. Bem com parcela em SPED entregue não pode ser removido.",
            showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Cancelar", confirmButtonColor: "#c0392b",
        });
        if (!confirmar.isConfirmed) return;
        if (!await enviar("DELETE", "/contabil_ciap/" + codigos.map(encodeURIComponent).join(","), undefined, "Não foi possível remover")) return;
        previa.fechar();
        limparSelecao();
        tabela.ajax.reload(null, false);
    });

    /* ---------------- empresa */
    const filialAtual = () => $("#filtro_filial").val() || (empresas.length === 1 ? empresas[0].valor : "");
    $("#btnSincronizar").on("click", function () {
        if (!semPermissao(this)) abrirSincronizacao({ empresas, filial: filialAtual(), aoConcluir: aposAcao });
    });
    $("#btnPeriodo").on("click", function (e) {
        e.preventDefault();
        if (!semPermissao(this)) abrirPeriodo({ empresas, filial: filialAtual(), gravarIndice: true, aoGravar: aposAcao });
    });
    $("#btnGerarTodos").on("click", async function (e) {
        e.preventDefault();
        if (semPermissao(this)) return;
        const r = await Swal.fire({
            title: "Gerar as parcelas", text: "Gera as parcelas dos bens com crédito ativado que ainda não têm nenhuma. Empresa:",
            input: "select", inputOptions: Object.fromEntries(empresas.map((x) => [x.valor, x.texto])), inputValue: String(filialAtual() || (empresas[0] || {}).valor || ""),
            showCancelButton: true, confirmButtonText: "Gerar as parcelas", cancelButtonText: "Cancelar", confirmButtonColor: "#375265",
        });
        if (r.isConfirmed && await enviar("POST", "/contabil_ciap/parcelas/gerar", { todos: true, filial: Number(r.value) }, "Não foi possível gerar as parcelas")) aposAcao();
    });

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        if (semPermissao(this)) return;
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.filial) extras.filial_texto = $("#filtro_filial option:selected").text();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data_entrada", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/accounting/ciap/exportar/${formato}?${params}`, formato, tabela, titulo: "CIAP" });
    });

    $("#filtro_texto").trigger("focus");
});
