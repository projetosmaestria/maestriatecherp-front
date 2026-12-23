import { criarGrade, moeda, escapar } from "./utils/listagem.js";
import { executarAcao } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { carregarResumo, desenharResumo } from "../receipts/utils/detalhe.js";
import { ligarAcoesReceber } from "../receipts/utils/acoes.js";
import { recursosProntos } from "../baixa/recursos.js";
import { registrarNoBanco } from "../cobranca_bancaria/boleto_banco.js";

/*
 * Financeiro > Recebimentos > Cobranças (desktop: ImprimeDuplicatas). Listagem com os filtros do desktop, filtro avançado,
 * colunas, prévia e "Mais ações" do título (os de Contas a receber), e as ações sobre os marcados: carta de cobrança,
 * enviar boleto, 2ª via do boleto, duplicata, recibo e alterar tipo de recebimento. Filtros no sessionStorage.
 * Cobrança registrada pelo Maestria ERP: "Registrar no banco" dos marcados (113.03) e o grupo "Boleto no banco" do menu
 * aparecem quando a empresa a usa (GET /cobranca devolve cobranca_registrada).
 */

const CHAVE_FILTROS = "cobranca_filtros";
const CHAVE_AVANCADO = "cobranca_filtro_avancado";
const CAMPOS = ["situacao", "texto", "filial", "tipo_recebimento", "tipo_data", "data_inicial", "data_final", "boleto_impresso", "em_remessa", "email",
    "duplicata_impressa", "carta_hoje", "automatica_hoje", "sem_vencidos"];
const PADRAO = { situacao: "pendentes", tipo_data: "vencimento" };
const ROTULOS_SN = { boleto_impresso: "boleto impresso", em_remessa: "em remessa", email: "boleto por e-mail", duplicata_impressa: "duplicata impressa", carta_hoje: "cobrada hoje", automatica_hoje: "automática hoje" };

let tabela = null;
let valores = new Map();
let ordenacao = {};
let filtroAvancado = null;
let colunasGrid = null;
let resumoAtual = { total: 0, valor_total: 0 };

function lerFiltrosRapidos() {
    const f = {};
    CAMPOS.forEach((c) => (f[c] = String($("#filtro_" + c).val() ?? "").trim()));
    return f;
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const guardar = (chave, valor) => { try { sessionStorage.setItem(chave, typeof valor === "string" ? valor : JSON.stringify(valor)); } catch (e) { /* sem armazenamento */ } };
const ler = (chave) => { try { return sessionStorage.getItem(chave); } catch (e) { return null; } };
const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [$("#filtro_situacao option:selected").text().toLowerCase()];
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.tipo_recebimento) partes.push($("#filtro_tipo_recebimento option:selected").text());
    if (f.data_inicial || f.data_final) partes.push(`${$("#filtro_tipo_data option:selected").text().toLowerCase()} ${[dataBr(f.data_inicial), dataBr(f.data_final)].filter(Boolean).join(" a ")}`);
    Object.entries(ROTULOS_SN).forEach(([c, r]) => { if (f[c]) partes.push(`${r}: ${f[c] === "S" ? "sim" : "não"}`); });
    if (f.sem_vencidos) partes.push("sem clientes com vencidos");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    const qtd = resumoAtual.total;
    $("#resumo_filtros").text(`${qtd.toLocaleString("pt-BR")} ${qtd === 1 ? "título" : "títulos"} · ${partes.join(" · ")}`);
}

const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
const titulosSelecionados = () => selecionados().map((c) => valores.get(c) || { codigo: c });

function atualizarSelecao() {
    const ids = selecionados();
    const qtd = ids.length;
    $(".acao-selecao").each(function () {
        $(this).prop("disabled", qtd === 0);
        const rotulo = $(this).find("span");
        rotulo.text(rotulo.text().replace(/ \(\d+\)$/, "") + (qtd ? ` (${qtd})` : ""));
    });
    const soma = ids.reduce((s, c) => s + (Number((valores.get(c) || {}).valor) || 0), 0);
    $("#totais_grade").html(`Total filtrado: <strong>${moeda(resumoAtual.valor_total)}</strong> em ${resumoAtual.total.toLocaleString("pt-BR")} ${resumoAtual.total === 1 ? "título" : "títulos"}`
        + (qtd ? ` · Marcados (${qtd}): <strong>${moeda(soma)}</strong>` : ""));
}

function recarregar() {
    guardar(CHAVE_FILTROS, lerFiltrosRapidos());
    guardar(CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
    tabela.ajax.reload();
}

function aposAlterar() {
    tabela.column(0).checkboxes.deselectAll();
    tabela.ajax.reload(null, false);
    if (window._previaReceber && window._previaReceber.aberto()) window._previaReceber.abrir(window._previaReceber.atual());
}

async function carregarEmpresas(selecionada) {
    const r = await api_get("/empresa/", { situacao: "A", limit: 100, offset: 0 }).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    $("#filtro_filial").html('<option value="">Todas</option>' + lista.map((e) => `<option value="${e.codigo}">${escapar(`${e.codigo} - ${e.nome_fantasia || e.razao_social}`)}</option>`).join(""));
    $("#filtro_filial").val(selecionada || "");
}

/** Tipos de recebimento da empresa escolhida (todas: todos, com a empresa no nome). */
async function carregarTipos(selecionado) {
    const filial = $("#filtro_filial").val();
    const r = await api_get("/cobranca/tipos_recebimento", filial ? { filial } : {}).catch(() => null);
    const lista = r && Array.isArray(r.data) ? r.data : [];
    $("#filtro_tipo_recebimento").html('<option value="">Todos</option>' + lista.map((t) => `<option value="${t.codigo}">${escapar(`${t.codigo} - ${t.nome}${filial ? "" : ` (empresa ${t.filial})`}`)}</option>`).join(""));
    $("#filtro_tipo_recebimento").val(lista.some((t) => String(t.codigo) === String(selecionado)) ? selecionado : "");
}

$(async function () {
    let salvos = {};
    try { salvos = JSON.parse(ler(CHAVE_FILTROS) || "null") || {}; } catch (e) { salvos = {}; }
    CAMPOS.filter((c) => !["filial", "tipo_recebimento"].includes(c)).forEach((c) => $("#filtro_" + c).val(salvos[c] ?? PADRAO[c] ?? ""));

    filtroAvancado = criarFiltroAvancado({
        tela: "cobranca", catalogo: "/cobranca/filtros", nomeSingular: "título", nomePlural: "títulos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const p = { avancado: JSON.stringify(definicao), somente_total: 1 };
            Object.entries(lerFiltrosRapidos()).forEach(([k, v]) => { if (v !== "") p[k] = v; });
            return api_get("/cobranca/", p).then((r) => (r && r.total !== undefined ? Number(r.total) : null));
        },
        aoAplicar: () => { if (tabela) recarregar(); },
    });
    let avancadoSalvo = null;
    try { avancadoSalvo = JSON.parse(ler(CHAVE_AVANCADO) || "null"); } catch (e) { avancadoSalvo = null; }
    [, , colunasGrid] = await Promise.all([carregarEmpresas(salvos.filial), filtroAvancado.restaurar(avancadoSalvo), carregarColunasGrid("cobranca"), recursosProntos()]);
    await carregarTipos(salvos.tipo_recebimento);

    const montarGrade = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, valores } = criarGrade({
            getFiltros: lerFiltros, colunas: colunasEscolhidas(colunasGrid),
            aoCarregar: (resumo) => {
                resumoAtual = resumo;
                $("#btn_registrar_banco").toggleClass("d-none", !resumo.cobranca_registrada);
                $("#ajuda_desktop").toggleClass("d-none", !!resumo.cobranca_registrada);
                $("#ajuda_cobranca_registrada").toggleClass("d-none", !resumo.cobranca_registrada);
                descreverFiltros();
                atualizarSelecao();
            },
        }));
        tabela.on("select deselect", atualizarSelecao);
    };
    montarGrade();
    tabela.ajax.reload();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "cobranca", estado: colunasGrid, aoAplicar: () => { montarGrade(); tabela.ajax.reload(); } }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_filial").on("change", async () => { await carregarTipos($("#filtro_tipo_recebimento").val()); recarregar(); });
    CAMPOS.filter((c) => !["texto", "filial"].includes(c)).forEach((c) => $("#filtro_" + c).on("change", recarregar));
    $("#btnLimparFiltros").on("click", async () => {
        filtroAvancado.limpar();
        CAMPOS.forEach((c) => $("#filtro_" + c).val(PADRAO[c] ?? ""));
        await carregarTipos("");
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia e "Mais ações" do título: os mesmos de Contas a receber
    ligarAcoesReceber({ aoAlterar: aposAlterar });
    window._previaReceber = criarPainelDetalhe({ chave: "cobranca", carregar: carregarResumo, desenhar: desenharResumo });
    ligarPreviaGrid({
        painel: window._previaReceber, container: "#datatable-list-cobranca", grid: "#datatable-cobranca-lista", tabela: () => tabela,
        abrir: (codigo) => { location.href = `${window.base_url || ""}/financial/receipts/view/${codigo}`; },
    });
    $("#datatable-list-cobranca").on("change", "#datatable-cobranca-lista input[type=checkbox]", () => setTimeout(atualizarSelecao));

    $(".acao-selecao").on("click", function () {
        const acao = $(this).data("acao");
        if (acao === "registrar-banco") return registrarNoBanco(titulosSelecionados(), aposAlterar);
        executarAcao(acao, titulosSelecionados(), aposAlterar);
    });

    // Relatório/planilha dos marcados ou, sem marcação, dos filtrados (como o "Relatório" do desktop)
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "asc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const ids = selecionados();
        if (ids.length) extras.codigos = ids.join(",");
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "vencimento", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/financial/collections/exportar/${formato}?${params}`, formato, ...(ids.length ? { total: ids.length } : { tabela }), titulo: "Cobranças" });
    });

    if (window.innerWidth >= 768) $("#filtro_texto").trigger("focus");
});
