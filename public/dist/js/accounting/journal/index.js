import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { buscarContaContabil, textoContaContabil } from "../../helpers/buscas/contabil.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Contábil > Relatório diário (u_relDiarioContabil.pas e relatorioLivroDiario.fr3 do desktop): o livro diário, com os
 * lançamentos do período em ordem de empresa, data, lote e lançamento (GET /contabil_diario, uma página por vez,
 * permissão 165.01). Filtros: empresa (só as liberadas; obrigatória com "Exigir a empresa nos cadastros"), período pela
 * competência do lote, pelas datas ou pelos dois, conta (a débito ou a crédito) e busca; o número do livro só vai para
 * o cabeçalho do PDF. A exportação (PDF no formato do livro do desktop, com o transporte de uma folha para a outra,
 * XLSX e CSV) traz todos os lançamentos dos filtros.
 */

const CHAVE_FILTROS = "contabil_diario_filtros";
let opcoes = { empresas: [], exigir_empresa: "N", filial_inicial: 0, competencia_inicial: "", hoje: "" };
let tabela = null;
let ultimo = null; // última consulta (totais e período)
let contaEscolhida = null; // { codigo, texto }
let consultaAtual = 0;

const valor = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const dataBr = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");

function modoPeriodo() {
    return $("#filtro_periodo").val() || "competencia";
}

function mostrarCamposPeriodo() {
    const modo = modoPeriodo();
    $(".campo-competencia").toggleClass("d-none", modo === "datas");
    $(".campo-datas").toggleClass("d-none", modo === "competencia");
}

function lerFiltros() {
    const modo = modoPeriodo();
    const filtros = {
        filial: $("#filtro_filial").val() || "",
        texto: $("#filtro_texto").val().trim(),
    };
    if (modo !== "datas") filtros.competencia = $("#filtro_competencia").val() || "";
    if (modo !== "competencia") {
        filtros.data_inicial = $("#filtro_data_inicial").val() || "";
        filtros.data_final = $("#filtro_data_final").val() || "";
    }
    if (contaEscolhida) filtros.conta = String(contaEscolhida.codigo);
    return filtros;
}

function livro() {
    const n = parseInt($("#filtro_livro").val(), 10);
    return n > 0 && n <= 999999 ? String(n) : "";
}

/** Problemas dos filtros obrigatórios (a API confere de novo e responde 422 com a lista). */
function pendencias(f) {
    const lista = [];
    if (opcoes.exigir_empresa === "S" && !f.filial) lista.push("Escolha a empresa.");
    const modo = modoPeriodo();
    if (modo !== "datas" && !/^\d{4}-\d{2}$/.test(f.competencia || "")) lista.push("Informe a competência.");
    if (modo !== "competencia") {
        if (!f.data_inicial) lista.push("Informe a data inicial.");
        if (!f.data_final) lista.push("Informe a data final.");
        if (f.data_inicial && f.data_final && f.data_inicial > f.data_final) lista.push("A data inicial não pode ser maior que a data final.");
    }
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({
        filial: $("#filtro_filial").val() || "",
        periodo: modoPeriodo(),
        competencia: $("#filtro_competencia").val() || "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
        conta: contaEscolhida,
        texto: $("#filtro_texto").val(),
        livro: livro(),
    }));
}

function mostrarConta() {
    $("#filtro_conta").val(contaEscolhida ? contaEscolhida.codigo : "");
    $("#filtro_conta_texto").html(contaEscolhida ? escapar(contaEscolhida.texto) : '<span class="text-muted">Todas as contas</span>')
        .attr("title", contaEscolhida ? contaEscolhida.texto : "Escolher a conta");
    $("#filtro_conta_limpar").toggleClass("d-none", !contaEscolhida);
}

function textoPeriodoTela(f) {
    const partes = [];
    if (f.competencia) partes.push(`competência ${f.competencia.slice(5, 7)}/${f.competencia.slice(0, 4)}`);
    if (f.data_inicial || f.data_final) partes.push(`${dataBr(f.data_inicial)} a ${dataBr(f.data_final)}`);
    return partes.join(", lançamentos de ");
}

function resumo(total) {
    const f = lerFiltros();
    const partes = [`<strong>${numero(total)}</strong> ${total === 1 ? "lançamento" : "lançamentos"}`];
    if (f.filial) partes.push(escapar($("#filtro_filial option:selected").text()));
    else partes.push(opcoes.exigir_empresa === "S" ? "empresa não escolhida" : "todas as empresas liberadas");
    const periodo = textoPeriodoTela(f);
    if (periodo) partes.push(escapar(periodo));
    if (contaEscolhida) partes.push(`conta ${escapar(contaEscolhida.texto)}`);
    if (f.texto) partes.push(`busca "${escapar(f.texto)}"`);
    if (livro()) partes.push(`livro nº ${escapar(livro())}`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function mostrarCabecalho(dados) {
    ultimo = dados;
    if (!dados) {
        $("#dia_periodo, #dia_lancamentos, #dia_total, #dia_situacao").text("—");
        return;
    }
    $("#dia_periodo").text(dados.periodo_texto || "—");
    $("#dia_lancamentos").text(numero(dados.total));
    $("#dia_total").text(valor(dados.soma));
    if (!dados.total) {
        $("#dia_situacao").text("—");
    } else if (dados.abertos) {
        $("#dia_situacao").html(`<span class="badge badge-warning">Provisório</span> <span class="small">${numero(dados.abertos)} ${dados.abertos === 1 ? "lançamento é de competência ainda não encerrada" : "lançamentos são de competências ainda não encerradas"}</span>`);
    } else {
        $("#dia_situacao").html('<span class="badge badge-success">Encerrada</span> <span class="small">todos os lançamentos são de competências encerradas</span>');
    }
}

function alerta(texto) {
    $("#alerta_diario").toggleClass("d-none", !texto).html(texto || "");
}

async function consultar(caminho, params) {
    const busca = new URLSearchParams(params);
    const resposta = await fetch(`${api_url}${caminho}?${busca.toString()}`, { headers });
    const dados = await resposta.json().catch(() => null);
    return { ok: resposta.ok, status: resposta.status, dados };
}

function textoErro(r, padrao) {
    const erros = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
    const texto = erros.length ? erros.join(" ") : (r.dados && r.dados.message) || padrao;
    // 403 vem da API com o caminho da permissão em HTML; os demais como texto
    return r.status === 403 ? texto : escapar(texto);
}

function contaHtml(c) {
    const codigo = c.cod_contabil || (c.codigo ? `reduzido ${c.codigo}` : "");
    return `<div class="grid-titulo">${escapar(c.nome)}</div><div class="grid-subtitulo">${escapar(codigo)}${c.cod_contabil && c.codigo ? ` · reduzido ${escapar(c.codigo)}` : ""}</div>`;
}

/** Carrega uma página do diário (serverSide do DataTables). */
async function carregarPagina(dt, callback) {
    const vazio = () => callback({ draw: dt.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
    salvarFiltros();
    const filtros = lerFiltros();
    resumo(0);
    const faltando = pendencias(filtros);
    if (faltando.length) {
        alerta(`<strong>Para ver o diário:</strong> ${faltando.map(escapar).join(" ")}`);
        mostrarCabecalho(null);
        vazio();
        return;
    }
    const consulta = ++consultaAtual;
    let r;
    try {
        r = await consultar("/contabil_diario", { ...filtros, limit: dt.length > 0 ? dt.length : 50, offset: dt.start || 0 });
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (consulta !== consultaAtual) return; // uma consulta mais nova já foi feita
    if (!r.ok) {
        alerta(textoErro(r, "Não foi possível montar o diário agora. Tente novamente."));
        mostrarCabecalho(null);
        vazio();
        return;
    }
    alerta(r.dados.total ? "" : "Nenhum lançamento no período com esses filtros.");
    mostrarCabecalho(r.dados);
    resumo(r.dados.total);
    // A empresa aparece na data quando o diário tem mais de uma
    const variasEmpresas = (r.dados.quantidade_empresas || 0) > 1;
    callback({
        draw: dt.draw,
        recordsTotal: r.dados.total,
        recordsFiltered: r.dados.total,
        data: (r.dados.data || []).map((l) => ({ ...l, variasEmpresas })),
    });
}

function criarGrid() {
    $("#datatable-diario").html(`
        <table id="datatable-diario-lista" class="table grid-padrao">
            <thead>
                <tr>
                    <th>Data</th>
                    <th>Lote</th>
                    <th>Conta débito</th>
                    <th>Conta crédito</th>
                    <th>Histórico</th>
                    <th class="text-right">Valor</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>`);
    tabela = $("#datatable-diario-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        ordering: false,
        serverSide: true,
        processing: false,
        deferLoading: 0,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        language: IDIOMA_DATATABLE,
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        ajax: (dt, callback) => {
            $("#datatable-diario").addClass("opacity-50");
            carregarPagina(dt, callback).finally(() => {
                $("#datatable-diario").removeClass("opacity-50");
                const fontes = document.fonts ? document.fonts.ready : Promise.resolve();
                fontes.then(() => requestAnimationFrame(() => tabela && tabela.columns.adjust().responsive.recalc()));
            });
        },
        columns: [
            {
                data: "data_lancamento", responsivePriority: 1, className: "text-nowrap",
                render: (v, t, l) => `<span class="grid-numero">${dataBr(v)}</span><div class="grid-subtitulo">${escapar(l.competencia)}${l.aberta ? ' · <span class="text-warning" title="Competência ainda não encerrada: o lançamento pode mudar">aberta</span>' : ""}${l.variasEmpresas ? ` · empresa ${escapar(l.filial)}` : ""}</div>`,
            },
            { data: null, responsivePriority: 6, className: "text-nowrap", render: (l) => `<span class="grid-numero">${escapar(l.lote)}</span><div class="grid-subtitulo">lanç. ${escapar(l.numero)}</div>` },
            { data: "debito", responsivePriority: 3, render: contaHtml },
            { data: "credito", responsivePriority: 4, render: contaHtml },
            { data: null, responsivePriority: 5, className: "grid-quebra", render: (l) => `${escapar(l.historico)}${l.documento ? `<div class="grid-subtitulo">Doc. ${escapar(l.documento)}</div>` : ""}` },
            { data: "valor", className: "text-right", responsivePriority: 2, render: (v) => `<span class="grid-numero text-nowrap">${valor(v)}</span>` },
        ],
    });
}

function recarregar() {
    if (tabela) tabela.ajax.reload();
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    const params = new URLSearchParams({ ...f, conta_texto: contaEscolhida ? contaEscolhida.texto : "", livro: livro() });
    abrirExportacao({
        url: `${window.base_url}/accounting/journal/exportar/${formato}?${params.toString()}`,
        formato,
        total: ultimo ? ultimo.total : 0,
        titulo: "Relatório diário",
    });
}

function primeiroDiaDoMes() {
    return opcoes.hoje ? `${opcoes.hoje.slice(0, 8)}01` : "";
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_periodo").val("competencia");
    $("#filtro_competencia").val(opcoes.competencia_inicial || "");
    $("#filtro_data_inicial").val(primeiroDiaDoMes());
    $("#filtro_data_final").val(opcoes.hoje || "");
    $("#filtro_texto").val("");
    $("#filtro_livro").val("");
    contaEscolhida = null;
    mostrarConta();
    mostrarCamposPeriodo();
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial !== undefined && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (["competencia", "datas", "ambos"].includes(salvo.periodo)) $("#filtro_periodo").val(salvo.periodo);
    if (salvo.competencia) $("#filtro_competencia").val(salvo.competencia);
    if (salvo.data_inicial) $("#filtro_data_inicial").val(salvo.data_inicial);
    if (salvo.data_final) $("#filtro_data_final").val(salvo.data_final);
    $("#filtro_texto").val(salvo.texto || "");
    $("#filtro_livro").val(salvo.livro || "");
    contaEscolhida = salvo.conta && salvo.conta.codigo ? salvo.conta : null;
    mostrarConta();
    mostrarCamposPeriodo();
}

async function carregarOpcoes() {
    let r;
    try {
        r = await consultar("/contabil_diario/opcoes", {});
    } catch (e) {
        r = { ok: false, status: 0, dados: null };
    }
    if (!r.ok || !r.dados) {
        alerta(textoErro(r, "Não foi possível carregar as empresas. Recarregue a página."));
        return false;
    }
    opcoes = r.dados;
    const exigir = opcoes.exigir_empresa === "S";
    $("#rotulo_filial").toggleClass("obrigatorio", exigir);
    $("#filtro_filial").html(`<option value="">${exigir ? "Selecione" : "Todas as liberadas"}</option>${(opcoes.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    return true;
}

$(async function () {
    criarGrid();
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const comEspera = () => {
        clearTimeout(espera);
        espera = setTimeout(recarregar, 400);
    };
    $("#filtro_periodo").on("change", () => {
        mostrarCamposPeriodo();
        recarregar();
    });
    $("#filtro_filial, #filtro_competencia, #filtro_data_inicial, #filtro_data_final").on("change", recarregar);
    $("#filtro_texto").on("input", comEspera);
    $("#filtro_livro").on("input change", () => {
        salvarFiltros();
        resumo(ultimo ? ultimo.total : 0);
    });

    // Conta: a busca compartilhada do plano contábil (a mesma do Relatório razão), com "Remover seleção"
    $("#filtro_conta_texto, #filtro_conta_buscar").on("click", () => buscarContaContabil({
        titulo: "Conta do diário",
        temValor: () => !!contaEscolhida,
        aoSelecionar: (c) => {
            contaEscolhida = { codigo: Number(c.codigo), texto: textoContaContabil(c) || `Conta ${c.codigo}` };
            mostrarConta();
            recarregar();
        },
        aoLimpar: () => {
            contaEscolhida = null;
            mostrarConta();
            recarregar();
        },
    }));
    $("#filtro_conta_limpar").on("click", () => {
        contaEscolhida = null;
        mostrarConta();
        recarregar();
    });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });

    recarregar();
});
