import { criarListagem, urlFornecedor } from "./utils/listagem.js";
import { carregarResumo, desenharResumo, configurarPrevia, nomeMes } from "./utils/detalhe.js";
import { ligarAcoesAvaliacao } from "./utils/acoes.js";
import { ligarRecebimentos } from "./utils/recebimento.js";
import { abrirHomologacao } from "./utils/homologacao.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { dataBr } from "../../helpers/acoes_registro.js";

/*
 * Compras > Avaliação de fornecedores (IQF): painel com a nota e a classe de cada fornecedor no mês e na categoria
 * escolhidos (API /avaliacao_fornecedor, contrato em api/docs/avaliacao_fornecedores.md). Filtros na tela (busca,
 * mês, categoria e classe), filtro avançado, colunas escolhidas, prévia lateral com "como foi calculado", menu
 * "Mais ações", exportação e o recálculo em segundo plano. Com a avaliação desligada (parâmetro do sistema), mostra
 * no lugar da grid como ligá-la.
 */

const TELA = "avaliacao_fornecedor";
const CHAVE_FILTROS = "avaliacao_fornecedor_filtros";
const CHAVE_AVANCADO = "avaliacao_fornecedor_filtro_avancado";
const SELETORES = { periodo: "#filtro_periodo", categoria: "#filtro_categoria", classe: "#filtro_classe" };
let filtroAvancado = null;
let situacao = { periodo_atual: "", periodos: [], categorias: [] };

function lerFiltrosRapidos() {
    const filtros = { texto: $("#filtro_texto").val().trim(), periodo: $("#filtro_periodo").val() || situacao.periodo_atual, categoria: $("#filtro_categoria").val() || "0" };
    if ($("#filtro_classe").val()) filtros.classe = $("#filtro_classe").val();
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

function filtrosPadrao() {
    $("#filtro_texto").val("");
    $("#filtro_periodo").val(situacao.periodo_atual);
    $("#filtro_categoria").val("0");
    $("#filtro_classe").val("");
}

function restaurarFiltros() {
    filtrosPadrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        $("#filtro_texto").val(salvos.texto || "");
        Object.entries(SELETORES).forEach(([campo, seletor]) => {
            const valor = String(salvos[campo] ?? "");
            // Valor que deixou de existir (categoria inativada, mês sem cálculo) volta para o padrão
            if ($(seletor).find("option").filter((_, o) => o.value === valor).length) $(seletor).val(valor);
        });
    } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros({ total }) {
    const f = lerFiltros();
    const partes = [nomeMes(f.periodo), $("#filtro_categoria option:selected").text()];
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.classe) partes.push(f.classe === "O" ? "em observação" : `classe ${f.classe}`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "fornecedor" : "fornecedores"} · ${partes.join(" · ")}`);
    const p = (situacao.periodos || []).find((x) => x.periodo === f.periodo);
    // Ligada sem o "Início do cálculo": a rotina e o Recalcular não calculam nada (a lista fica vazia)
    const semInicio = situacao.ativa === true && !situacao.inicio;
    $("#info_calculo").toggleClass("text-danger font-weight-bold", semInicio);
    if (semInicio) {
        $("#info_calculo").text("Nada é calculado porque falta o Início do cálculo: informe a data em Parâmetros > Parâmetros do sistema > Compras: avaliação de fornecedores e depois use Recalcular.");
        return;
    }
    $("#info_calculo").text(p && p.calculado_em
        ? `Calculado em ${dataBr(p.calculado_em)} · janela de ${situacao.janela || 12} meses · mínimo de ${situacao.minimo || 5} recebimentos para ter classe`
        : "Este mês ainda não foi calculado. A rotina calcula o mês corrente a cada 10 minutos (para o que mudou) e todas as madrugadas; use Recalcular para calcular agora.");
}

/** Lista de meses: os já calculados e o corrente (o padrão). */
function preencherOpcoes() {
    const periodos = [...new Set([situacao.periodo_atual, ...(situacao.periodos || []).map((p) => p.periodo)])].filter(Boolean).sort().reverse();
    $("#filtro_periodo").html(periodos.map((p) => {
        const info = (situacao.periodos || []).find((x) => x.periodo === p);
        const sufixo = p === situacao.periodo_atual ? " (mês corrente)" : "";
        return `<option value="${p}">${nomeMes(p)}${sufixo}${info ? "" : " — sem cálculo"}</option>`;
    }).join(""));
    (situacao.categorias || []).forEach((c) => $("#filtro_categoria").append(new Option(c.nome, c.id)));
}

function mostrarDesligada(desligada) {
    $("#aviso_desligada").toggleClass("d-none", !desligada);
    $("#card_grid").toggleClass("d-none", desligada);
}

$(async function () {
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload();
    };

    const resposta = await api_requisicao("GET", "/avaliacao_fornecedor/situacao");
    if (resposta.ok && resposta.dados) situacao = resposta.dados;
    else if (resposta.status === 403) avisarErroApi(resposta, "Avaliação de fornecedores");
    if (!situacao.periodo_atual) {
        const hoje = new Date();
        situacao.periodo_atual = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
    }
    preencherOpcoes();
    mostrarDesligada(situacao.ativa === false);

    // Filtro avançado: condições com qualquer nota, indicador ou dado do fornecedor (inclusive fora da grid)
    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/avaliacao_fornecedor/filtros",
        nomeSingular: "fornecedor",
        nomePlural: "fornecedores",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/avaliacao_fornecedor", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);
    restaurarFiltros();
    configurarPrevia({ periodo: () => $("#filtro_periodo").val() || situacao.periodo_atual });
    ligarAcoesAvaliacao();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            colunas: colunasEscolhidas(colunasGrid),
            aoCarregar: (r) => {
                mostrarDesligada(!r.ativa);
                descreverFiltros(r);
            },
        }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(Object.values(SELETORES).join(", ")).on("change", () => {
        recarregar();
        // A prévia acompanha o mês escolhido
        if (painel.aberto()) painel.abrir(painel.atual());
    });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        filtrosPadrao();
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia do fornecedor: o clique na linha abre o painel lateral; duplo clique ou Enter abre o cadastro do fornecedor
    const painel = criarPainelDetalhe({ chave: "avaliacao_fornecedor", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel, container: "#datatable-list-avaliacao", grid: "#datatable-avaliacao-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = urlFornecedor(codigo); },
    });
    const salvo = painel.salvo();
    if (salvo && situacao.ativa !== false) painel.abrir(salvo);
    // Homologação e documentos (etapa 3): pela prévia ou pelo link do aviso de vencimento (?homologacao=<fornecedor>)
    const reabrirPrevia = () => { if (painel.aberto()) painel.abrir(painel.atual()); };
    $(document).on("click", "[data-af-homologacao]", function (e) {
        e.preventDefault();
        abrirHomologacao($(this).data("af-homologacao"), { nome: $(this).data("nome") || "", alterou: reabrirPrevia });
    });
    const pedidoHomologacao = new URLSearchParams(location.search).get("homologacao");
    if (pedidoHomologacao && /^\d+$/.test(pedidoHomologacao)) abrirHomologacao(pedidoHomologacao, { alterou: reabrirPrevia });
    // Justificar atraso e notas do pedido (prévia e janela de recebimentos): o recálculo do fornecedor leva alguns segundos
    ligarRecebimentos({
        aoAtualizar: () => setTimeout(() => {
            recarregar();
            if (painel.aberto()) painel.abrir(painel.atual());
        }, 2500),
    });

    // Exporta todos os fornecedores com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = (tabela.order()[0] || []);
        const filtros = lerFiltros();
        const complemento = { colunas: colunasGrid.atuais.join(","), categoria_nome: $("#filtro_categoria option:selected").text() };
        if (filtros.avancado) complemento.avancado_texto = filtroAvancado.descricao();
        if (coluna !== undefined && ordenacao[coluna]) Object.assign(complemento, { ordem: ordenacao[coluna], direcao });
        const url = `${window.base_url || ""}/purchase/supplier_rating/exportar/${formato}?${new URLSearchParams({ ...filtros, ...complemento })}`;
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        abrirExportacao({ url, formato, tabela, titulo: "Avaliação de fornecedores" });
    });

    // Recalcular (1029.03): refaz tudo desde o início em segundo plano; o sino avisa quando terminar
    $("#btnRecalcular").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const confirmacao = await Swal.fire({
            icon: "question",
            title: "Recalcular a avaliação?",
            html: `<p class="text-left mb-2">Os recebimentos dos pedidos de compra são coletados de novo desde o início do cálculo e a nota de todos os meses é refeita.</p>
                <p class="text-left small text-muted mb-0">Roda em segundo plano: você pode continuar usando o sistema e o sino <i class="fas fa-bell"></i> avisa quando terminar.
                Normalmente não é preciso: a rotina já recalcula o mês corrente a cada 10 minutos e todas as madrugadas.</p>`,
            showCancelButton: true, confirmButtonText: "Recalcular", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        });
        if (!confirmacao.isConfirmed) return;
        const r = await api_requisicao("POST", "/avaliacao_fornecedor/recalcular", {});
        if (!r.ok) return avisarErroApi(r, "Não foi possível recalcular");
        Swal.fire({ icon: "success", title: "Recálculo iniciado", text: r.mensagem || "Você será avisado no sino quando terminar.", confirmButtonColor: "#1e1d3f" });
    });

    $("#filtro_texto").trigger("focus");
});
