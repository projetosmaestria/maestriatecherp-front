import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarColaborador, textoColaborador } from "../../helpers/buscas/colaborador.js";
import { escapar } from "../../helpers/acoes_registro.js";
import { simularEGerar, moeda } from "./utils/simulacao.js";

/*
 * Vendas > Comissões > Gerador de comissões (sales/commission_generator; desktop GeradorComissao.pas, permissão 344).
 * Grid server-side de GET /comissao_gerador (faturamentos do período pela data de saída que geram comissão, com a
 * comissão gravada hoje). "Simular" e "Gerar comissões" agem sobre os marcados ou, sem marcação, sobre todos os
 * filtrados; os dois passam pela simulação (utils/simulacao.js) antes de gravar. A API confere a 344.01 e as empresas.
 */

const CHAVE_FILTROS = "gerador_comissoes_filtros";
const $tela = () => $(".tela");
const linhas = new Map();
let total = 0;
let ultimoPedido = 0; // a resposta de uma consulta mais antiga que chega depois não muda os totais nem o resumo

function padroes() {
    const hoje = String($tela().data("hoje") || new Date().toISOString().slice(0, 10));
    return { texto: "", data_inicial: `${hoje.slice(0, 8)}01`, data_final: hoje, vendedor: "", vendedor_texto: "", filial: "", comissao: "" };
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
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltrosTela(), vendedor_texto: $("#filtro_vendedor_texto").val() }));
    } catch (e) { /* armazenamento indisponível */ }
}
const lerSessao = () => { try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; } };

/** Período obrigatório e de no máximo um ano (a API devolve 422 também). Devolve o problema ou "". */
function problemaPeriodo() {
    const f = lerFiltrosTela();
    if (!f.data_inicial || !f.data_final) return "Informe o período (data de saída inicial e final).";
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
    return Number(r.comissoes) > 0 ? { texto: "Com comissão", classe: "badge-success" } : { texto: "Sem comissão", classe: "badge-light" };
}

function descreverFiltros() {
    const f = lerFiltrosTela();
    const partes = [];
    if (f.data_inicial || f.data_final) partes.push(`saída ${dataBr(f.data_inicial) || "…"} a ${dataBr(f.data_final) || "…"}`);
    if (f.vendedor) partes.push($("#filtro_vendedor_texto").val().replace(/^\d+ - /, ""));
    if (f.filial) partes.push(textoOpcao("filial"));
    if (f.comissao) partes.push(textoOpcao("comissao").toLowerCase());
    if (f.texto) partes.push(`"${f.texto}"`);
    const qtd = `${total.toLocaleString("pt-BR")} ${total === 1 ? "faturamento" : "faturamentos"}`;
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
    $("#totais_filtrados").html([
        indicador("fa-file-invoice", "Faturamentos", Number(t.quantidade || 0).toLocaleString("pt-BR"),
            `comissão ${p.tipo === "P" ? "por parcela" : "por faturamento"}${p.faixa ? " com faixa de valores" : ""} · ${Number(p.regras || 0)} regra(s)`),
        indicador("fa-receipt", "Total das notas", `R$ ${moeda(t.total_nf)}`, "devoluções descontadas"),
        indicador("fa-hand-holding-usd", "Comissão gravada", `R$ ${moeda(t.comissao)}`, $("#filtro_vendedor").val() ? "só do vendedor escolhido" : ""),
        indicador("fa-check-double", "Já paga", `R$ ${moeda(t.paga)}`, "não muda ao gerar"),
    ].join(""));
    const avisos = resposta.avisos || [];
    $("#aviso_gerador").toggleClass("d-none", !avisos.length).html(avisos.map(escapar).join("<br>"));
    return undefined;
}

const ORDENACAO = { 1: "faturamento", 2: "saida", 3: "cliente", 5: "total_nf", 6: "comissao" };

function htmlTabela() {
    return `<table id="datatable-gerador" class="table grid-padrao w-100">
        <thead><tr><th></th><th>Faturamento</th><th>Saída</th><th>Cliente</th><th>Vendedores</th><th class="text-right">Total da nota</th><th class="text-right">Comissão gravada</th><th>Situação</th></tr></thead>
    </table>`;
}

function linhaGrid(r) {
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

async function carregarOpcoes() {
    const r = await api_requisicao("GET", "/comissao_gerador/opcoes");
    if (!r.ok) {
        if (r.status === 403) avisarErroApi(r, "Gerador de comissões");
        return;
    }
    $("#filtro_filial").append((r.dados.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join(""));
}

$(async function () {
    await carregarOpcoes();
    aplicarFiltros(lerSessao());
    $("#grid-lista").html(htmlTabela());

    const tabela = $("#datatable-gerador").DataTable({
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
        columnDefs: [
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
                vazio();
                $("#totais_filtrados").html("");
                $("#aviso_gerador").removeClass("d-none").text(problema);
                descreverFiltros();
                return;
            }
            const ordem = data.order && data.order[0];
            const params = { offset: data.start, limit: data.length, ...lerFiltros() };
            if (ordem && ORDENACAO[ordem.column]) params.ordem = JSON.stringify([{ campo: ORDENACAO[ordem.column], ordem: ordem.dir }]);
            const r = await api_requisicao("GET", `/comissao_gerador?${new URLSearchParams(params)}`);
            if (atrasada()) return vazio();
            if (!r.ok) {
                total = 0;
                vazio();
                desenharTotais(null);
                descreverFiltros();
                avisarErroApi(r, "Não foi possível carregar os faturamentos");
                return;
            }
            const lista = Array.isArray(r.dados.data) ? r.dados.data : [];
            lista.forEach((l) => linhas.set(String(l.codigo), l));
            total = Number(r.dados.total) || 0;
            callback({ draw: data.draw, recordsTotal: total, recordsFiltered: total, data: lista.map(linhaGrid) });
            desenharTotais(r.dados);
            descreverFiltros();
            setTimeout(atualizarSelecao);
        },
    });

    const selecionados = () => tabela.column(0).checkboxes.selected().toArray().map(String);
    function atualizarSelecao() {
        const ids = selecionados();
        const sufixo = ids.length ? ` (${ids.length.toLocaleString("pt-BR")})` : total ? ` todos (${total.toLocaleString("pt-BR")})` : "";
        $(".rotulo-simular").text(`Simular${sufixo}`);
        $(".rotulo-gerar").text(`Gerar comissões${sufixo}`);
        $("#btnSimular, #btnGerar").prop("disabled", !ids.length && !total);
        if (!ids.length) {
            $("#resumo_selecionados").html("Sem marcação, Simular e Gerar valem para <strong>todos os faturamentos filtrados</strong>. Marque na primeira coluna para escolher só alguns.");
            return;
        }
        const lista = ids.map((c) => linhas.get(c)).filter(Boolean);
        const soma = (campo) => lista.reduce((s, r) => s + (Number(r[campo]) || 0), 0);
        $("#resumo_selecionados").html(`<strong>${ids.length.toLocaleString("pt-BR")} ${ids.length === 1 ? "marcado" : "marcados"}</strong>`
            + ` · total das notas <strong>R$ ${moeda(soma("total_nf"))}</strong> · comissão gravada <strong>R$ ${moeda(soma("comissao"))}</strong>`);
    }
    tabela.on("select deselect draw", () => setTimeout(atualizarSelecao));
    $("#grid-lista").on("change", "#datatable-gerador input[type=checkbox]", () => setTimeout(atualizarSelecao));

    // Trocar os filtros desmarca tudo: a marcação vale para os faturamentos que o usuário está vendo
    const recarregar = () => {
        guardarFiltros();
        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload();
    };
    let temporizador = null;
    $("#filtro_texto").on("input", () => { clearTimeout(temporizador); temporizador = setTimeout(recarregar, 400); });
    $("#filtro_data_inicial, #filtro_data_final, #filtro_filial, #filtro_comissao").on("change", recarregar);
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
        aplicarFiltros(null);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Simular e Gerar: marcados ou todos os filtrados; os dois mostram a simulação antes de gravar
    const executar = (comGravar) => {
        const problema = problemaPeriodo();
        if (problema) return Swal.fire({ icon: "warning", title: "Gerador de comissões", text: problema });
        const ids = selecionados();
        const f = lerFiltros();
        const selecao = ids.length ? { notas: ids } : { filtros: f };
        return simularEGerar({
            selecao,
            vendedor: f.vendedor || "",
            vendedorNome: $("#filtro_vendedor_texto").val().replace(/^\d+ - /, ""),
            titulo: comGravar ? "Gerar comissões: confira antes de gravar" : "Simulação das comissões",
            aoConcluir: () => { tabela.column(0).checkboxes.deselectAll(); tabela.ajax.reload(null, false); },
        });
    };
    $("#btnSimular").on("click", () => executar(false));
    $("#btnGerar").on("click", () => executar(true));

    // Exporta todos os faturamentos dos filtros e da ordem da grid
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
        const params = new URLSearchParams({ ...filtros, ...nomes, ordem: ORDENACAO[coluna] || "saida", direcao });
        return abrirExportacao({ url: `${window.base_url || ""}/sales/commission_generator/exportar/${formato}?${params}`, formato, tabela, titulo: "Gerador de comissões" });
    });

    $("#filtro_texto").trigger("focus");
});
