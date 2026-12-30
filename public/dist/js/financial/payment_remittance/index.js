import { api_requisicao } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { criarPainelDetalhe, ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { janela } from "../../helpers/acoes_registro.js";
import { criarGradeRemessas, carregarRemessa, desenharRemessa } from "./utils/remessas.js";
import { ligarAcoesRemessa, acaoRemessa, baixarArquivo } from "./utils/acoes.js";
import { criarGradeTitulos, selecionados, enviarSelecionados, cancelarEnvio, ENVIAVEIS, ENVIADOS } from "./utils/titulos.js";
import { abrirImportarRetorno } from "./utils/retorno.js";
import { abrirConvenios } from "./utils/convenios.js";
import { escapar, moeda, plural, avisarErro, carregarConvenios, opcoesConvenio, nomeConvenio, guardar, ler, resultadoBanco } from "./utils/comum.js";

/*
 * Financeiro > Pagamentos > Pagamentos por remessa (1024): duas visões na mesma tela (seletor no topo) —
 * Remessas (grid padrão com colunas, filtro avançado, prévia e exportação) e Títulos a enviar (ações em lote) — e os
 * modais Gerar remessa, Importar retorno e Convênios. Tudo na API /pagamento_remessa (que confere as permissões).
 */

const CHAVE_VISAO = "pagamento_remessa_visao";
const CHAVE_FILTROS = "pagamento_remessa_filtros";
const CHAVE_AVANCADO = "pagamento_remessa_filtro_avancado";
const CHAVE_TITULOS = "pagamento_remessa_titulos_filtros";
const CAMPOS = ["texto", "situacao", "tipo", "convenio", "gerada_de", "gerada_ate"];
const CAMPOS_TITULOS = ["texto", "situacao", "convenio", "vencimento_de", "vencimento_ate"];
const PADRAO_TITULOS = { situacao: "enviar" };

let tabela = null;
let ordenacao = {};
let tabelaTitulos = null;
let filtroAvancado = null;
let colunasGrid = null;
let previa = null;
let visao = "remessas";

const dataBr = (d) => (d ? d.split("-").reverse().join("/") : "");

// ---------- Remessas ----------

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

const semVazios = (f) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== "" && v !== null && v !== undefined));

function descreverRemessas(total) {
    const f = lerFiltros();
    const partes = [f.situacao ? $("#filtro_situacao option:selected").text().toLowerCase() : "sem as descartadas"];
    if (f.tipo) partes.push(f.tipo === "C" ? "cancelamentos" : "pagamentos");
    if (f.convenio) partes.push($("#filtro_convenio option:selected").text());
    if (f.gerada_de || f.gerada_ate) partes.push("geradas " + [dataBr(f.gerada_de), dataBr(f.gerada_ate)].filter(Boolean).join(" a "));
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_remessas").text(`${plural(total, "remessa", "remessas")} · ${partes.join(" · ")}`);
}

function recarregarRemessas() {
    guardar(CHAVE_FILTROS, lerFiltrosRapidos());
    guardar(CHAVE_AVANCADO, filtroAvancado ? filtroAvancado.estado() : null);
    if (tabela) tabela.ajax.reload();
}

/** Depois de uma ação: recarrega a página atual das duas grids e a prévia aberta. */
function aposAlterar(id) {
    if (tabela) tabela.ajax.reload(null, false);
    if (tabelaTitulos && visao === "titulos") tabelaTitulos.ajax.reload(null, false);
    if (previa && previa.aberto() && (!id || String(previa.atual()) === String(id))) previa.abrir(previa.atual());
}

// ---------- Títulos ----------

function lerFiltrosTitulos() {
    const f = {};
    CAMPOS_TITULOS.forEach((c) => (f[c] = String($("#titulos_" + c).val() ?? "").trim()));
    return f;
}

function descreverTitulos(resumo, total) {
    const partes = [$("#titulos_situacao option:selected").text().toLowerCase()];
    const f = lerFiltrosTitulos();
    if (f.convenio) partes.push($("#titulos_convenio option:selected").text());
    if (f.vencimento_de || f.vencimento_ate) partes.push("vencimento " + [dataBr(f.vencimento_de), dataBr(f.vencimento_ate)].filter(Boolean).join(" a "));
    if (f.texto) partes.push(`"${f.texto}"`);
    const extra = resumo && resumo.total ? ` · ${moeda(resumo.valor)} · ${plural(resumo.prontos || 0, "pronto", "prontos")} · ${plural(resumo.pendentes || 0, "com pendência", "com pendência")}` : "";
    $("#resumo_titulos").text(`${plural(total, "título", "títulos")}${extra} · ${partes.join(" · ")}`);
}

function recarregarTitulos() {
    guardar(CHAVE_TITULOS, lerFiltrosTitulos());
    if (tabelaTitulos) tabelaTitulos.ajax.reload();
}

/** Botões das ações em lote com a quantidade (sem a permissão o botão fica habilitado e o clique mostra o aviso). */
function atualizarBotoesLote() {
    if (!tabelaTitulos) return;
    const lista = selecionados(tabelaTitulos);
    const enviar = lista.filter((t) => ENVIAVEIS.includes(t.situacao)).length;
    const cancelar = lista.filter((t) => ENVIADOS.includes(t.situacao)).length;
    const $e = $("#btnEnviarSelecionados");
    const $c = $("#btnCancelarEnvio");
    if (!$e.is("[data-sem-permissao]")) $e.prop("disabled", !enviar);
    if (!$c.is("[data-sem-permissao]")) $c.prop("disabled", !cancelar);
    $e.html(`<i class="fas fa-paper-plane mr-1"></i> Enviar selecionados${enviar ? ` (${enviar})` : ""}`);
    $c.html(`<i class="fas fa-ban mr-1"></i> Cancelar envio${cancelar ? ` (${cancelar})` : ""}`);
}

function iniciarTitulos() {
    if (tabelaTitulos) return;
    const salvos = ler(CHAVE_TITULOS) || {};
    CAMPOS_TITULOS.forEach((c) => $("#titulos_" + c).val(salvos[c] ?? PADRAO_TITULOS[c] ?? ""));
    tabelaTitulos = criarGradeTitulos({ getParams: () => semVazios(lerFiltrosTitulos()), aoCarregar: descreverTitulos });
    tabelaTitulos.on("select deselect draw", () => setTimeout(atualizarBotoesLote));
    $("#datatable-list-titulos").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotoesLote));

    let temporizador = null;
    $("#titulos_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregarTitulos, 350); });
    $("#titulos_situacao, #titulos_convenio, #titulos_vencimento_de, #titulos_vencimento_ate").on("change", recarregarTitulos);
    $("#btnLimparTitulos").on("click", () => {
        CAMPOS_TITULOS.forEach((c) => $("#titulos_" + c).val(PADRAO_TITULOS[c] ?? ""));
        recarregarTitulos();
        $("#titulos_texto").trigger("focus");
    });
    $("#btnEnviarSelecionados").on("click", () => enviarSelecionados(tabelaTitulos, { pagarHoje: $("#pagar_hoje").is(":checked"), aoConcluir: () => aposAlterar() }));
    $("#btnCancelarEnvio").on("click", () => cancelarEnvio(tabelaTitulos, { aoConcluir: () => aposAlterar() }));
    tabelaTitulos.ajax.reload();
    atualizarBotoesLote();
}

// ---------- Visões ----------

function mostrarVisao(nova) {
    visao = nova === "titulos" ? "titulos" : "remessas";
    guardar(CHAVE_VISAO, visao);
    $("#visao").val(visao);
    $("#visao_remessas").toggleClass("d-none", visao !== "remessas");
    $("#visao_titulos").toggleClass("d-none", visao !== "titulos");
    if (visao === "titulos") {
        if (previa && previa.aberto()) previa.fechar();
        if (tabelaTitulos) { tabelaTitulos.ajax.reload(null, false); tabelaTitulos.columns.adjust().responsive.recalc(); } else iniciarTitulos();
    } else if (tabela) {
        tabela.columns.adjust().responsive.recalc();
    }
}

/** "Títulos a enviar deste convênio" (Mais ações da remessa). */
function verTitulosDoConvenio(convenioId) {
    if (!tabelaTitulos) {
        guardar(CHAVE_TITULOS, { ...(ler(CHAVE_TITULOS) || {}), ...PADRAO_TITULOS, convenio: String(convenioId || "") });
        mostrarVisao("titulos");
        return;
    }
    $("#titulos_convenio").val(String(convenioId || ""));
    mostrarVisao("titulos");
    recarregarTitulos();
}

async function preencherConvenios() {
    const lista = await carregarConvenios(true);
    ["#filtro_convenio", "#titulos_convenio"].forEach((s) => {
        const atual = $(s).val();
        $(s).html(opcoesConvenio(lista)).val(atual || "");
    });
    return lista;
}

// ---------- Gerar remessa (todos os prontos de um convênio) ----------

async function abrirGerarRemessa() {
    const lista = (await carregarConvenios()).filter((c) => c.ativo !== "N");
    const $m = janela("Gerar remessa", "Todos os títulos prontos de um convênio", "modal-md");
    if (!lista.length) {
        $m.find(".modal-body").html('<p class="mb-0">Nenhum convênio ativo. Cadastre a conta do Sicredi ou do Sicoob em <strong>Convênios</strong> para começar.</p>');
        return;
    }
    $m.find(".modal-body").html(`
        <div class="form-group">
            <label for="gerar_convenio" class="obrigatorio">Conta / convênio</label>
            <select id="gerar_convenio" class="form-control">${opcoesConvenio(lista, "Escolha o convênio")}</select>
        </div>
        <div id="gerar_resumo" class="tela-resumo mb-2"></div>
        <p class="ajuda form-text text-muted small mb-0">Vão para o banco, agendados para o vencimento, todos os títulos prontos do convênio (aba "Títulos a enviar", filtro "Prontos"). Títulos vencidos e os de pagamento hoje depois do horário de corte só vão escolhidos na lista, com "Pagar hoje os vencidos selecionados".</p>
        <p class="ajuda form-text text-muted small mt-2 mb-0"><strong>Rodar a rotina agora</strong> faz o que a rotina automática faz de segunda a sexta (6h30 e 11h30) em todos os convênios ativos: gera a remessa dos prontos, a de cancelamento dos pagamentos alterados depois do envio e avisa no sino os títulos com pendência.</p>`);
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-outline-secondary mr-auto" id="btn_rodar_rotina"><i class="fas fa-sync-alt mr-1"></i>Rodar a rotina agora</button><button type="button" class="btn btn-primary" id="btn_confirmar_gerar"><i class="fas fa-file-export mr-1"></i>Gerar remessa</button>');
    if (lista.length === 1) $m.find("#gerar_convenio").val(String(lista[0].id));

    async function contar() {
        const conv = $m.find("#gerar_convenio").val();
        if (!conv) return $m.find("#gerar_resumo").text("");
        $m.find("#gerar_resumo").html('<span class="spinner-border spinner-border-sm mr-1"></span>Contando os títulos prontos…');
        const r = await api_requisicao("GET", `/pagamento_remessa/titulos?situacao=enviar&convenio=${encodeURIComponent(conv)}&limit=1`);
        if (!r.ok || !r.dados) return $m.find("#gerar_resumo").text("");
        const s = r.dados.resumo || {};
        $m.find("#gerar_resumo").text(`${plural(s.prontos || 0, "título pronto", "títulos prontos")} para enviar${s.pendentes ? ` · ${plural(s.pendentes, "título com pendência fica", "títulos com pendência ficam")} de fora` : ""}`);
    }
    $m.on("change", "#gerar_convenio", contar);
    contar();

    $m.on("click", "#btn_rodar_rotina", async function () {
        const ok = await Swal.fire({
            icon: "question", title: "Rodar a rotina agora?", text: "Gera as remessas dos títulos prontos e as de cancelamento em todos os convênios ativos.",
            showCancelButton: true, confirmButtonText: "Rodar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        });
        if (!ok.isConfirmed) return;
        const $b = $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span>Rodando…');
        const r = await api_requisicao("POST", "/pagamento_remessa/rotina");
        $b.prop("disabled", false).html('<i class="fas fa-sync-alt mr-1"></i>Rodar a rotina agora');
        if (!r.ok) return avisarErro(r, "Não foi possível rodar a rotina");
        const d = r.dados || {};
        $m.modal("hide");
        aposAlterar();
        const geradas = (d.geradas || []).map((g) => `<li><strong>${escapar(g.nome_arquivo)}</strong> · ${plural(g.qtd, "pagamento", "pagamentos")} · ${moeda(g.valor)}${g.tipo === "C" ? " (cancelamento)" : ""}</li>`).join("");
        Swal.fire({
            icon: (d.erros || []).length ? "warning" : "success", title: "Rotina concluída",
            html: `${geradas ? `<ul class="text-left mb-2">${geradas}</ul>` : '<p class="mb-2">Nenhuma remessa nova: não há títulos prontos nem pagamentos a cancelar.</p>'}
                ${d.pendentes ? `<p class="small text-muted mb-1">${plural(d.pendentes, "título com pendência vence", "títulos com pendência vencem")} nos próximos 3 dias (veja em "Títulos a enviar").</p>` : ""}
                ${(d.erros || []).map((e) => `<p class="small text-danger mb-1">${escapar(e.conta || `Convênio ${e.convenio}`)}: ${escapar(e.mensagem)}</p>`).join("")}`,
            confirmButtonColor: "#1e1d3f",
        });
    });

    $m.on("click", "#btn_confirmar_gerar", async function () {
        const conv = Number($m.find("#gerar_convenio").val());
        if (!conv) return $m.find("#gerar_convenio").addClass("is-invalid").trigger("focus");
        const $b = $(this).prop("disabled", true);
        const r = await api_requisicao("POST", "/pagamento_remessa/gerar", { convenio: conv });
        $b.prop("disabled", false);
        if (!r.ok) return avisarErro(r, "Não foi possível gerar a remessa");
        const rem = r.dados.remessa;
        $m.modal("hide");
        aposAlterar();
        const convenio = lista.find((c) => Number(c.id) === conv);
        const temArquivo = rem.situacao === "L" && !rem.canal_api;
        const c = await Swal.fire({
            icon: "success", title: "Remessa gerada",
            html: `<p class="mb-1"><strong>${escapar(rem.nome_arquivo)}</strong>${convenio ? ` · ${escapar(nomeConvenio(convenio))}` : ""}</p>
                <p class="mb-1">${plural(rem.qtd, "pagamento", "pagamentos")} · ${moeda(rem.valor)}</p>
                ${r.dados.ignorados ? `<p class="small text-muted mb-1">${plural(r.dados.ignorados, "título com pendência ficou", "títulos com pendência ficaram")} de fora (veja em "Títulos a enviar").</p>` : ""}
                <p class="small text-muted mb-0">${rem.situacao !== "L" ? "A remessa aguarda a liberação do lote pelo Financeiro." : (rem.canal_api ? "A remessa já está liberada e foi enviada ao banco:" : "A remessa já está liberada: baixe o arquivo e envie pelo Internet Banking.")}</p>${r.dados.envio ? resultadoBanco(r.dados.envio).html : ""}`,
            showCancelButton: temArquivo, confirmButtonText: temArquivo ? "Baixar o arquivo agora" : "OK", cancelButtonText: "Depois", confirmButtonColor: "#1e1d3f",
        });
        if (c.isConfirmed && temArquivo) baixarArquivo({ id: rem.id, situacao: "L" }, aposAlterar);
    });
}

// ---------- Início ----------

$(async function () {
    const parametros = new URLSearchParams(location.search);
    const salvos = ler(CHAVE_FILTROS) || {};
    CAMPOS.filter((c) => c !== "convenio").forEach((c) => $("#filtro_" + c).val(salvos[c] ?? ""));

    filtroAvancado = criarFiltroAvancado({
        tela: "pagamento_remessa",
        catalogo: "/pagamento_remessa/filtros",
        nomeSingular: "remessa",
        nomePlural: "remessas",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => {
            const p = { ...semVazios(lerFiltrosRapidos()), avancado: JSON.stringify(definicao), somente_total: 1 };
            return api_requisicao("GET", `/pagamento_remessa?${new URLSearchParams(p)}`).then((r) => (r.ok && r.dados && r.dados.total !== undefined ? Number(r.dados.total) : null));
        },
        aoAplicar: () => { if (tabela) recarregarRemessas(); },
    });
    [colunasGrid] = await Promise.all([carregarColunasGrid("pagamento_remessa"), filtroAvancado.restaurar(ler(CHAVE_AVANCADO)), preencherConvenios()]);
    $("#filtro_convenio").val(salvos.convenio || "");

    const montarGrade = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarGradeRemessas({ getParams: () => semVazios(lerFiltros()), aoCarregar: descreverRemessas, colunas: colunasEscolhidas(colunasGrid) }));
    };
    montarGrade();
    tabela.ajax.reload();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "pagamento_remessa", estado: colunasGrid, aoAplicar: () => { montarGrade(); tabela.ajax.reload(); } }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregarRemessas, 350); });
    $("#filtro_situacao, #filtro_tipo, #filtro_convenio, #filtro_gerada_de, #filtro_gerada_ate").on("change", recarregarRemessas);
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        CAMPOS.forEach((c) => $("#filtro_" + c).val(""));
        recarregarRemessas();
        $("#filtro_texto").trigger("focus");
    });

    // Prévia: clique na linha (ou "Ver") abre o painel; duplo clique ou Enter abre a lista completa dos pagamentos
    ligarAcoesRemessa({ aoAlterar: aposAlterar, verTitulos: verTitulosDoConvenio });
    previa = criarPainelDetalhe({ chave: "pagamento_remessa", carregar: carregarRemessa, desenhar: desenharRemessa });
    const previaGrid = ligarPreviaGrid({
        painel: previa, container: "#datatable-list-remessas", grid: "#datatable-remessas", tabela: () => tabela,
        abrir: (id) => acaoRemessa("pagamentos", id),
    });
    $("#datatable-list-remessas").on("click", ".btn-ver-remessa", function () { previaGrid.mostrar(String($(this).data("codigo"))); });

    // Visão (seletor no topo)
    $("#visao").on("change", function () { mostrarVisao($(this).val()); });

    // Cabeçalho
    $("#btnImportarRetorno").on("click", () => abrirImportarRetorno({ aoConcluir: () => { aposAlterar(); } }));
    $("#btnConvenios").on("click", () => abrirConvenios({ aoAlterar: preencherConvenios }));
    $("#btnGerarRemessa").on("click", abrirGerarRemessa);

    // Exporta as remessas selecionadas na grid ou, sem seleção, todas com os filtros e a ordem atuais
    const remessasSelecionadas = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String).filter((x) => /^\d+$/.test(x)) : []);
    $(".tn-exportar").on("show.bs.dropdown", () => {
        const n = remessasSelecionadas().length;
        $(".tn-exportar .dropdown-header").text(n ? `${plural(n, "remessa selecionada", "remessas selecionadas")}` : "Remessas com os filtros aplicados");
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [0, "desc"];
        const filtros = semVazios(lerFiltros());
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const ids = remessasSelecionadas();
        if (ids.length) extras.ids = ids.join(",");
        const p = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "gerada_em", direcao });
        const url = `${window.base_url || ""}/financial/payment_remittance/exportar/${formato}?${p}`;
        abrirExportacao(ids.length ? { url, formato, total: ids.length, titulo: "Remessas de pagamento" } : { url, formato, tabela, titulo: "Remessas de pagamento" });
    });

    // Links do Log de usuário e das notificações: ?abrir=<remessa> | ?convenio=<id> | ?feriados=<id> | ?visao=titulos
    const abrir = parseInt(parametros.get("abrir"), 10);
    const convenio = parseInt(parametros.get("convenio"), 10);
    mostrarVisao(parametros.get("visao") || ler(CHAVE_VISAO) || "remessas");
    if (abrir > 0) { mostrarVisao("remessas"); previaGrid.mostrar(String(abrir)); }
    if (convenio > 0) abrirConvenios({ editar: convenio, aoAlterar: preencherConvenios });
    else if (parametros.has("feriados")) abrirConvenios({ aba: "feriados", aoAlterar: preencherConvenios });
    if ([...parametros.keys()].length) {
        try { history.replaceState(null, "", location.pathname); } catch (e) { /* navegador antigo */ }
    }

    $(visao === "titulos" ? "#titulos_texto" : "#filtro_texto").trigger("focus");
});
