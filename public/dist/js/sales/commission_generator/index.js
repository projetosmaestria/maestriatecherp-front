import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { simularEGerar, moeda } from "./utils/simulacao.js";

/*
 * Vendas > Comissões > Gerador de comissões (sales/commission_generator; desktop GeradorComissao.pas e
 * GeradorComisOrca.pas, permissão 344). Dois modos:
 *   Faturamentos  grid de GET /comissao_gerador (faturamentos do período pela data de saída que geram comissão);
 *   Pedidos       grid de GET /comissao_gerador/pedidos (pedidos pela data de baixa), só quando a comissão é calculada sobre
 *                 o pedido (parâmetro "Comissão calculada sobre"): é o modo inicial e, nele, o modo Faturamentos traz só as
 *                 notas sem pedido e as devoluções (decisão 1 de api/docs/comissoes/levantamento_pedido.md).
 * "Simular" e "Gerar comissões" agem sobre os marcados ou, sem marcação, sobre todos os filtrados; os dois passam pela
 * simulação (utils/simulacao.js) antes de gravar. A API confere a 344.01 e as empresas liberadas.
 */

const CHAVE_FILTROS = "gerador_comissoes_filtros";
const $tela = () => $(".tela");
const linhas = new Map();
let total = 0;
let devolucoes = 0;
let ultimoPedido = 0; // a resposta de uma consulta mais antiga que chega depois não muda os totais nem o resumo
let sobrePedido = false;
let tabela = null;

const modo = () => (sobrePedido && $("#filtro_modo").val() === "pedidos" ? "pedidos" : "faturamentos");
const porPedido = () => modo() === "pedidos";
const nomeItem = (q) => (porPedido() ? (q === 1 ? "pedido" : "pedidos") : (q === 1 ? "faturamento" : "faturamentos"));

function padroes() {
    const hoje = String($tela().data("hoje") || new Date().toISOString().slice(0, 10));
    return { modo: "pedidos", texto: "", data_inicial: `${hoje.slice(0, 8)}01`, data_final: hoje, vendedor: "", vendedor_texto: "", filial: "", comissao: "" };
}

function lerFiltrosTela() {
    return {
        texto: $("#filtro_texto").val().trim(),
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        vendedor: $("#filtro_vendedor").val() || "",
        filial: $("#filtro_filial").val() || "",
        comissao: $("#filtro_comissao").val() || "",
    };
}
const lerFiltros = () => Object.fromEntries(Object.entries(lerFiltrosTela()).filter(([, v]) => v !== ""));

function aplicarFiltros(f) {
    const p = { ...padroes(), ...(f || {}) };
    $("#filtro_modo").val(p.modo === "faturamentos" ? "faturamentos" : "pedidos").trigger("change.segmentos");
    $("#filtro_texto").val(p.texto);
    $("#filtro_data_inicial").val(p.data_inicial);
    $("#filtro_data_final").val(p.data_final);
    $("#filtro_vendedor").val(p.vendedor);
    $("#filtro_vendedor_texto").val(p.vendedor ? p.vendedor_texto : "");
    ["filial", "comissao"].forEach((c) => {
        $(`#filtro_${c}`).val(p[c]);
        if ($(`#filtro_${c}`).val() === null) $(`#filtro_${c}`).val("");
    });
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosTela(), modo: $("#filtro_modo").val(), vendedor_texto: $("#filtro_vendedor_texto").val() }));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSessao = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/** Período obrigatório e de no máximo um ano (a API devolve 422 também). Devolve o problema ou "". */
function problemaPeriodo() {
    const f = lerFiltrosTela();
    if (!f.data_inicial || !f.data_final) return `Informe o período (data de ${porPedido() ? "baixa do pedido" : "saída"} inicial e final).`;
    if (f.data_inicial > f.data_final) return "A data inicial é depois da final.";
    if ((Date.parse(f.data_final) - Date.parse(f.data_inicial)) / 86400000 > 366) return "O período pode ter no máximo um ano: divida em partes.";
    return "";
}

const dataBr = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
const textoOpcao = (campo) => $(`#filtro_${campo} option:selected`).text();

export function situacao(r) {
    if (r.cancelada === "S") return { texto: "Cancelada", classe: "badge-secondary" };
    if (!Number(r.qtde_vendedores)) return { texto: "Sem vendedor", classe: "badge-warning" };
    if (Number(r.pagas) > 0) return { texto: "Comissão paga", classe: "badge-secondary" };
    const tem = r.pedido !== undefined ? Number(r.comissao) !== 0 : Number(r.comissoes) > 0;
    return tem ? { texto: "Com comissão", classe: "badge-success" } : { texto: "Sem comissão", classe: "badge-light" };
}

function descreverFiltros() {
    const f = lerFiltrosTela();
    const partes = [];
    if (f.data_inicial || f.data_final) partes.push(`${porPedido() ? "baixa" : "saída"} ${dataBr(f.data_inicial) || "…"} a ${dataBr(f.data_final) || "…"}`);
    if (f.vendedor) partes.push($("#filtro_vendedor_texto").val().replace(/^\d+ - /, ""));
    if (f.filial) partes.push(textoOpcao("filial"));
    if (f.comissao) partes.push(textoOpcao("comissao").toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    if (sobrePedido && !porPedido()) partes.push("só notas sem pedido e devoluções");
    const qtd = `${total.toLocaleString("pt-BR")} ${nomeItem(total)}`;
    $("#resumo_filtros").text(partes.length ? `${qtd} · ${partes.join(" · ")}` : qtd);
}

const indicador = (icone, rotulo, valor, detalhe = "") => `
    <div class="indicador">
        <div class="indicador-rotulo"><i class="fas ${icone}" aria-hidden="true"></i>${rotulo}</div>
        <div class="indicador-valor">${valor}</div>
        <div class="indicador-detalhe">${detalhe || "&nbsp;"}</div>
    </div>`;

function desenharTotais(resposta) {
    if (!resposta || !resposta.totais) return $("#totais_filtrados").html("");
    const t = resposta.totais;
    const p = resposta.parametros || {};
    const calculo = `comissão ${p.tipo === "P" ? "por parcela" : "por faturamento"}${p.faixa ? " com faixa de valores" : ""} · ${Number(p.regras || 0)} regra(s)`;
    const doVendedor = $("#filtro_vendedor").val() ? "só do vendedor escolhido" : "";
    $("#totais_filtrados").html((porPedido() ? [
        indicador("fa-clipboard-list", "Pedidos", Number(t.quantidade || 0).toLocaleString("pt-BR"), calculo),
        indicador("fa-receipt", "Total dos pedidos", `R$ ${moeda(t.total)}`, devolucoes ? `+ ${devolucoes.toLocaleString("pt-BR")} devolução(ões) no período` : ""),
        indicador("fa-hand-holding-usd", "Comissão dos itens", `R$ ${moeda(t.comissao)}`, doVendedor || "gravada nos pedidos"),
        indicador("fa-file-invoice-dollar", "Comissão a pagar", `R$ ${moeda(t.comissao_notas)}`, "gravada nas notas dos pedidos"),
    ] : [
        indicador("fa-file-invoice", "Faturamentos", Number(t.quantidade || 0).toLocaleString("pt-BR"), calculo),
        indicador("fa-receipt", "Total das notas", `R$ ${moeda(t.total_nf)}`, "devoluções descontadas"),
        indicador("fa-hand-holding-usd", "Comissão gravada", `R$ ${moeda(t.comissao)}`, doVendedor),
        indicador("fa-check-double", "Já paga", `R$ ${moeda(t.paga)}`, "não muda ao gerar"),
    ]).join(""));
    const avisos = resposta.avisos || [];
    $("#aviso_gerador").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
    return undefined;
}

// Colunas de cada modo: [título, classe, ordenação na API]
const COLUNAS = {
    faturamentos: [["Faturamento", "", "faturamento"], ["Saída", "", "saida"], ["Cliente", "", "cliente"], ["Vendedores", "", null],
        ["Total da nota", "text-right", "total_nf"], ["Comissão gravada", "text-right", "comissao"], ["Situação", "", null]],
    pedidos: [["Pedido", "", "pedido"], ["Baixa", "", "baixa"], ["Cliente", "", "cliente"], ["Vendedores", "", null], ["Notas", "", null],
        ["Comissão dos itens", "text-right", "comissao"], ["Comissão a pagar", "text-right", null], ["Situação", "", null]],
};
const ordenacao = (coluna) => { const c = COLUNAS[modo()][coluna - 1]; return c ? c[2] : null; };

function htmlTabela() {
    return `<table id="datatable-gerador" class="table grid-padrao w-100">
        <thead><tr><th></th>${COLUNAS[modo()].map(([t, cl]) => `<th class="${cl}">${t}</th>`).join("")}</tr></thead>
    </table>`;
}

function linhaFaturamento(r) {
    const s = situacao(r);
    const sub = [r.empresa, r.transacao].filter(Boolean).map(escapar).join(" · ");
    const nome = r.cliente_nome || r.cliente_fantasia || (r.cli_for === "F" ? `Fornecedor ${r.cliente}` : `Cliente ${r.cliente}`);
    return [
        r.codigo,
        `<div class="grid-titulo grid-numero">${escapar(`${r.serie || ""} ${r.numero_nf || ""}`.trim())}${r.devolucao ? ' <span class="badge badge-warning">Devolução</span>' : ""}</div><div class="grid-subtitulo">${sub}</div>`,
        `<span class="text-nowrap">${dataBr(r.saida)}</span>`,
        `<div class="grid-titulo">${escapar(nome)}</div><div class="grid-subtitulo grid-numero">${escapar(r.cliente || "")}</div>`,
        r.vendedores ? escapar(r.vendedores) : '<span class="text-muted">Nenhum</span>',
        `<span class="grid-numero">${moeda(r.total_nf)}</span>`,
        `<span class="grid-numero">${moeda(r.comissao)}</span>${r.comissoes ? `<div class="grid-subtitulo">${r.comissoes} lançamento(s)</div>` : ""}`,
        `<span class="badge ${s.classe}">${s.texto}</span>`,
    ];
}

function linhaPedido(r) {
    const s = situacao(r);
    const sub = [r.empresa, r.situacao_texto].filter(Boolean).map(escapar).join(" · ");
    const nome = r.cliente_nome || r.cliente_fantasia || `Cliente ${r.cliente}`;
    return [
        r.codigo,
        `<div class="grid-titulo grid-numero">${escapar(r.pedido)}</div><div class="grid-subtitulo">${sub}</div>`,
        `<span class="text-nowrap">${dataBr(r.baixa)}</span>`,
        `<div class="grid-titulo">${escapar(nome)}</div><div class="grid-subtitulo grid-numero">${escapar(r.cliente || "")}</div>`,
        r.vendedores ? escapar(r.vendedores) : '<span class="text-muted">Nenhum</span>',
        r.notas ? `<span class="grid-numero">${escapar(r.notas)}</span>` : '<span class="text-muted">Sem nota</span>',
        `<span class="grid-numero">${moeda(r.comissao)}</span><div class="grid-subtitulo">pedido ${moeda(r.total)}</div>`,
        `<span class="grid-numero">${moeda(r.comissao_notas)}</span>`,
        `<span class="badge ${s.classe}">${s.texto}</span>`,
    ];
}

/** Textos que mudam com o modo (rótulo da data, busca, subtítulo). */
function ajustarModo() {
    const pedido = porPedido();
    $("#rotulo_data_inicial").text(pedido ? "Baixa de" : "Saída de");
    $("#filtro_texto").attr("placeholder", pedido ? "Nº do pedido, código ou nome do cliente" : "Nº do faturamento, código ou nome do cliente");
    $("#subtitulo_gerador").text(pedido
        ? "Calcula de novo a comissão dos itens dos pedidos pelas regras de hoje e leva às notas de cada pedido: confira a diferença antes de gravar"
        : sobrePedido
            ? "Faturamentos sem pedido e devoluções: a comissão das notas que vieram de pedido é recalculada no modo Pedidos"
            : "Calcula de novo as comissões dos faturamentos pelas regras de comissão de hoje: confira a diferença antes de gravar");
}

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/comissao_gerador/opcoes");
    if (!r.ok) {
        if (r.status === 403) avisarErroApi(r, "Gerador de comissões");
        return;
    }
    $("#filtro_filial").append((r.dados.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join(""));
    sobrePedido = !!(r.dados.parametros && r.dados.parametros.sobre_pedido);
    $("#grupo_modo").toggleClass("d-none", !sobrePedido);
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros(lerSessao());

    const selecionados = () => (tabela ? tabela.column(0).checkboxes.selected().toArray().map(String) : []);
    function atualizarSelecao() {
        const ids = selecionados();
        const sufixo = ids.length ? ` (${ids.length.toLocaleString("pt-BR")})` : total ? ` todos (${total.toLocaleString("pt-BR")})` : "";
        $(".rotulo-simular").text(`Simular${sufixo}`);
        $(".rotulo-gerar").text(`Gerar comissões${sufixo}`);
        $("#btnSimular, #btnGerar").prop("disabled", !ids.length && !total && !devolucoes);
        if (!ids.length) {
            const extra = porPedido() && devolucoes ? ` e as <strong>${devolucoes.toLocaleString("pt-BR")} devolução(ões) do período</strong> (parâmetro "Buscar faturamentos de devolução")` : "";
            $("#resumo_selecionados").html(`Sem marcação, Simular e Gerar valem para <strong>todos os ${nomeItem(2)} filtrados</strong>${extra}. Marque na primeira coluna para escolher só alguns.`);
            return;
        }
        const lista = ids.map((c) => linhas.get(c)).filter(Boolean);
        const soma = (campo) => lista.reduce((s, r) => s + (Number(r[campo]) || 0), 0);
        const marcados = `<strong>${ids.length.toLocaleString("pt-BR")} ${ids.length === 1 ? "marcado" : "marcados"}</strong>`;
        $("#resumo_selecionados").html(porPedido()
            ? `${marcados} · total dos pedidos <strong>R$ ${moeda(soma("total"))}</strong> · comissão dos itens <strong>R$ ${moeda(soma("comissao"))}</strong>`
            : `${marcados} · total das notas <strong>R$ ${moeda(soma("total_nf"))}</strong> · comissão gravada <strong>R$ ${moeda(soma("comissao"))}</strong>`);
    }

    function montarTabela() {
        if (tabela) {
            tabela.destroy();
            tabela = null;
        }
        linhas.clear();
        total = 0;
        devolucoes = 0;
        ajustarModo();
        $("#grid-lista").html(htmlTabela());
        const pedido = porPedido();
        tabela = $("#datatable-gerador").DataTable({
            responsive: true,
            autoWidth: false,
            processing: true,
            serverSide: true,
            searching: false,
            pageLength: 50,
            lengthMenu: [[25, 50, 100, 200], [25, 50, 100, 200]],
            order: [[2, "asc"]],
            language: IDIOMA_DATATABLE,
            sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
            columnDefs: pedido ? [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
                { targets: 1, responsivePriority: 1 },
                { targets: 3, responsivePriority: 2 },
                { targets: [4, 5], orderable: false, responsivePriority: 7 },
                { targets: 6, className: "text-right", responsivePriority: 4 },
                { targets: 7, orderable: false, className: "text-right", responsivePriority: 5 },
                { targets: 8, orderable: false, responsivePriority: 6 },
            ] : [
                { targets: 0, orderable: false, checkboxes: { selectRow: true }, responsivePriority: 3 },
                { targets: 1, responsivePriority: 1 },
                { targets: 3, responsivePriority: 2 },
                { targets: 4, orderable: false, responsivePriority: 6 },
                { targets: [5, 6], className: "text-right", responsivePriority: 4 },
                { targets: 7, orderable: false, responsivePriority: 5 },
            ],
            select: { style: "multi", selector: "td:first-child" },
            ajax: async (data, callback) => {
                ultimoPedido = data.draw;
                const atrasada = () => data.draw !== ultimoPedido;
                const vazio = () => callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                const problema = problemaPeriodo();
                if (problema) {
                    total = 0;
                    devolucoes = 0;
                    vazio();
                    $("#totais_filtrados").html("");
                    $("#aviso_gerador").removeClass("d-none").text(problema);
                    descreverFiltros();
                    return;
                }
                const ordem = data.order && data.order[0];
                const params = { offset: data.start, limit: data.length, ...lerFiltros() };
                if (ordem && ordenacao(ordem.column)) params.ordem = JSON.stringify([{ campo: ordenacao(ordem.column), ordem: ordem.dir }]);
                const r = await api_requisicao("GET", `/comissao_gerador${pedido ? "/pedidos" : ""}?${new URLSearchParams(params)}`);
                if (atrasada()) return vazio();
                if (!r.ok) {
                    total = 0;
                    devolucoes = 0;
                    vazio();
                    desenharTotais(null);
                    descreverFiltros();
                    avisarErroApi(r, `Não foi possível carregar os ${nomeItem(2)}`);
                    return;
                }
                const lista = Array.isArray(r.dados.data) ? r.dados.data : [];
                lista.forEach((l) => linhas.set(String(l.codigo), l));
                total = Number(r.dados.total) || 0;
                devolucoes = pedido ? Number(r.dados.devolucoes) || 0 : 0;
                callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: lista.map(pedido ? linhaPedido : linhaFaturamento) });
                desenharTotais(r.dados);
                descreverFiltros();
                setTimeout(atualizarSelecao);
            },
        });
        tabela.on("select deselect draw", () => setTimeout(atualizarSelecao));
    }
    montarTabela();
    $("#grid-lista").on("change", "#datatable-gerador input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Trocar os filtros desmarca tudo: a marcação vale para o que o usuário está vendo
    const recarregar = () => {
        guardarFiltros();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_filial, #filtro_comissao").on("change", recarregar);
    $("#filtro_modo").on("change", () => { guardarFiltros(); montarTabela(); });
    $("#btnFiltroVendedor").on("click", () => {
        buscarColaborador({
            titulo: "Vendedor",
            params: {},
            aoSelecionar: (r) => { $("#filtro_vendedor").val(r.codigo); $("#filtro_vendedor_texto").val(textoColaborador(r)); recarregar(); },
            aoLimpar: () => { $("#filtro_vendedor").val(""); $("#filtro_vendedor_texto").val(""); recarregar(); },
            temValor: () => !!$("#filtro_vendedor").val(),
        });
    });
    $("#filtro_vendedor_texto").on("click", () => $("#btnFiltroVendedor").trigger("click"));
    $("#btnLimparFiltros").on("click", () => {
        const antes = modo();
        aplicarFiltros(null);
        if (modo() !== antes) {
            guardarFiltros();
            montarTabela();
        } else {
            recarregar();
        }
        $("#filtro_texto").trigger("focus");
    });

    // Simular e Gerar: marcados ou todos os filtrados; os dois mostram a simulação antes de gravar
    const executar = (comGravar) => {
        const problema = problemaPeriodo();
        if (problema) return Swal.fire({ icon: "warning", title: "Gerador de comissões", text: problema });
        const ids = selecionados();
        const f = lerFiltros();
        const pedido = porPedido();
        const selecao = ids.length ? (pedido ? { pedidos: ids } : { notas: ids }) : { filtros: f };
        return simularEGerar({
            selecao,
            modo: pedido ? "pedidos" : "",
            vendedor: f.vendedor || "",
            vendedorNome: $("#filtro_vendedor_texto").val().replace(/^\d+ - /, ""),
            titulo: comGravar ? "Gerar comissões: confira antes de gravar" : "Simulação das comissões",
            aoConcluir: () => { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); },
        });
    };
    $("#btnSimular").on("click", () => executar(false));
    $("#btnGerar").on("click", () => executar(true));

    // Exporta todos os registros dos filtros e da ordem da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const problema = problemaPeriodo();
        if (problema) return Swal.fire({ icon: "warning", title: "Exportar", text: problema });
        const formato = $(this).data("formato");
        const [coluna, direcao] = tabela.order()[0] || [2, "asc"];
        const filtros = lerFiltros();
        const nomes = {};
        if (filtros.vendedor) nomes.vendedor_nome = $("#filtro_vendedor_texto").val();
        if (filtros.filial) nomes.filial_nome = textoOpcao("filial");
        const pedido = porPedido();
        const params = new URLSearchParams({ ...filtros, ...nomes, modo: modo(), ordem: ordenacao(coluna) || (pedido ? "baixa" : "saida"), direcao });
        return abrirExportacao({ url: `${window.base_url || ""}/sales/commission_generator/exportar/${formato}?${params}`, formato, tabela, titulo: "Gerador de comissões" });
    });

    $("#filtro_texto").trigger("focus");
});
