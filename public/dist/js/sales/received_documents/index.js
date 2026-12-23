import { criarListagem, registros } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes, manifestar, lancarEntrada, EVENTOS, definirEmpresasWeb } from "./utils/acoes.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Venda e Faturamento > Documentos fiscais recebidos (NF-e e CT-e destinados às empresas, pela Distribuição DF-e):
 * filtros na tela (empresa, tipo, manifestação, período), filtro avançado, colunas, prévia com a conferência,
 * manifestação (linha, prévia e em lote), lançamento da entrada (NF-e) e do frete (CT-e, um ou vários), XML, DANFE, exportação e "Buscar na SEFAZ" (só fora da espera da SEFAZ).
 */

const CHAVE_FILTROS = "documentos_recebidos_filtros";
const CHAVE_AVANCADO = "documentos_recebidos_filtro_avancado";
const PADRAO = { texto: "", empresa: "", tipo: "", manifesto: "pendentes", de: "", ate: "" };
let filtroAvancado = null;
let empresas = [];
// Usuário só com 033.20 (NF-e) ou 485.01 (CT-e): o tipo fica fixo no que ele pode ver (nem o filtro salvo nem o "Limpar" trocam)
let tipoFixo = "";

const lerFiltrosRapidos = () => ({
    texto: $("#filtro_texto").val().trim(), empresa: $("#filtro_empresa").val() || "", tipo: $("#filtro_tipo").val() || "",
    manifesto: $("#filtro_manifesto").val() || "todas", de: $("#filtro_de").val() || "", ate: $("#filtro_ate").val() || "",
});
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}
const lerSalvo = (chave) => { try { return JSON.parse(sessionStorage.getItem(chave) || "null"); } catch (e) { return null; } };
function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_empresa").val(f.empresa || "");
    $("#filtro_tipo").val(tipoFixo || f.tipo || "");
    $("#filtro_manifesto").val(f.manifesto || "pendentes");
    $("#filtro_de").val(f.de || "");
    $("#filtro_ate").val(f.ate || "");
}

/** Descrição dos filtros rápidos (resumo e exportação). */
function descricaoFiltros() {
    const f = lerFiltrosRapidos();
    const partes = [];
    if (f.empresa) partes.push(`Empresa: ${$("#filtro_empresa option:selected").text()}`);
    if (f.tipo) partes.push(f.tipo === "CTE" ? "CT-e" : "NF-e");
    if (f.manifesto !== "todas") partes.push(`Manifestação: ${$("#filtro_manifesto option:selected").text()}`);
    if (f.de || f.ate) partes.push(`Emissão ${f.de ? `de ${dataBr(f.de)}` : ""}${f.ate ? ` até ${dataBr(f.ate)}` : ""}`.trim());
    if (f.texto) partes.push(`Busca: "${f.texto}"`);
    return partes.join(" · ");
}
const mostrarResumo = (total, valor) => {
    const desc = descricaoFiltros();
    $("#resumo_filtros").html(`${total.toLocaleString("pt-BR")} documento${total === 1 ? "" : "s"}${valor ? ` · ${Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : ""}${desc ? `<span class="text-muted"> · ${escapar(desc)}</span>` : ""}`);
};

async function carregarEmpresas() {
    const r = await api_get("/dfe/documentos/empresas", {}).catch(() => null);
    empresas = r && Array.isArray(r.empresas) ? r.empresas : [];
    definirEmpresasWeb(empresas.filter((e) => e.processado_por === "WEB" && !e.qive_ativa).map((e) => e.filial));
    const $sel = $("#filtro_empresa");
    empresas.forEach((e) => $sel.append(`<option value="${e.filial}">${escapar(`${String(e.filial).padStart(2, "0")} - ${e.nome}`)}</option>`));
    // Usuário só com 033.20 (NF-e) ou 485.01 (CT-e): o tipo fica fixo no que ele pode ver
    if (r && Array.isArray(r.tipos) && r.tipos.length === 1) {
        tipoFixo = r.tipos[0];
        $("#filtro_tipo").prop("disabled", true).val(tipoFixo);
    }
    const web = empresas.filter((e) => e.processado_por === "WEB");
    const $aviso = $("#aviso_empresas");
    if (!empresas.length) return;
    if (!web.length) {
        $aviso.removeClass("d-none").html('<i class="fas fa-info-circle mr-1"></i>Nenhuma empresa está com a busca e a manifestação pelo Maestria ERP: os documentos são buscados pelo SAX desktop e aparecem aqui como ele gravou. Para usar o Maestria ERP, envie o certificado digital A1 em <b>Certificado digital</b>.');
    } else {
        const alertas = web.filter((e) => e.certificado && e.certificado.dias_para_vencer !== null && e.certificado.dias_para_vencer <= 30)
            .map((e) => `Certificado da empresa ${e.filial} ${e.certificado.vencido ? "vencido" : `vence em ${e.certificado.dias_para_vencer} dia(s)`}.`);
        if (alertas.length) $aviso.removeClass("d-none alert-light").addClass("alert-warning").html(`<i class="fas fa-exclamation-triangle mr-1"></i>${escapar(alertas.join(" "))}`);
    }
}

/** "Buscar na SEFAZ": escolhe a empresa processada pela web e respeita a espera da SEFAZ (sem "buscar mesmo assim"). */
async function buscarNaSefaz(aoConcluir) {
    const aviso = avisoPermissao("buscar");
    if (aviso) { Swal.fire({ icon: "error", title: "Acesso Negado", html: aviso, confirmButtonColor: "#06afa8" }); return; }
    const web = empresas.filter((e) => e.processado_por === "WEB" && !e.qive_ativa);
    if (!web.length) {
        Swal.fire({ icon: "info", title: "Buscar na SEFAZ", html: "Nenhuma empresa liberada para você está com a busca pelo Maestria ERP. As empresas processadas pelo SAX desktop buscam por lá; para mudar, use <b>Certificado digital</b>." });
        return;
    }
    let empresa = web[0];
    if (web.length > 1) {
        const r = await Swal.fire({
            title: "Buscar na SEFAZ", input: "select", inputLabel: "Empresa", inputOptions: Object.fromEntries(web.map((e) => [e.filial, `${String(e.filial).padStart(2, "0")} - ${e.nome}`])),
            inputValue: $("#filtro_empresa").val() || String(web[0].filial), showCancelButton: true, confirmButtonText: "Continuar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f",
        });
        if (!r.isConfirmed) return;
        empresa = web.find((e) => String(e.filial) === String(r.value));
    }
    const tipos = [["NFE", "NF-e", empresa.nfe], ...(empresa.consultar_cte ? [["CTE", "CT-e", empresa.cte]] : [])];
    const permitidos = tipos.filter(([, , t]) => t.pode_buscar);
    if (!permitidos.length) {
        const ate = tipos.map(([, , t]) => t.buscar_a_partir_de).filter(Boolean).sort()[0];
        Swal.fire({
            icon: "info", title: "Aguarde para buscar de novo",
            html: `${escapar(tipos[0][2].motivo || "A SEFAZ pede um intervalo entre as buscas.")}${ate ? `<p class="mt-2 mb-0">Nova busca permitida a partir de <b>${escapar(dataBr(ate))}</b>.</p>` : ""}<p class="small text-muted mt-2 mb-0">A busca automática segue de hora em hora. Insistir antes do horário faz a SEFAZ bloquear as consultas da empresa (656).</p>`,
            confirmButtonColor: "#1e1d3f", confirmButtonText: "Entendi",
        });
        return;
    }
    const r = await api_requisicao("POST", `/dfe/empresas/${empresa.filial}/buscar`, {});
    if (!r.ok) {
        if (r.status === 429) {
            Swal.fire({ icon: "info", title: "Aguarde para buscar de novo", html: `${escapar(r.mensagem)}${r.dados && r.dados.ate ? `<p class="mt-2 mb-0">Nova busca permitida a partir de <b>${escapar(dataBr(r.dados.ate))}</b>.</p>` : ""}` });
        } else avisarErroApi(r, "Não foi possível buscar na SEFAZ");
    } else {
        const linhas = (r.dados.resultados || []).map((x) => `<li>${x.tipo === "CTE" ? "CT-e" : "NF-e"}: ${x.erro ? escapar(x.erro) : `${x.novos} novo(s), ${x.atualizados} atualizado(s), ${x.cancelados} cancelado(s)${x.erro ? "" : ` — ${escapar(`${x.cStat} ${x.mensagem}`)}`}`}</li>`).join("");
        await Swal.fire({ icon: "success", title: r.dados.message, html: `<ul class="text-left small mb-0">${linhas}</ul>`, confirmButtonColor: "#1e1d3f" });
    }
    const atual = await api_get("/dfe/documentos/empresas", {}).catch(() => null);
    if (atual && Array.isArray(atual.empresas)) empresas = atual.empresas;
    aoConcluir();
}

$(async function () {
    const daUrl = Object.fromEntries(new URLSearchParams(location.search));
    const salvo = { ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}), ...(daUrl.empresa || daUrl.manifesto ? { empresa: daUrl.empresa || "", manifesto: daUrl.manifesto || "pendentes" } : {}) };

    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(null, false); };

    filtroAvancado = criarFiltroAvancado({
        tela: "documentos_recebidos", catalogo: "/dfe/documentos/filtros", nomeSingular: "documento", nomePlural: "documentos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/dfe/documentos", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("documentos_recebidos"), carregarEmpresas()]);
    aplicarFiltros(salvo);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    const atualizarSelecionados = () => {
        const n = selecionados().length;
        $("#btnManifestarSelecionados").prop("disabled", n === 0).find("span").text(n ? `Manifestar (${n})` : "Manifestar selecionados");
        $("#btnLancarCte").prop("disabled", n === 0).find("span").text(n ? `Lançar CT-e (${n})` : "Lançar CT-e");
    };
    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({ getFiltros: lerFiltros, aoCarregar: mostrarResumo, colunas: colunasEscolhidas(colunasGrid) }));
        tabela.on("select deselect draw", atualizarSelecionados);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "documentos_recebidos", estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-documentos-recebidos input[type=checkbox]", () => setTimeout(atualizarSelecionados));

    const previa = criarPrevia();
    // Duplo clique / Enter: DANFE da NF-e com o XML completo; nos demais, a prévia já mostra tudo
    ligarPreviaGrid({
        painel: previa, container: "#grid-lista", grid: "#datatable-documentos-recebidos", tabela: () => tabela,
        abrir: (id) => {
            const r = registros.get(String(id));
            if (r && r.tipo === "NFE" && r.danfe_disponivel) window.open(`${window.base_url || ""}/sales/received_documents/danfe/${id}`, "_blank");
            else previa.abrir(id);
        },
    });
    $("#grid-lista").on("click", ".btn-ver-previa", function (e) { e.stopPropagation(); previa.abrir(String($(this).data("codigo"))); });
    const aposAcao = () => {
        const aberto = previa.atual();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(() => { if (aberto) previa.abrir(aberto); }, false);
    };
    ligarAcoes({ registro: (id) => registros.get(String(id)), abrirPrevia: (id) => previa.abrir(id), aoConcluir: aposAcao });

    // Manifestação em lote: o menu mostra os eventos; os que não valem para algum selecionado ficam de fora no envio
    $("#menu_manifestar_lote").html(Object.entries(EVENTOS).map(([chave, d]) => `<a class="dropdown-item" href="#" data-lote="${chave}"><i class="fas ${d.icone} fa-fw mr-2 text-muted"></i>${d.rotulo} <small class="text-muted">(${d.tipo === "CTE" ? "CT-e" : "NF-e"})</small></a>`).join(""));
    $("#menu_manifestar_lote").on("click", "[data-lote]", async function (e) {
        e.preventDefault();
        const docs = selecionados().map((id) => registros.get(id)).filter(Boolean);
        if (docs.length < selecionados().length) toastr["info"]("Só os selecionados desta página entram na manifestação.");
        if (docs.length && await manifestar(docs, $(this).data("lote"))) aposAcao();
    });

    // Vários CT-e de uma vez viram notas de frete; a NF-e selecionada fica de fora (é lançada uma por vez)
    $("#btnLancarCte").on("click", async function () {
        if ($(this).is("[data-sem-permissao]")) return;
        const docs = selecionados().map((id) => registros.get(id)).filter(Boolean);
        if (docs.length < selecionados().length) toastr["info"]("Só os selecionados desta página entram no lançamento.");
        if (docs.length) await lancarEntrada(docs, aposAcao);
    });

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_empresa, #filtro_tipo, #filtro_manifesto, #filtro_de, #filtro_ate").on("change", recarregar);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnBuscarSefaz").on("click", (e) => { if ($(e.currentTarget).is("[data-sem-permissao]")) return; buscarNaSefaz(() => tabela.ajax.reload(null, false)); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), descricao_filtros: descricaoFiltros() };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "emissao", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/sales/received_documents/exportar/${formato}?${params}`, formato, tabela, titulo: "Documentos fiscais recebidos" });
    });
    $("#filtro_texto").trigger("focus");
});
