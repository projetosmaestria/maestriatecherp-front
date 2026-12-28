import { criarListagem, consultarApi, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/previa.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { faturar } from "./utils/faturar.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Vendas > Notas Fiscais Qive (TFrmPesquisaNFeQive do desktop): empresa com a integração ativa,
 * tipo (recebidas, emitidas, como transportadora, autorizadas), período de entrada na Qive (abre com os últimos 10
 * dias) e "Apenas o CNPJ da empresa", como o desktop; busca nas notas consultadas, situação no Maestria ERP, colunas,
 * exportação e a prévia com a conferência do faturamento, o DANFE e o XML. "Faturar selecionadas": utils/faturar.js.
 */

const CHAVE_FILTROS = "notas_qive_filtros";
let tela = { empresas: [], tipos: {}, situacoes_sax: {}, dias_padrao: 10, max_notas: 2000, cache_minutos: 10 };
let consultarDeNovo = false;
let conferirSax = false; // só relê no Maestria ERP o que já foi lançado, sem consultar a Qive de novo

const p2 = (n) => String(n).padStart(2, "0");
const isoLocal = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const periodoPadrao = () => { const hoje = new Date(); const de = new Date(hoje); de.setDate(de.getDate() - tela.dias_padrao); return { de: isoLocal(de), ate: isoLocal(hoje) }; };
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const lerSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null") || {}; } catch (e) { return {}; } };

const lerConsulta = () => ({
    empresa: $("#filtro_empresa").val(), tipo: $("#filtro_tipo").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val(),
    somente_cnpj: $("#filtro_somente_cnpj").is(":checked") ? "S" : "N",
});
const lerFiltros = () => ({ ...lerConsulta(), texto: $("#filtro_texto").val().trim(), situacao_sax: $("#filtro_situacao_sax").val() || "todas" });
function guardarFiltros() {
    try { sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros())); } catch (e) { /* armazenamento indisponível */ }
}

function descreverFiltros() {
    const f = lerFiltros();
    const partes = [`Empresa ${$("#filtro_empresa option:selected").text()}`, `Tipo: ${$("#filtro_tipo option:selected").text()}`,
        `Entrada na Qive de ${dataBr(f.de)} até ${dataBr(f.ate)}`, f.somente_cnpj === "S" ? "Apenas o CNPJ da empresa" : "Todos os CNPJs da conta Qive"];
    if (f.situacao_sax !== "todas") partes.push(tela.situacoes_sax[f.situacao_sax]);
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ");
}

function mostrarEmpresa() {
    const e = tela.empresas.find((x) => String(x.codigo) === String($("#filtro_empresa").val()));
    $("#cnpj_empresa").text(e && e.cnpj ? `CNPJ ${e.cnpj}` : "");
    const t = tela.tipos[$("#filtro_tipo").val()];
    $("#ajuda_tipo").text(t ? t.ajuda : "");
}

function montarOpcoes(salvo) {
    $("#filtro_empresa").html(tela.empresas.map((e) => `<option value="${escapar(e.codigo)}">${escapar(e.texto)}</option>`).join(""));
    if (salvo.empresa && tela.empresas.some((e) => String(e.codigo) === String(salvo.empresa))) $("#filtro_empresa").val(salvo.empresa);
    $("#filtro_tipo").html(Object.entries(tela.tipos).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t.rotulo)}</option>`).join("")).val(salvo.tipo || tela.tipo_padrao);
    $("#filtro_situacao_sax").html(Object.entries(tela.situacoes_sax).map(([v, t]) => `<option value="${escapar(v)}">${escapar(t)}</option>`).join("")).val(salvo.situacao_sax || "todas");
    const padrao = periodoPadrao();
    $("#filtro_de").val(salvo.de || padrao.de);
    $("#filtro_ate").val(salvo.ate || padrao.ate);
    $("#filtro_somente_cnpj").prop("checked", salvo.somente_cnpj !== "N");
    $("#filtro_texto").val(salvo.texto || "");
    mostrarEmpresa();
}

function mostrarResumo(r) {
    const hora = r.consultado_em ? new Date(r.consultado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
    $("#resumo_filtros").text(`${r.total.toLocaleString("pt-BR")} nota${r.total === 1 ? "" : "s"}`);
    $("#info_consulta").text(`${r.total_qive.toLocaleString("pt-BR")} nota${r.total_qive === 1 ? "" : "s"} na Qive${hora ? `, consultada${r.total_qive === 1 ? "" : "s"} às ${hora}` : ""} · ${r.no_sax.toLocaleString("pt-BR")} já lançada${r.no_sax === 1 ? "" : "s"} no Maestria ERP`);
    $("#total_filtrados").text(moeda(r.total_valor));
    const avisos = [];
    if (r.truncado) avisos.push(`A Qive tem mais de ${tela.max_notas.toLocaleString("pt-BR")} notas neste período: a lista mostra as ${tela.max_notas.toLocaleString("pt-BR")} primeiras. Diminua o período para ver todas.`);
    if (r.falhas && r.falhas.length) avisos.push(`${r.falhas.length} nota(s) da Qive com XML que não pôde ser lido ficaram fora da lista.`);
    $("#aviso_consulta").html(avisos.map(escapar).join("<br>")).toggleClass("d-none", !avisos.length);
}

function mostrarFalha(r) {
    $("#resumo_filtros").text("");
    $("#info_consulta").text("");
    $("#total_filtrados").text(moeda(0));
    $("#aviso_consulta").addClass("d-none");
    if ([409, 422, 502, 503].includes(r.status)) {
        Swal.fire({ icon: r.status === 422 ? "warning" : "error", title: "Consulta na Qive", text: String(r.mensagem || "").replace(/<[^>]+>/g, " ") || "Não foi possível consultar a Qive agora." });
    } else {
        avisarErroApi(r, "Consulta na Qive");
    }
}

$(async function () {
    const [opcoes, colunasGrid] = await Promise.all([consultarApi("/notas_qive/filtros"), carregarColunasGrid("notas_qive")]);
    if (!opcoes.ok) { avisarErroApi(opcoes, "Notas Fiscais Qive"); return; }
    tela = { ...tela, ...opcoes.dados.tela };
    if (!tela.empresas.length) {
        $("#area_notas").addClass("d-none");
        $("#btnExportar").closest(".btn-group").addClass("d-none");
        $("#sem_integracao").removeClass("d-none");
        return;
    }
    montarOpcoes(lerSalvo());

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };
    const consultarQive = () => { consultarDeNovo = true; recarregar(); };
    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnFaturar").prop("disabled", n === 0).find("span").text(n ? `Faturar (${n})` : "Faturar selecionadas");
    };
    const desmarcar = () => { if (tabela) tabela.column(0).checkboxes.deselectAll(); };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, colunas: colunasEscolhidas(colunasGrid), aoCarregar: mostrarResumo, aoFalhar: mostrarFalha,
            atualizar: () => { const a = consultarDeNovo; consultarDeNovo = false; return a; },
            conferirSax: () => { const c = conferirSax; conferirSax = false; return c; },
        }));
        tabela.on("select deselect draw", atualizarSelecionados);
        atualizarSelecionados();
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "notas_qive", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia(() => ({ empresa: $("#filtro_empresa").val(), tipo: $("#filtro_tipo").val(), de: $("#filtro_de").val(), ate: $("#filtro_ate").val() }));
    ligarPreviaGrid({ painel: previa, container: "#grid-lista", grid: "#datatable-notas-qive", tabela: () => tabela, abrir: (c) => previa.abrir(c) });

    // Só as páginas já abertas da consulta atual entram em `registros`: a seleção é desfeita quando a consulta muda
    const aposFaturar = () => {
        const aberta = previa.atual();
        desmarcar();
        conferirSax = true;
        tabela.ajax.reload(() => { if (aberta) previa.abrir(aberta); }, false);
    };
    $("#grid-lista").on("change", "#datatable-notas-qive input[type=checkbox]", () => setTimeout(atualizarSelecionados));
    $("#btnFaturar").on("click", function () {
        if ($(this).is("[data-sem-permissao]")) return;
        faturar(selecionados().map((c) => registros.get(c)).filter(Boolean), lerConsulta(), aposFaturar);
    });
    $(document).on("click", "[data-faturar-qive]", function (e) {
        e.preventDefault();
        const r = registros.get(String($(this).attr("data-faturar-qive")));
        if (r) faturar([r], lerConsulta(), aposFaturar);
    });

    // Empresa, tipo, período e CNPJ mudam a consulta na Qive; a busca e a situação filtram a consulta já feita
    $(".consulta-campo").on("change", () => {
        mostrarEmpresa();
        const f = lerConsulta();
        if (!f.de || !f.ate) return;
        if (f.de > f.ate) { toastr["warning"]("A data inicial é maior que a final."); return; }
        previa.fechar();
        desmarcar();
        recarregar();
    });
    $("#btnConsultar").on("click", () => { previa.fechar(); desmarcar(); consultarQive(); });
    $("#filtro_situacao_sax").on("change", recarregar);
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#btnLimparFiltros").on("click", () => {
        const padrao = periodoPadrao();
        $("#filtro_texto").val("");
        $("#filtro_situacao_sax").val("todas");
        $("#filtro_tipo").val(tela.tipo_padrao);
        $("#filtro_de").val(padrao.de);
        $("#filtro_ate").val(padrao.ate);
        $("#filtro_somente_cnpj").prop("checked", true);
        mostrarEmpresa();
        desmarcar();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const params = new URLSearchParams({ ...lerFiltros(), ordem: ordenacao[coluna] || "emissao", direcao, descricao_filtros: descreverFiltros() });
        abrirExportacao({ url: `${window.base_url || ""}/general/qive_invoices/exportar/${formato}?${params}`, formato, tabela, titulo: "Notas Fiscais Qive" });
    });
});
