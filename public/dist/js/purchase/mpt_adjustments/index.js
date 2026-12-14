import { criarListagem, criarResumo, criarExtrato, registros } from "./utils/listagem.js";
import { ligarAcoes, mostrarMovimentos } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { base } from "../../helpers/acoes_registro.js";

/*
 * Compras > Estoque > Acertos MPT (mercadoria em poder de terceiros) e o relatório 325 do desktop (Movimentação de
 * saldo/R.M.A.): clientes, fornecedores ou os dois (os itens do menu abrem a tela já no lado certo, ?tipo=C|F, e o do
 * relatório, ?relatorio=1, no extrato de todos). Visões:
 *   - Movimentos: notas e acertos manuais, com colunas escolhidas, seleção e "Mais ações";
 *   - Extrato: por cliente/fornecedor + produto, saldo anterior (antes de "De"), movimentos com o saldo corrido e final;
 *   - Saldos e Resumos por cliente/fornecedor e por produto: saldo anterior, entradas, saídas, saldo final e valor.
 * O filtro avançado vale em todas as visões (também para o saldo anterior). Valores: custo médio com 009.11 ou 325.02,
 * valor unitário com 325.03 (sem a permissão a opção continua visível e mostra o aviso). Exportação da visão atual.
 */

const CHAVE_FILTROS = "acertos_mpt_filtros";
const CHAVE_AVANCADO = "acertos_mpt_filtro_avancado";
const PADRAO = () => ({ cli_for: "C", visao: "movimentos", texto: "", origem: "", ent_sai: "", situacao: "", data_inicial: "", data_final: "", saldo: "com", valor: "" });
const CAMPOS = ["cli_for", "visao", "origem", "ent_sai", "situacao", "data_inicial", "data_final", "saldo", "valor"];
const AGRUPAR = { saldos: "par", sintetico_terceiro: "terceiro", sintetico_produto: "produto" };
const NOMES = { movimentos: ["movimento", "movimentos"], extrato: ["cliente/fornecedor e produto", "clientes/fornecedores e produtos"], saldos: ["saldo", "saldos"],
    sintetico_terceiro: ["cliente/fornecedor", "clientes/fornecedores"], sintetico_produto: ["produto", "produtos"] };
let filtroAvancado = null;

const visaoAtual = () => $("#filtro_visao").val() || "movimentos";
const ehSaldo = (visao) => visao !== "movimentos";

function lerFiltrosRapidos() {
    const f = { texto: $("#filtro_texto").val().trim() };
    CAMPOS.forEach((c) => { f[c] = $(`#filtro_${c}`).val() || ""; });
    return f;
}

/** Parâmetros da API para a visão atual ("T" = clientes e fornecedores: sem cli_for). */
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const visao = f.visao;
    delete f.visao;
    delete f.valor;
    if (f.cli_for === "T") delete f.cli_for;
    if (!ehSaldo(visao)) delete f.saldo;
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    CAMPOS.forEach((c) => {
        const $c = $(`#filtro_${c}`);
        $c.val(f[c] || PADRAO()[c]);
        if ($c.val() === null) $c.val(PADRAO()[c]);
        $c.trigger("change.segmentos");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
const dataBr = (d) => d.split("-").reverse().join("/");

function descreverFiltros(total) {
    const f = lerFiltrosRapidos();
    const saldo = ehSaldo(f.visao);
    const partes = [$("#filtro_cli_for option:selected").text().toLowerCase()];
    if (f.origem) partes.push($("#filtro_origem option:selected").text().toLowerCase());
    if (f.ent_sai) partes.push($("#filtro_ent_sai option:selected").text().toLowerCase());
    if (f.situacao) partes.push($("#filtro_situacao option:selected").text().toLowerCase());
    if (f.data_inicial || f.data_final) partes.push(`${f.data_inicial ? dataBr(f.data_inicial) : "início"} a ${f.data_final ? dataBr(f.data_final) : "hoje"}`);
    if (saldo && f.saldo !== "todos") partes.push(`saldo ${$("#filtro_saldo option:selected").text().toLowerCase()}`);
    if (filtroAvancado && filtroAvancado.definicao()) partes.push("filtro avançado");
    if (f.texto) partes.push(`"${f.texto}"`);
    const [um, varios] = NOMES[f.visao] || NOMES.movimentos;
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? um : varios} · ${partes.join(" · ")}${saldo ? " · quantidades na unidade base" : ""}`);
}

/** Mostra os filtros da visão atual e aponta o "Novo acerto" para clientes ou fornecedores. */
function ajustarTela() {
    const saldo = ehSaldo(visaoAtual());
    $(".so-movimentos").toggleClass("d-none", saldo);
    $(".so-saldos").toggleClass("d-none", !saldo);
    const $novo = $("#btn_novo_acerto");
    const tipo = $("#filtro_cli_for").val() === "F" ? "F" : "C";
    if ($novo.attr("href")) $novo.attr("href", `${base()}/purchase/mpt_adjustments/create?tipo=${tipo}`);
}

/** Opção de valor sem a permissão (data-aviso-custo / data-aviso-unitario na .tela): o clique mostra o aviso. */
function marcarValoresBloqueados() {
    ["custo", "unitario"].forEach((v) => {
        const aviso = $(".tela").attr(`data-aviso-${v}`);
        if (aviso) $(`#filtro_valor`).closest(".form-group").find(`.tn-segmento[data-valor="${v}"]`).attr("data-sem-permissao", aviso);
    });
}

$(async function () {
    let grade = null;           // { tabela, ordenacao, recarregar?, total?, ordem? }
    let assinatura = null;      // visão + o que muda as colunas (valor, saldo anterior)

    // O item do menu (?tipo=C|F|T, ?visao=) vale sobre o último filtro guardado
    const salvo = lerSalvo(CHAVE_FILTROS) || {};
    const doMenu = $(".tela").data("tipo-inicial");
    const visaoDoMenu = $(".tela").data("visao-inicial");
    if (doMenu && doMenu !== salvo.cli_for) Object.assign(salvo, { cli_for: doMenu, texto: "" });
    if (visaoDoMenu) salvo.visao = visaoDoMenu;
    if (salvo.saldo === "") salvo.saldo = "com";   // filtro guardado antes das opções positivo/negativo/zerado
    aplicarFiltros({ ...PADRAO(), ...salvo });

    filtroAvancado = criarFiltroAvancado({
        tela: "acertos_mpt",
        catalogo: "/acerto_mpt/filtros",
        nomeSingular: "movimento",
        nomePlural: "movimentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/acerto_mpt/", { ...lerFiltros(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: () => recarregar(),
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("acertos_mpt")]);

    const assinaturaAtual = () => {
        const f = lerFiltrosRapidos();
        return ehSaldo(f.visao) ? `${f.visao}|${f.valor}|${f.data_inicial ? 1 : 0}` : "movimentos";
    };

    function montarGrid() {
        if (grade && grade.tabela) grade.tabela.destroy();
        grade = null;
        assinatura = assinaturaAtual();
        const visao = visaoAtual();
        const valor = $("#filtro_valor").val() || "";
        if (visao === "movimentos") grade = criarListagem({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, colunas: colunasEscolhidas(colunasGrid) });
        else if (visao === "extrato") grade = criarExtrato({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, valor });
        else grade = criarResumo({ getFiltros: lerFiltros, aoCarregar: descreverFiltros, agrupar: AGRUPAR[visao], valor });
    }
    function recarregar() {
        guardarFiltros();
        ajustarTela();
        if (!grade || assinatura !== assinaturaAtual()) montarGrid();
        else if (grade.recarregar) grade.recarregar();
        else grade.tabela.ajax.reload(null, false);
    }
    ajustarTela();
    montarGrid();
    setTimeout(marcarValoresBloqueados, 0);
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "acertos_mpt", estado: colunasGrid, aoAplicar: montarGrid }));

    // Clique na linha (fora da caixa de seleção, dos botões e dos links) ou Enter abre o movimento
    const abrirMovimento = (codigo) => { location.href = `${base()}/purchase/mpt_adjustments/view/${codigo}`; };
    $("#grid-lista")
        .on("click", ".btn-ver-movimento", function () { abrirMovimento($(this).data("codigo")); })
        .on("click", "#datatable-mpt-lista tbody td:not(:first-child)", function (e) {
            if ($(e.target).closest("a, button, .dropdown-menu, .dtr-control").length) return;
            const linha = grade.tabela.row($(this).closest("tr")).data();
            if (linha) abrirMovimento(linha[0]);
        })
        .on("click", ".linha-movimento", function (e) {
            if ($(e.target).closest("a, button").length) return;
            abrirMovimento($(this).data("codigo"));
        })
        .on("keydown", ".linha-movimento", function (e) { if (e.key === "Enter") abrirMovimento($(this).data("codigo")); })
        .on("click", ".btn-ver-movimentos", function () {
            const d = $(this).data();
            mostrarMovimentos({ cli_for: d.cliFor, cod_cli_for: d.terceiro, terceiro_nome: d.terceiroNome, produto: d.produto, produto_descricao: d.produtoNome });
        });

    ligarAcoes({ registro: async (codigo) => registros.get(String(codigo)), aoEstornar: () => recarregar() });

    // Valor sem a permissão: volta para "Nenhum" e mostra o aviso (os botões do seletor já mostram pelo data-sem-permissao)
    $("#filtro_valor").on("change", function () {
        const aviso = $(".tela").attr(`data-aviso-${$(this).val()}`);
        if (!aviso) return;
        $(this).val("").trigger("change.segmentos");
        Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#758da6", confirmButtonText: "Entendi" });
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $(CAMPOS.map((c) => `#filtro_${c}`).join(", ")).on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros({ ...PADRAO(), cli_for: $("#filtro_cli_for").val() || "C", visao: visaoAtual() });
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Exporta a visão atual com os filtros e a ordem da grid; o PDF dos movimentos usa os selecionados, se houver
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const visao = visaoAtual();
        const f = lerFiltrosRapidos();
        const filtros = { ...lerFiltros(), cli_for: f.cli_for };
        const extras = { visao };
        let total = null;
        let ordem = "data";
        let direcao = "desc";
        if (grade.tabela) {
            const [coluna, dir] = grade.tabela.order()[0] || [0, "desc"];
            ordem = grade.ordenacao[coluna] || (ehSaldo(visao) ? "terceiro" : "data");
            direcao = dir;
        }
        if (visao === "movimentos") {
            extras.colunas = colunasGrid.atuais.join(",");
            const selecionados = grade.tabela.column(0).checkboxes.selected().toArray();
            if (formato === "pdf" && selecionados.length) {
                extras.codigos = selecionados.join(",");
                total = selecionados.length;
            }
        } else {
            if (f.valor) extras.valor = f.valor;
            if (visao === "extrato") {
                ordem = grade.ordem();
                direcao = "asc";
                total = grade.total();
            }
        }
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem, direcao });
        const url = `${base()}/purchase/mpt_adjustments/exportar/${formato}?${params}`;
        const titulo = `MPT - ${$("#filtro_visao option:selected").text().toLowerCase()} de ${$("#filtro_cli_for option:selected").text().toLowerCase()}`;
        abrirExportacao(total === null ? { url, formato, tabela: grade.tabela, titulo } : { url, formato, total, titulo });
    });

    $("#filtro_texto").trigger("focus");
});
