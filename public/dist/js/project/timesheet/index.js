import { criarListagem } from "./utils/listagem.js";
import {
    abrirLancamento, carregarContexto, avisoPermissao, minutosTexto, moeda, escapar, hojeIso,
} from "./utils/comum.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { abrirBusca } from "../../helpers/modal_busca.js";
import { configBuscaProjeto, textoProjeto } from "../../helpers/buscas/financeiro.js";
import { configBuscaColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";

/*
 * Projetos > Horas > Apontamentos: filtros na barra (período do mês atual por padrão), filtro avançado, colunas
 * escolhidas, totais dos filtros, ações em lote (aprovar, rejeitar, voltar para lançado e remover, tudo ou nada),
 * períodos (fechar e reabrir meses) e exportação. Clique na linha abre o lançamento.
 * Atalho do aviso de horas rejeitadas: ?situacao=R&eu=1 (só as minhas rejeitadas).
 */

const TELA = "projeto_apontamentos";
const CHAVE_FILTROS = `${TELA}_filtros`;
const CHAVE_AVANCADO = `${TELA}_filtro_avancado`;
const inicioMes = () => `${hojeIso().slice(0, 8)}01`;
const padrao = () => ({ texto: "", inicio: inicioMes(), fim: "", situacao: "", faturavel: "", projeto_id: "", projeto_texto: "", colaborador_id: "", colaborador_texto: "" });
const NOMES_SITUACAO = { L: "lançadas", A: "aprovadas", R: "rejeitadas" };
let filtroAvancado = null;
let ctx = null;

function lerFiltrosRapidos() {
    return {
        texto: $("#filtro_texto").val().trim(),
        inicio: $("#filtro_inicio").val() || "",
        fim: $("#filtro_fim").val() || "",
        situacao: $("#filtro_situacao").val() ?? "",
        faturavel: $("#filtro_faturavel").val() ?? "",
        projeto_id: $("#filtro_projeto").val() || "",
        colaborador_id: $("#filtro_colaborador").val() || "",
    };
}
function lerFiltros() {
    const f = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) f.avancado = JSON.stringify(avancado);
    return f;
}

function definirBusca(campo, codigo, texto) {
    $(`#filtro_${campo}`).val(codigo || "");
    $(`#filtro_${campo}_texto`).val(codigo ? texto : "");
    $(`#btnLimpar${campo === "projeto" ? "Projeto" : "Colaborador"}`).toggleClass("d-none", !codigo);
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_inicio").val(f.inicio || "");
    $("#filtro_fim").val(f.fim || "");
    $("#filtro_situacao").val(f.situacao || "");
    $("#filtro_faturavel").val(f.faturavel || "");
    definirBusca("projeto", f.projeto_id, f.projeto_texto);
    definirBusca("colaborador", f.colaborador_id, f.colaborador_texto);
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosRapidos(), projeto_texto: $("#filtro_projeto_texto").val(), colaborador_texto: $("#filtro_colaborador_texto").val() }));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerAvancadoSalvo = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; } };

function restaurarFiltros() {
    let f = padrao();
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (salvos) f = { ...f, ...salvos };
    } catch (e) { /* armazenamento indisponível */ }
    const q = new URLSearchParams(location.search);
    if (q.get("situacao") || q.get("eu") || q.get("projeto") || q.get("tarefa")) {
        f = { ...padrao(), inicio: "" };
        if (/^[LAR]$/.test(q.get("situacao") || "")) f.situacao = q.get("situacao");
        if (q.get("eu") === "1") { f.colaborador_id = ctx.eu; f.colaborador_texto = `${ctx.eu} - Você`; }
        if (Number(q.get("projeto")) > 0) { f.projeto_id = Number(q.get("projeto")); f.projeto_texto = q.get("projeto_nome") || `Projeto ${q.get("projeto")}`; }
        if (Number(q.get("tarefa")) > 0) f.texto = `${Number(q.get("tarefa"))}`;
        try { sessionStorage.removeItem(CHAVE_AVANCADO); } catch (e) { /* armazenamento indisponível */ }
        history.replaceState(null, "", location.pathname);
    }
    aplicarFiltros(f);
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.inicio || f.fim) partes.push(`${f.inicio ? f.inicio.split("-").reverse().join("/") : "…"} a ${f.fim ? f.fim.split("-").reverse().join("/") : "hoje"}`);
    if (f.projeto_id) partes.push($("#filtro_projeto_texto").val());
    if (f.colaborador_id) partes.push($("#filtro_colaborador_texto").val());
    partes.push(f.situacao ? NOMES_SITUACAO[f.situacao] : "todas as situações");
    if (f.faturavel) partes.push(f.faturavel === "S" ? "faturáveis" : "não faturáveis");
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");
    $("#resumo_filtros").text(`${total.toLocaleString("pt-BR")} ${total === 1 ? "lançamento" : "lançamentos"} · ${partes.join(" · ")}`);
}

function desenharTotais(resp) {
    const t = resp.totais || {};
    const caixa = (rotulo, valor, extra = "", classe = "") => `<div class="horas-total ${classe}"><span>${rotulo}</span><b>${valor}</b>${extra ? `<small>${extra}</small>` : ""}</div>`;
    const custo = t.custo !== undefined
        ? caixa("Custo da mão de obra", moeda(t.custo), Number(t.minutos_sem_custo) ? `${minutosTexto(t.minutos_sem_custo)} sem custo/hora` : "")
        : `<button type="button" class="horas-total horas-total-bloqueado" id="btnCustoBloqueado" title="Exige a permissão Ver custo (1046.04)"><span>Custo da mão de obra</span><b><i class="fas fa-lock mr-1"></i>restrito</b></button>`;
    $("#totais_horas").html([
        caixa("Horas", minutosTexto(t.minutos), "sem as rejeitadas", "horas-total-principal"),
        resp.aprovacao ? caixa("Aguardando aprovação", minutosTexto(t.lancados), "", Number(t.lancados) ? "horas-total-alerta" : "") : caixa("Lançadas", minutosTexto(t.lancados)),
        caixa("Aprovadas", minutosTexto(t.aprovados)),
        caixa("Rejeitadas", minutosTexto(t.rejeitados), "", Number(t.rejeitados) ? "horas-total-alerta" : ""),
        caixa("Faturáveis", minutosTexto(t.faturaveis)),
        custo,
    ].join(""));
}

// ------------------------------------------------------------------------------------------------
// Períodos
// ------------------------------------------------------------------------------------------------

async function abrirPeriodos(aoMudar) {
    const r = await api_get("/projeto_apontamento/periodos").catch(() => null);
    if (!r || !Array.isArray(r.data)) return toastr["error"]("Não foi possível carregar os períodos.");
    const mesBr = (m) => {
        const t = new Date(`${m}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
        return t.charAt(0).toUpperCase() + t.slice(1);
    };
    const linhas = r.data.map((p) => `
        <tr>
            <td>${mesBr(p.mes)}</td>
            <td class="text-right grid-numero">${minutosTexto(p.minutos)}</td>
            <td class="text-right grid-numero">${p.quantidade}</td>
            <td>${p.fechado ? `<span class="badge badge-dark"><i class="fas fa-lock mr-1"></i>Fechado</span><div class="grid-subtitulo">${escapar(p.fechado_por || "")} · ${escapar(String(p.data_fechamento || "").split(" ")[0].split("-").reverse().join("/"))}</div>`
                : `<span class="badge badge-light border">Aberto</span>${p.aguardando_aprovacao ? `<div class="grid-subtitulo text-warning">${p.aguardando_aprovacao} aguardando aprovação</div>` : ""}`}</td>
            <td class="text-right">${p.fechado
                ? `<button type="button" class="btn btn-sm btn-outline-secondary" data-periodo="reabrir" data-mes="${p.mes}"><i class="fas fa-lock-open mr-1"></i>Reabrir</button>`
                : p.mes <= hojeIso().slice(0, 7) ? `<button type="button" class="btn btn-sm btn-outline-primary" data-periodo="fechar" data-mes="${p.mes}"><i class="fas fa-lock mr-1"></i>Fechar</button>` : ""}</td>
        </tr>`).join("");
    await Swal.fire({
        title: "Períodos do apontamento",
        width: 760,
        html: `<p class="text-left small text-muted">Mês fechado não aceita lançar, alterar, excluir nem aprovar horas. ${r.aprovacao ? "Com a aprovação ligada, o mês só fecha sem horas aguardando aprovação." : ""} Fechar e reabrir exigem a permissão Reabrir período (1046.05).</p>
            <div class="table-responsive"><table class="table table-sm text-left mb-0"><thead><tr><th>Mês</th><th class="text-right">Horas</th><th class="text-right">Lançamentos</th><th>Situação</th><th></th></tr></thead><tbody>${linhas}</tbody></table></div>`,
        showConfirmButton: false,
        showCloseButton: true,
        didOpen: (popup) => {
            $(popup).on("click", "[data-periodo]", async function () {
                if (!r.pode_fechar) return avisoPermissao("reabrir", "Fechar e reabrir meses exige a permissão Reabrir período (1046.05).");
                const fechar = $(this).data("periodo") === "fechar";
                const mes = String($(this).data("mes"));
                const resp = fechar
                    ? await api_requisicao("POST", "/projeto_apontamento/periodos", { mes })
                    : await api_requisicao("DELETE", `/projeto_apontamento/periodos/${mes}`);
                if (!resp.ok) return avisarErroApi(resp, `Não foi possível ${fechar ? "fechar" : "reabrir"} o mês`);
                toastr["success"](resp.mensagem || "Período gravado.");
                aoMudar();
                abrirPeriodos(aoMudar);
            });
        },
    });
}

$(async function () {
    ctx = await carregarContexto();
    restaurarFiltros();
    let tabela = null;
    let ordenacao = {};
    let linhas = new Map();
    const recarregar = () => {
        guardarFiltros();
        if (tabela) tabela.ajax.reload(null, false);
    };

    filtroAvancado = criarFiltroAvancado({
        tela: TELA,
        catalogo: "/projeto_apontamento/filtros",
        nomeSingular: "lançamento",
        nomePlural: "lançamentos",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/projeto_apontamento/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((x) => (x && x.total !== undefined ? Number(x.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid(TELA)]);

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray() : []);
    const atualizarLote = () => {
        const qtd = selecionados().length;
        $("#qtd_selecionados").text(qtd ? `${qtd} ${qtd === 1 ? "lançamento selecionado" : "lançamentos selecionados"}` : "Marque os lançamentos para aprovar, rejeitar ou remover vários de uma vez.");
        const p = ctx.permissoes || {};
        if (p.aprovar) $("#btnAprovar, #btnRejeitar, #btnVoltar").prop("disabled", !qtd);
        if (p.proprias || p.outros) $("#btnRemover").prop("disabled", !qtd);
        [["#btnAprovar", "Aprovar"], ["#btnRejeitar", "Rejeitar"], ["#btnRemover", "Remover"]].forEach(([id, t]) => {
            $(id).contents().last()[0].textContent = ` ${t}${qtd ? ` (${qtd})` : ""}`;
        });
    };

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao, linhas } = criarListagem({
            getFiltros: lerFiltros,
            aoCarregar: (total, resp) => { descreverFiltros(total); desenharTotais(resp); },
            colunas: colunasEscolhidas(colunasGrid),
        }));
        tabela.on("select deselect draw", () => setTimeout(atualizarLote));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: TELA, estado: colunasGrid, aoAplicar: montarGrid }));
    $("#grid-lista").on("change", "#datatable-horas input[type=checkbox]", () => setTimeout(atualizarLote));

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_inicio, #filtro_fim, #filtro_situacao, #filtro_faturavel").on("change", recarregar);

    $("#btnBuscarProjeto, #filtro_projeto_texto").on("click", () => abrirBusca({
        ...configBuscaProjeto({ titulo: "Projeto das horas" }),
        params: {},
        aoSelecionar: (r) => { definirBusca("projeto", r.id_projeto, textoProjeto(r)); recarregar(); },
        aoLimpar: () => { definirBusca("projeto", "", ""); recarregar(); },
        temValor: () => !!$("#filtro_projeto").val(),
    }));
    $("#btnLimparProjeto").on("click", () => { definirBusca("projeto", "", ""); recarregar(); });
    $("#btnBuscarColaborador, #filtro_colaborador_texto").on("click", () => abrirBusca({
        ...configBuscaColaborador({ titulo: "Colaborador das horas", params: {} }),
        aoSelecionar: (r) => { definirBusca("colaborador", r.codigo, textoColaborador(r)); recarregar(); },
        aoLimpar: () => { definirBusca("colaborador", "", ""); recarregar(); },
        temValor: () => !!$("#filtro_colaborador").val(),
    }));
    $("#btnLimparColaborador").on("click", () => { definirBusca("colaborador", "", ""); recarregar(); });

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(padrao());
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Lançamento: novo, e clique na linha (fora da caixa de seleção) ou no botão
    const aposGravar = () => tabela.ajax.reload(null, false);
    $("#btnLancar:not([data-sem-permissao])").on("click", () => abrirLancamento({ aoGravar: aposGravar }));
    $("#grid-lista").on("click", "#datatable-horas tbody tr", function (e) {
        if ($(e.target).closest("td:first-child, .dtr-control").length && !$(e.target).closest(".btn-abrir-hora").length) return;
        const codigo = $(this).attr("data-codigo") || $(e.target).closest("[data-codigo]").data("codigo");
        if (codigo) abrirLancamento({ id: codigo, aoGravar: aposGravar });
    });
    $(document).on("click", "#btnCustoBloqueado", () => avisoPermissao("custo", "Ver o custo das horas exige a permissão Ver custo (1046.04)."));

    // Ações em lote (tudo ou nada; a API lista o que impede)
    const emLote = async (acao) => {
        const ids = selecionados();
        if (!ids.length) return;
        let motivo = "";
        if (acao === "rejeitar") {
            const r = await Swal.fire({
                title: `Rejeitar ${ids.length} ${ids.length === 1 ? "lançamento" : "lançamentos"}`, input: "textarea", inputLabel: "Motivo (vai no aviso para o colaborador)",
                inputAttributes: { maxlength: 500 }, showCancelButton: true, confirmButtonText: "Rejeitar", cancelButtonText: "Voltar",
                inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo da rejeição." : undefined),
            });
            if (!r.isConfirmed) return;
            motivo = r.value.trim();
        }
        const resp = await api_requisicao("POST", "/projeto_apontamento/aprovacao", { ids: ids.map(Number), acao, motivo });
        if (!resp.ok) return avisarErroApi(resp, "Nenhum lançamento foi alterado");
        toastr["success"](resp.mensagem || "Pronto.");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    };
    $("#btnAprovar:not([data-sem-permissao])").on("click", () => emLote("aprovar"));
    $("#btnRejeitar:not([data-sem-permissao])").on("click", () => emLote("rejeitar"));
    $("#btnVoltar:not([data-sem-permissao])").on("click", () => emLote("voltar"));
    $("#btnRemover:not([data-sem-permissao])").on("click", async () => {
        const ids = selecionados();
        if (!ids.length) return;
        const ok = await Swal.fire({ icon: "question", title: `Remover ${ids.length} ${ids.length === 1 ? "lançamento" : "lançamentos"}?`, text: "Se algum não puder ser removido (aprovado, de mês fechado ou de outra pessoa), nenhum é removido.", showCancelButton: true, confirmButtonText: "Remover", cancelButtonText: "Voltar", confirmButtonColor: "#dc3545" });
        if (!ok.isConfirmed) return;
        const resp = await api_requisicao("DELETE", `/projeto_apontamento/${ids.join(",")}`);
        if (!resp.ok) return avisarErroApi(resp, "Nenhum lançamento foi removido");
        toastr["success"](resp.mensagem || "Removidos.");
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
    });

    $("#btnPeriodos").on("click", () => abrirPeriodos(() => tabela.ajax.reload(null, false)));

    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const filtros = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        if (filtros.projeto_id) extras.projeto_nome = $("#filtro_projeto_texto").val();
        if (filtros.colaborador_id) extras.colaborador_nome = $("#filtro_colaborador_texto").val();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "data", direcao });
        abrirExportacao({ url: `${window.base_url || ""}/project/timesheet/exportar/${formato}?${params}`, formato, tabela, titulo: "Apontamento de horas" });
    });

    $("#filtro_texto").trigger("focus");
});
