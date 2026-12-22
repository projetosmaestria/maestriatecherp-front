import { criarListagem, registros, COLUNAS_PADRAO } from "./utils/listagem.js";
import { criarPrevia } from "./utils/detalhe.js";
import { ligarAcoes } from "./utils/acoes.js";
import { carregarEstado, buscarNaReceita, criarAcompanhamento, abrirHistorico, apisDe, NOME_API } from "./utils/buscas.js";
import { api_get } from "../../helpers/api/get.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { ligarPreviaGrid } from "../../helpers/painel_detalhe.js";
import { avisoPermissao } from "../../helpers/permissao.js";
import { escapar, dataBr, moeda, base } from "../../helpers/acoes_registro.js";
import { avisarContratoCbs } from "../../helpers/cbs_licenca.js";

/*
 * Contábil e Escrita > Pagamentos de CBS. Um registro por número de DARF, segundo a Receita: o que a empresa pagou
 * (saldo do período), o que os clientes recolheram sobre as nossas notas e o que a empresa recolheu como compradora.
 * A grid começa nas "Pendentes" (tudo menos Conciliado e Recolhido por cliente).
 */

const CHAVE_FILTROS = "pagamentos_cbs_filtros";
const CHAVE_AVANCADO = "pagamentos_cbs_filtro_avancado";
const dois = (n) => String(n).padStart(2, "0");
const PADRAO = { texto: "", origem: "", de: "", ate: "", situacao: "PENDENTES", empresa: "" };
const CAMPOS = Object.keys(PADRAO);

let filtroAvancado = null;
let estado = { empresas: [], bases: [] };
let totais = null;

const lerFiltrosRapidos = () => Object.fromEntries(CAMPOS.map((c) => [c, String($(`#filtro_${c}`).val() ?? "").trim()]));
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
const aplicarFiltros = (f) => CAMPOS.forEach((c) => $(`#filtro_${c}`).val(f[c] ?? PADRAO[c]));

function descricaoFiltros() {
    const f = lerFiltrosRapidos();
    const periodo = f.de && f.ate ? `Arrecadação de ${dataBr(f.de)} até ${dataBr(f.ate)}` : f.de ? `Arrecadação a partir de ${dataBr(f.de)}` : f.ate ? `Arrecadação até ${dataBr(f.ate)}` : "";
    return [
        f.origem && `Origem: ${$("#filtro_origem option:selected").text()}`, periodo, f.empresa && `Empresa: ${$("#filtro_empresa option:selected").text()}`,
        `Situação: ${$("#filtro_situacao option:selected").text()}`, f.texto && `Busca: "${f.texto}"`,
    ].filter(Boolean).join(" · ");
}

const pagamentos = (n) => `${Number(n || 0).toLocaleString("pt-BR")} pagamento${Number(n) === 1 ? "" : "s"}`;

function desenharIndicadores() {
    const t = totais || {};
    const s = t.situacoes || {};
    const situacao = $("#filtro_situacao").val();
    const cartao = (rotulo, valor, detalhe, filtro) => `<button type="button" class="indicador${situacao === filtro ? " ativo" : ""}" data-situacao="${filtro}" aria-pressed="${situacao === filtro}"><span class="indicador-rotulo">${rotulo}</span><span class="indicador-valor">${valor}</span><span class="indicador-detalhe">${detalhe}</span></button>`;
    const de = (k) => s[k] || { quantidade: 0, total: 0 };
    const origens = t.por_origem || {};
    const detalheArrecadado = ["PAGO_PELA_EMPRESA", "RECOLHIDO_POR_CLIENTE", "RECOLHIDO_PELA_EMPRESA"].filter((k) => origens[k] && origens[k].quantidade)
        .map((k) => `${{ PAGO_PELA_EMPRESA: "empresa", RECOLHIDO_POR_CLIENTE: "clientes", RECOLHIDO_PELA_EMPRESA: "compras" }[k]} ${moeda(origens[k].total)}`).join(" · ") || "Segundo a Receita";
    $("#indicadores").html([
        cartao("Arrecadado", totais ? moeda(t.arrecadado) : "—", detalheArrecadado, ""),
        cartao("Pendentes", totais ? Number(t.pendentes || 0).toLocaleString("pt-BR") : "—", "Tudo menos conciliado e recolhido por cliente", "PENDENTES"),
        cartao("Título em aberto", totais ? Number(de("TITULO_EM_ABERTO").quantidade).toLocaleString("pt-BR") : "—", totais ? `${moeda(de("TITULO_EM_ABERTO").total)} pagos na Receita` : "Pago na Receita, título sem baixa", "TITULO_EM_ABERTO"),
        cartao("Sem DARF no Maestria ERP", totais ? Number(de("SEM_DARF_NO_SAX").quantidade).toLocaleString("pt-BR") : "—", totais ? `${moeda(de("SEM_DARF_NO_SAX").total)} · ${Number(de("A_CONFERIR").quantidade).toLocaleString("pt-BR")} a conferir` : "Ligue a um título ou DARF", "SEM_DARF_NO_SAX"),
    ].join(""));
}

function desenharAvisos() {
    const avisos = [];
    const info = (html, classe = "alert-light border") => avisos.push(`<div class="alert ${classe} mb-2">${html}</div>`);
    const nome = (b) => (estado.bases.length > 1 ? ` (${escapar(b.nome)})` : "");
    estado.bases.forEach((b) => {
        if (!b.possui_credencial) { info(`<i class="fas fa-key mr-1"></i>Falta a credencial da Receita${nome(b)}. Ela é a mesma dos créditos de CBS/IBS.`); return; }
        apisDe(b).forEach((a) => {
            const qual = NOME_API[a.api] || "pagamentos";
            if (a.aberta) info(`<i class="fas fa-hourglass-half mr-1"></i>A Receita está preparando os ${qual}${nome(b)}. A tela atualiza quando o arquivo chegar.`);
            else if (a.falha) info(`<i class="fas fa-exclamation-triangle mr-1"></i>A última busca de ${qual} na Receita falhou${nome(b)}: ${escapar(a.falha.mensagem || "motivo não informado")}`, "alert-warning");
            else if (a.lacuna) info(`<i class="fas fa-exclamation-triangle mr-1"></i>A última busca de ${qual} na Receita tem ${a.ultima && a.ultima.dias ? `${a.ultima.dias} dias` : "mais de 6 dias"}${nome(b)}. A Receita entrega só os últimos 8 dias de mudanças: busque de novo.`, "alert-warning");
            else if (!a.ultima) info(`<i class="fas fa-info-circle mr-1"></i>Ainda não houve busca de ${qual} na Receita${nome(b)}. Use "Buscar na Receita".`);
        });
        if (b.ambiente && b.ambiente !== "PRODUCAO" && apisDe(b).some((a) => a.ultima)) info(`<i class="fas fa-flask mr-1"></i>Os pagamentos${nome(b)} vêm do ambiente de testes da Receita.`, "alert-warning");
    });
    $("#avisos_tela").html(avisos.join(""));
}

$(async function () {
    avisarContratoCbs();
    let tabela = null;
    let ordenacao = {};
    const recarregar = () => { guardarFiltros(); if (tabela) tabela.ajax.reload(); };

    const salvo = { ...PADRAO, ...(lerSalvo(CHAVE_FILTROS) || {}) };
    aplicarFiltros({ ...salvo, empresa: "" });
    filtroAvancado = criarFiltroAvancado({
        tela: "pagamento_cbs", catalogo: "/pagamento_cbs/filtros", nomeSingular: "pagamento", nomePlural: "pagamentos",
        painel: "#painel_filtro_avancado", botao: "#btnFiltroAvancado", menuSalvos: "#menu_filtros_salvos", etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/pagamento_cbs", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 }).then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid, inicial] = await Promise.all([filtroAvancado.restaurar(lerSalvo(CHAVE_AVANCADO)), carregarColunasGrid("pagamento_cbs"), carregarEstado()]);
    // Sem o catálogo da API (banco sem o script), a grid usa as colunas padrão locais
    if (!colunasGrid.colunas.length) {
        colunasGrid.colunas = COLUNAS_PADRAO;
        colunasGrid.padrao = COLUNAS_PADRAO.map((c) => c.coluna);
        colunasGrid.atuais = colunasGrid.padrao;
    }
    estado = inicial;
    estado.empresas.forEach((e) => $("#filtro_empresa").append(`<option value="${e.filial}">${escapar(`${dois(e.filial)} - ${e.nome}`)}</option>`));
    $("#filtro_empresa").val(salvo.empresa || "");
    desenharAvisos();
    desenharIndicadores();

    const montarGrid = () => {
        if (tabela) tabela.destroy();
        ({ tabela, ordenacao } = criarListagem({
            getFiltros: lerFiltros, colunas: colunasEscolhidas(colunasGrid),
            aoCarregar: (total, t) => {
                if (t) totais = t;
                desenharIndicadores();
                $("#resumo_filtros").html(`${pagamentos(total)}<span class="text-muted"> · ${escapar(descricaoFiltros())}</span>`);
            },
        }));
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "pagamento_cbs", estado: colunasGrid, aoAplicar: montarGrid }));

    const previa = criarPrevia();
    ligarPreviaGrid({
        painel: previa, container: "#grid-lista", grid: "#datatable-pagamentos", tabela: () => tabela,
        abrir: (id) => {
            // Duplo clique / Enter: o título ligado (com a permissão) ou a prévia
            const r = registros.get(String(id));
            if (r && r.pagar_id && !avisoPermissao("titulo_pagar")) window.open(`${base()}/financial/payments/view/${encodeURIComponent(r.pagar_id)}`, "_blank", "noopener");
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

    const acompanhar = criarAcompanhamento(async (r) => {
        if (r.situacao === "CONCLUIDA") toastr["success"]("Os pagamentos da Receita foram atualizados.");
        else toastr["warning"](r.mensagem || "A Receita não conseguiu preparar o arquivo.");
        await atualizarEstado();
        tabela.ajax.reload(null, false);
    });
    async function atualizarEstado() { estado = await carregarEstado(); desenharAvisos(); acompanhar(estado); }
    acompanhar(estado);

    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 350); });
    $("#filtro_situacao").on("change", () => { recarregar(); desenharIndicadores(); });
    $("#filtro_origem, #filtro_empresa, #filtro_de, #filtro_ate").on("change", recarregar);
    $("#indicadores").on("click", "[data-situacao]", function (e) {
        e.preventDefault();
        const s = String($(this).data("situacao"));
        $("#filtro_situacao").val($("#filtro_situacao").val() === s && s ? "" : s).trigger("change");
    });
    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        desenharIndicadores();
        $("#filtro_texto").trigger("focus");
    });
    $("#btnBuscas").on("click", abrirHistorico);
    $("#btnBuscarReceita").on("click", async (e) => { if (!$(e.currentTarget).is("[data-sem-permissao]") && await buscarNaReceita(estado)) atualizarEstado(); });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [1, "desc"];
        const f = lerFiltros();
        const extras = { colunas: colunasGrid.atuais.join(","), descricao_filtros: descricaoFiltros() };
        if (f.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...f, ...extras, ordem: ordenacao[coluna] || "arrecadacao", direcao });
        abrirExportacao({ url: `${base()}/accounting/cbs_payments/exportar/${formato}?${params}`, formato, tabela, titulo: "Pagamentos de CBS" });
    });
    $("#filtro_texto").trigger("focus");
});
