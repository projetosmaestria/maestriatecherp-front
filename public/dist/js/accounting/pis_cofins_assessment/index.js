import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { listaPaginada, escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Relatórios gerenciais > Apuração do PIS/PASEP e da COFINS (ApuracaoPisPasep.pas do desktop,
 * que tinha um menu para cada imposto): base e valor do PIS e da COFINS lado a lado nos itens das notas do período,
 * agrupados por CST (par CST do PIS + CST da COFINS) ou por CFOP (GET /contabil_apuracao_pis_cofins, permissão
 * 1051.01). Filtros: empresa (uma ou todas as liberadas), período, saídas/entradas, agrupamento, transações e séries
 * (as séries se limitam às das transações escolhidas, como no desktop). O clique na linha abre os itens do grupo.
 */

const CHAVE_FILTROS = "contabil_apuracao_pis_cofins_filtros";
let opcoes = { empresas: [], transacoes: [], series: [] };
let dados = null;
let tabela = null;

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const aliquota = (v) => (v === null || v === undefined ? "várias alíquotas" : `${(Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`);
const plural = (n, um, varios) => `${numero(n)} ${Number(n) === 1 ? um : varios}`;

function lerFiltros() {
    return {
        filial: $("#filtro_filial").val() || "",
        inicio: $("#filtro_inicio").val() || "",
        fim: $("#filtro_fim").val() || "",
        tipo: $("#filtro_tipo").val() || "S",
        agrupar: $("#filtro_agrupar").val() || "cst",
        transacoes: ($("#filtro_transacoes").val() || []).join(","),
        series: ($("#filtro_series").val() || []).join(","),
    };
}

function pendencias(f) {
    const lista = [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.inicio)) lista.push("Informe a data inicial do período.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fim)) lista.push("Informe a data final do período.");
    if (f.inicio && f.fim && f.inicio > f.fim) lista.push("A data inicial não pode ser posterior à data final.");
    return lista;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros()));
}

function alerta(texto) {
    $("#alerta_pis_cofins").toggleClass("d-none", !texto).html(texto || "");
}

/** Nome do grupo: "CST 01" (ou "PIS 01 · COFINS 50" quando os dois diferem) ou o CFOP. */
function nomeGrupo(l) {
    if (dados && dados.agrupar === "cfop") return `CFOP ${l.cfop || "(sem CFOP)"}`;
    const pis = l.cst_pis || "—";
    const cofins = l.cst_cofins || "—";
    return pis === cofins ? `CST ${pis}` : `PIS ${pis} · COFINS ${cofins}`;
}

function mostrarCabecalho() {
    if (!dados) {
        $("#pc_base_pis, #pc_valor_pis, #pc_base_cofins, #pc_valor_cofins").text("—");
        return;
    }
    const t = dados.totais;
    $("#pc_base_pis").text(moeda(t.base_pis));
    $("#pc_valor_pis").html(`<strong>${moeda(t.valor_pis)}</strong>`);
    $("#pc_base_cofins").text(moeda(t.base_cofins));
    $("#pc_valor_cofins").html(`<strong>${moeda(t.valor_cofins)}</strong>`);
}

function resumo() {
    const f = lerFiltros();
    const partes = [];
    if (dados) partes.push(`<strong>${plural(dados.totais.itens, "item", "itens")}</strong> em ${plural(dados.totais.notas, "nota", "notas")}`);
    partes.push(escapar($("#filtro_filial option:selected").text()));
    if (f.inicio && f.fim) partes.push(`${dataBr(f.inicio)} até ${dataBr(f.fim)}`);
    partes.push(escapar($("#filtro_tipo option:selected").text().toLowerCase()));
    partes.push(`por ${escapar($("#filtro_agrupar option:selected").text())}`);
    const nt = ($("#filtro_transacoes").val() || []).length;
    const ns = ($("#filtro_series").val() || []).length;
    if (nt) partes.push(plural(nt, "transação", "transações"));
    if (ns) partes.push(plural(ns, "série", "séries"));
    $("#resumo_filtros").html(partes.join(" · "));
}

function criarGrid() {
    $("#datatable-pis-cofins").html(`
        <table id="datatable-pis-cofins-lista" class="table grid-padrao w-100">
            <thead>
                <tr>
                    <th>Grupo</th>
                    <th class="text-right">Total dos itens</th>
                    <th class="text-right">Base do PIS</th>
                    <th class="text-right">PIS/PASEP</th>
                    <th class="text-right">Base da COFINS</th>
                    <th class="text-right">COFINS</th>
                </tr>
            </thead>
            <tbody></tbody>
            <tfoot>
                <tr class="font-weight-bold">
                    <td>Total geral</td>
                    <td class="text-right grid-numero" id="rodape_total"></td>
                    <td class="text-right grid-numero" id="rodape_base_pis"></td>
                    <td class="text-right grid-numero" id="rodape_valor_pis"></td>
                    <td class="text-right grid-numero" id="rodape_base_cofins"></td>
                    <td class="text-right grid-numero" id="rodape_valor_cofins"></td>
                </tr>
            </tfoot>
        </table>`);
    tabela = $("#datatable-pis-cofins-lista").DataTable({
        responsive: true,
        autoWidth: false,
        searching: false,
        paging: false,
        ordering: false,
        info: false,
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhum item de nota no período com estes filtros." },
        sDom: "rt",
        columns: [
            { data: "grupo", render: (v, tipo, l) => (tipo === "display"
                ? `<div class="grid-titulo grid-numero">${escapar(nomeGrupo(l))}${l.sem_tributos ? ` <i class="fas fa-exclamation-triangle text-warning" title="${escapar(plural(l.sem_tributos, "item", "itens"))} sem os impostos gravados"></i>` : ""}</div>
                   <div class="grid-subtitulo text-truncate" style="max-width: min(32rem, 62vw)" title="${escapar(l.descricao)}">${escapar(l.descricao || "—")}</div>
                   <div class="grid-subtitulo">${plural(l.notas, "nota", "notas")} · ${plural(l.itens, "item", "itens")}</div>`
                : v) },
            { data: "total", className: "text-right text-nowrap", render: (v, tipo) => (tipo === "display" ? `<span class="grid-numero">${moeda(v)}</span>` : v) },
            { data: "base_pis", className: "text-right text-nowrap", render: (v, tipo) => (tipo === "display" ? `<span class="grid-numero">${moeda(v)}</span>` : v) },
            { data: "valor_pis", className: "text-right text-nowrap", render: (v, tipo, l) => (tipo === "display"
                ? `<strong class="grid-numero">${moeda(v)}</strong><div class="grid-subtitulo">${aliquota(l.aliq_pis)}</div>` : v) },
            { data: "base_cofins", className: "text-right text-nowrap", render: (v, tipo) => (tipo === "display" ? `<span class="grid-numero">${moeda(v)}</span>` : v) },
            { data: "valor_cofins", className: "text-right text-nowrap", render: (v, tipo, l) => (tipo === "display"
                ? `<strong class="grid-numero">${moeda(v)}</strong><div class="grid-subtitulo">${aliquota(l.aliq_cofins)}</div>` : v) },
        ],
        columnDefs: [
            { targets: 0, responsivePriority: 1 },
            { targets: [3, 5], responsivePriority: 2 },
            { targets: [2, 4], responsivePriority: 5 },
            { targets: 1, responsivePriority: 6 },
        ],
        createdRow: (tr) => $(tr).attr({ role: "button", tabindex: "0", title: "Ver os itens deste grupo" }).css("cursor", "pointer"),
    });
}

function desenhar() {
    tabela.clear().rows.add(dados ? dados.data : []).draw();
    const t = dados ? dados.totais : null;
    $("#rodape_total").text(t ? moeda(t.total) : "");
    $("#rodape_base_pis").text(t ? moeda(t.base_pis) : "");
    $("#rodape_valor_pis").text(t ? moeda(t.valor_pis) : "");
    $("#rodape_base_cofins").text(t ? moeda(t.base_cofins) : "");
    $("#rodape_valor_cofins").text(t ? moeda(t.valor_cofins) : "");
    $("#datatable-pis-cofins-lista tfoot").toggleClass("d-none", !(dados && dados.data.length));
    mostrarCabecalho();
    resumo();
    requestAnimationFrame(() => tabela.columns.adjust().responsive.recalc());
}

let pedido = 0;
async function carregar() {
    salvarFiltros();
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        dados = null;
        alerta(`<strong>Para ver a apuração:</strong> ${faltando.map(escapar).join(" ")}`);
        desenhar();
        return;
    }
    const meu = ++pedido;
    try {
        const resposta = await fetch(`${api_url}/contabil_apuracao_pis_cofins/?${new URLSearchParams(f)}`, { headers });
        const corpo = await resposta.json().catch(() => null);
        if (meu !== pedido) return;
        if (!resposta.ok || !corpo) {
            dados = null;
            const erros = corpo && Array.isArray(corpo.erros) ? corpo.erros : [];
            const texto = erros.length ? erros.join(" ") : (corpo && corpo.message) || "Não foi possível calcular a apuração agora. Tente novamente.";
            alerta(resposta.status === 403 ? texto : escapar(texto));
        } else {
            dados = corpo;
            alerta(corpo.itens_sem_tributos
                ? `<i class="fas fa-exclamation-triangle mr-1"></i><strong>${plural(corpo.itens_sem_tributos, "item tem", "itens têm")} alíquota de PIS ou COFINS sem os valores gravados</strong> (${plural(corpo.notas_sem_tributos, "nota", "notas")}): entram na apuração com valor zero. Abra o grupo marcado para ver quais são.`
                : "");
        }
    } catch (e) {
        if (meu !== pedido) return;
        dados = null;
        toastr["error"]("Não foi possível calcular a apuração do PIS/PASEP e da COFINS. Tente novamente.");
    }
    desenhar();
}

function abrirItens(linha) {
    const f = lerFiltros();
    const params = new URLSearchParams({ ...f, grupo: linha.grupo });
    listaPaginada({
        titulo: `Itens · ${escapar(nomeGrupo(linha))}`,
        subtitulo: `${escapar($("#filtro_filial option:selected").text())} · ${dataBr(f.inicio)} até ${dataBr(f.fim)} · ${escapar($("#filtro_tipo option:selected").text().toLowerCase())}`,
        url: `/contabil_apuracao_pis_cofins/itens?${params}`,
        vazio: "Nenhum item neste grupo no período.",
        resumo: (d) => plural(d.total, "item", "itens"),
        cabecalho: [["Nota"], ["Produto"], ["CFOP / CST"], ["Total", true], ["PIS", true], ["COFINS", true]],
        desenhar: (i) => `<tr>
            <td class="text-nowrap"><div class="grid-titulo grid-numero">${escapar(i.numero || i.nota)}${i.serie ? `<span class="grid-subtitulo"> série ${escapar(i.serie)}</span>` : ""}</div>
                <div class="grid-subtitulo">${dataBr(f.tipo === "S" ? i.emissao : i.data) || "—"}${i.modelo ? ` · mod. ${escapar(i.modelo)}` : ""}</div>
                <div class="grid-subtitulo text-truncate" style="max-width: 14rem">${escapar(i.pessoa || "")}</div></td>
            <td><div>${escapar(i.produto)} - ${escapar(i.descricao || "")}</div><div class="grid-subtitulo">NCM ${escapar(i.ncm || "—")}${i.sem_tributos ? ' · <span class="text-warning"><i class="fas fa-exclamation-triangle"></i> sem impostos gravados</span>' : ""}</div></td>
            <td class="text-nowrap grid-numero">${escapar(i.cfop || "—")}<div class="grid-subtitulo">${escapar(i.cst_pis === i.cst_cofins ? i.cst_pis : `${i.cst_pis}/${i.cst_cofins}`)}</div></td>
            <td class="text-right text-nowrap grid-numero">${moeda(i.total)}</td>
            <td class="text-right text-nowrap grid-numero"><strong>${moeda(i.valor_pis)}</strong><div class="grid-subtitulo">base ${moeda(i.base_pis)} · ${aliquota(i.aliq_pis)}</div></td>
            <td class="text-right text-nowrap grid-numero"><strong>${moeda(i.valor_cofins)}</strong><div class="grid-subtitulo">base ${moeda(i.base_cofins)} · ${aliquota(i.aliq_cofins)}</div></td>
        </tr>`,
    });
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    abrirExportacao({
        url: `${window.base_url}/accounting/pis_cofins_assessment/exportar/${formato}?${new URLSearchParams(f).toString()}`,
        formato,
        total: dados ? dados.totais.itens : 0,
        titulo: "Apuração do PIS/PASEP e da COFINS",
    });
}

/* Transações da empresa e do sentido escolhidos; séries da empresa, só as das transações marcadas (como o desktop). */
function preencherTransacoes() {
    const f = lerFiltros();
    const marcadas = new Set($("#filtro_transacoes").val() || []);
    const lista = opcoes.transacoes.filter((t) => t.ent_sai === f.tipo && (!f.filial || String(t.filial) === f.filial));
    $("#filtro_transacoes").html(lista.map((t) => `<option value="${escapar(t.valor)}"${marcadas.has(t.valor) ? " selected" : ""}>${escapar(t.texto)}</option>`).join(""));
    preencherSeries();
}

function preencherSeries() {
    const f = lerFiltros();
    const marcadas = new Set($("#filtro_series").val() || []);
    const escolhidas = opcoes.transacoes.filter((t) => (f.transacoes ? f.transacoes.split(",") : []).includes(t.valor));
    const usadas = new Set(escolhidas.flatMap((t) => t.series.map((s) => `${t.filial}/${s}`)));
    const lista = opcoes.series.filter((s) => (!f.filial || String(s.filial) === f.filial) && (!escolhidas.length || usadas.has(s.valor)));
    $("#filtro_series").html(lista.map((s) => `<option value="${escapar(s.valor)}"${marcadas.has(s.valor) ? " selected" : ""}>${escapar(s.texto)}</option>`).join(""));
}

function iniciarSelecaoMultipla() {
    for (const [id, texto] of [["#filtro_transacoes", "Todas as transações"], ["#filtro_series", "Todas as séries"]]) {
        $(id).select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: texto, closeOnSelect: false, allowClear: true });
    }
}

function padrao() {
    $("#filtro_filial").val("");
    $("#filtro_inicio").val(opcoes.inicio_inicial || "");
    $("#filtro_fim").val(opcoes.fim_inicial || "");
    $("#filtro_tipo").val("S");
    $("#filtro_agrupar").val("cst");
    $("#filtro_transacoes, #filtro_series").val([]);
    preencherTransacoes();
}

function restaurar() {
    let salvo = null;
    try {
        salvo = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) { salvo = null; }
    if (!salvo) return;
    if (salvo.filial && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (salvo.inicio) $("#filtro_inicio").val(salvo.inicio);
    if (salvo.fim) $("#filtro_fim").val(salvo.fim);
    if (["S", "E"].includes(salvo.tipo)) $("#filtro_tipo").val(salvo.tipo);
    if (["cst", "cfop"].includes(salvo.agrupar)) $("#filtro_agrupar").val(salvo.agrupar);
    preencherTransacoes();
    $("#filtro_transacoes").val(salvo.transacoes ? salvo.transacoes.split(",") : []);
    preencherSeries();
    $("#filtro_series").val(salvo.series ? salvo.series.split(",") : []);
}

async function carregarOpcoes() {
    const resposta = await fetch(`${api_url}/contabil_apuracao_pis_cofins/opcoes`, { headers }).catch(() => null);
    const corpo = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !corpo) {
        const texto = (corpo && corpo.message) || "Não foi possível carregar as empresas. Recarregue a página.";
        alerta(resposta && resposta.status === 403 ? texto : escapar(texto));
        return false;
    }
    opcoes = corpo;
    const empresas = corpo.empresas || [];
    $("#filtro_filial").html(`<option value="">${empresas.length > 1 ? "Todas as liberadas" : "Todas"}</option>${empresas.map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    return true;
}

$(async function () {
    criarGrid();
    iniciarSelecaoMultipla();
    if (!(await carregarOpcoes())) return;
    padrao();
    restaurar();

    let espera = null;
    const recarregar = () => { clearTimeout(espera); espera = setTimeout(carregar, 300); };
    $("#filtro_filial, #filtro_tipo").on("change", () => { preencherTransacoes(); $("#filtro_transacoes, #filtro_series").trigger("change.select2"); recarregar(); });
    $("#filtro_transacoes").on("change", () => { preencherSeries(); $("#filtro_series").trigger("change.select2"); recarregar(); });
    $("#filtro_series, #filtro_fim, #filtro_agrupar").on("change", recarregar);
    $("#filtro_inicio").on("change", function () {
        // Como o desktop: a data final vai para o fim do mês da inicial quando ficaria antes dela
        const inicio = $(this).val();
        if (/^\d{4}-\d{2}-\d{2}$/.test(inicio) && (!$("#filtro_fim").val() || $("#filtro_fim").val() < inicio)) {
            const [a, m] = inicio.split("-").map(Number);
            $("#filtro_fim").val(new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10));
        }
        recarregar();
    });
    $("#btnLimparFiltros").on("click", () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        $("#filtro_transacoes, #filtro_series").trigger("change.select2");
        carregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $("#datatable-pis-cofins").on("click", "tbody tr:not(.child)", function (e) {
        if ($(e.target).closest("td.dtr-control").length) return;
        const linha = tabela.row(this).data();
        if (linha) abrirItens(linha);
    });
    $("#datatable-pis-cofins").on("keydown", "tbody tr:not(.child)", function (e) {
        const linha = tabela.row(this).data();
        if (e.key === "Enter" && linha) abrirItens(linha);
    });

    $("#filtro_transacoes, #filtro_series").trigger("change.select2");
    carregar();
});
