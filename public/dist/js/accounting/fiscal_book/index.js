import { IDIOMA_DATATABLE } from "../../helpers/datatable_idioma.js";
import { abrirExportacao } from "../../helpers/exportacao.js";
import { escapar, dataBr } from "../../helpers/acoes_registro.js";

/*
 * Contábil e Escrita > Livro fiscal > Registros de entrada (069.01) e de saída (097.01) — RelRegLivroFiscal.pas do
 * desktop. Uma tela para os dois livros (data-livro E|S na .tela): GET /contabil_livro_fiscal/livro/E|S devolve a página
 * das linhas (nota + CFOP + CST + alíquota), os totais, os subtotais do agrupamento e os resumos por CFOP, CST e UF.
 * Filtros: empresa (só as liberadas), período (até um ano), nº do livro (só no PDF), CFOP, séries, situações das notas
 * eletrônicas, agrupamento, suprimir ICMS 1.403/2.403 e a busca.
 */

const TELA = $(".tela");
const LIVRO = TELA.data("livro");
const TITULO = TELA.data("titulo");
const CHAVE = TELA.data("chave");
const CHAVE_FILTROS = `contabil_livro_fiscal_${CHAVE}_filtros`;
const VALORES = ["valor_contabil", "base_icms", "icms", "base_st", "st", "ipi", "outras", "iss"];
const ORIGENS = { conhecimento: "conhecimento de transporte", complemento: "complemento", cabecalho: "nota sem itens" };

let opcoes = { empresas: [], situacoes: [], agrupamentos: [], hoje: "" };
let dados = null;
let tabela = null;
const resumos = {};
let gruposPorChave = new Map();

const moeda = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");
const aliquota = (v) => (Number(v) ? `${(Number(v)).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%` : "");

function marcados(lista) {
    return $(`${lista} input:checked`).map((_, el) => el.value).get();
}

function lerFiltros() {
    return {
        filial: $("#filtro_filial").val() || "",
        inicio: $("#filtro_inicio").val() || "",
        fim: $("#filtro_fim").val() || "",
        numero: String($("#filtro_numero").val() || "").trim(),
        cfop: String($("#filtro_cfop").val() || "").trim(),
        series: marcados("#lista_series").join(","),
        situacoes: marcados("#lista_situacoes").join(","),
        suprimir: $("#filtro_suprimir").val() === "S" ? "S" : "N",
        origem: $("#filtro_origem").val() === "notas" ? "notas" : "espelho",
        agrupar: $("#filtro_agrupar").val() || "nenhum",
        texto: String($("#filtro_texto").val() || "").trim(),
    };
}

function diasEntre(a, b) {
    return Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
}

function pendencias(f) {
    const lista = [];
    if (!f.filial) lista.push("Escolha a empresa.");
    if (!f.inicio) lista.push("Informe a data inicial do período.");
    if (!f.fim) lista.push("Informe a data final do período.");
    if (f.inicio && f.fim && f.inicio > f.fim) lista.push("A data inicial não pode ser posterior à data final.");
    else if (f.inicio && f.fim && diasEntre(f.inicio, f.fim) >= 366) lista.push("O período pode ter no máximo um ano (366 dias).");
    if (f.numero !== "" && !/^\d{1,6}$/.test(f.numero)) lista.push("O número do livro deve ser um número de 0 a 999999.");
    const cfop = f.cfop.replace(/\D/g, "");
    if (f.cfop !== "" && cfop.length !== 4) lista.push("O CFOP deve ter 4 dígitos (ex.: 5.102).");
    else if (cfop) {
        const validos = LIVRO === "E" ? "123" : "567";
        if (!validos.includes(cfop.charAt(0))) lista.push(`Neste livro o CFOP começa por ${validos.split("").join(", ")}.`);
    }
    if (!f.situacoes) lista.push("Marque ao menos uma situação.");
    return lista;
}

/** Filtros que vão para a API (e para a exportação). */
function parametros(f) {
    const p = { filial: f.filial, inicio: f.inicio, fim: f.fim, situacoes: f.situacoes, agrupar: f.agrupar, origem: f.origem };
    if (f.numero !== "") p.numero = f.numero;
    if (f.cfop !== "") p.cfop = f.cfop.replace(/\D/g, "");
    if (f.series) p.series = f.series;
    if (f.suprimir === "S") p.suprimir = "S";
    if (f.texto) p.texto = f.texto;
    return p;
}

function salvarFiltros() {
    sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify({ ...lerFiltros(), resumos: marcados("#resumos_pdf") }));
}

function alerta(texto) {
    $("#alerta_livro").toggleClass("d-none", !texto).html(texto || "");
}

function contarMarcados() {
    const series = marcados("#lista_series").length;
    $("#qtd_series").text(series ? `${series}/${$("#lista_series input").length}` : "todas");
    const situacoes = marcados("#lista_situacoes").length;
    $("#qtd_situacoes").text(situacoes === $("#lista_situacoes input").length ? "todas" : `${situacoes}/${$("#lista_situacoes input").length}`);
}

function textoMarcados(lista) {
    return $(`${lista} input:checked`).map((_, el) => $(el).data("nome")).get().join(", ");
}

function resumo() {
    const f = lerFiltros();
    const partes = [];
    if (dados) partes.push(`<strong>${numero(dados.notas)}</strong> ${dados.notas === 1 ? "nota" : "notas"} · ${numero(dados.total)} ${dados.total === 1 ? "linha" : "linhas"}`);
    const empresa = f.filial ? $("#filtro_filial option:selected").text() : "";
    if (empresa) partes.push(escapar(empresa));
    if (f.inicio && f.fim) partes.push(`${dataBr(f.inicio)} a ${dataBr(f.fim)}`);
    if (f.numero) partes.push(`livro nº ${escapar(f.numero)}`);
    if (f.cfop) partes.push(`CFOP ${escapar(f.cfop)}`);
    if (f.series) partes.push(`séries: ${escapar(textoMarcados("#lista_series"))}`);
    const padrao = (opcoes.situacoes || []).filter((s) => s.padrao).map((s) => s.valor).join(",");
    if (f.situacoes && f.situacoes !== padrao) partes.push(`situações: ${escapar(textoMarcados("#lista_situacoes"))}`);
    if (f.origem === "notas") partes.push("direto das notas do faturamento");
    if (f.suprimir === "S") partes.push("ICMS 1.403/2.403 suprimido");
    if (f.agrupar !== "nenhum") partes.push(`agrupado por ${escapar($("#filtro_agrupar option:selected").text())}`);
    if (f.texto) partes.push(`busca "${escapar(f.texto)}"`);
    $("#resumo_filtros").html(partes.join(" · "));
}

function mostrarCabecalho() {
    const t = dados ? dados.totais : null;
    for (const c of ["valor_contabil", "base_icms", "icms", "st", "ipi"]) $(`#total_${c}`).text(t ? moeda(t[c]) : "—");
    $("#total_notas").text(dados ? numero(dados.notas) : "—");
    const c = dados && dados.canceladas;
    $("#total_canceladas").text(c && c.notas ? `+ ${numero(c.notas)} ${c.notas === 1 ? "cancelada" : "canceladas"} (${moeda(c.valor_contabil)}, fora dos totais)` : "");

    $("#aviso_rateio").toggleClass("d-none", !(dados && dados.notas_rateadas)).html(dados && dados.notas_rateadas
        ? `<i class="fas fa-info-circle mr-1"></i><strong>${numero(dados.notas_rateadas)}</strong> ${dados.notas_rateadas === 1 ? "nota tem" : "notas têm"} itens gravados sem os impostos por item: a base e os impostos desses itens foram rateados do total da nota, pelo valor de cada item.`
        : "");
    const espelho = dados && dados.espelho && dados.espelho.mensagem ? dados.espelho.mensagem : "";
    $("#aviso_espelho").toggleClass("d-none", !espelho).html(espelho
        ? `<i class="fas fa-exclamation-triangle mr-1"></i>${escapar(espelho)}`
        : "");
    const div = dados ? dados.notas_divergentes : 0;
    $("#aviso_divergentes").toggleClass("d-none", !div).html(div
        ? `<i class="fas fa-exclamation-triangle mr-1"></i><strong>${numero(div)}</strong> ${div === 1 ? "nota tem" : "notas têm"} itens que não somam o total da nota (impostos ou despesas só no cabeçalho, retenções): o livro segue os itens.
           <button type="button" class="btn btn-sm btn-link p-0 ml-1 align-baseline" id="btnVerDivergentes">Ver as notas</button>`
        : "");
}

function verDivergentes() {
    if (!dados || !dados.divergentes.length) return;
    const linhas = dados.divergentes.map((n) => `<tr>
        <td class="text-nowrap">${dataBr(n.data) || "—"}</td>
        <td class="text-nowrap grid-numero">${escapar(n.numero)}${n.serie ? ` <span class="text-muted">série ${escapar(n.serie)}</span>` : ""}</td>
        <td>${escapar(n.pessoa || "—")}</td>
        <td class="text-right text-nowrap grid-numero">${moeda(n.total_nf)}</td>
        <td class="text-right text-nowrap grid-numero">${moeda(n.soma_itens)}</td>
    </tr>`).join("");
    const mais = dados.notas_divergentes > dados.divergentes.length ? `<p class="small text-muted mb-0 mt-2">Mostrando as ${numero(dados.divergentes.length)} primeiras de ${numero(dados.notas_divergentes)}.</p>` : "";
    Swal.fire({
        title: "Notas que não fecham com os itens",
        width: 820,
        html: `<p class="text-left small">O livro soma os itens de cada nota. Nestas notas a soma dos itens é diferente do total gravado na nota: confira os impostos e as despesas dos itens.</p>
            <div class="table-responsive" style="max-height: 55vh"><table class="table table-sm grid-padrao text-left mb-0">
            <thead><tr><th>Data</th><th>Nota</th><th>${LIVRO === "E" ? "Fornecedor" : "Cliente"}</th><th class="text-right">Total da nota</th><th class="text-right">Soma dos itens</th></tr></thead>
            <tbody>${linhas}</tbody></table></div>${mais}`,
        confirmButtonText: "Fechar",
        confirmButtonColor: "#3d5170",
    });
}

/** Grupo: rótulo e subtotal do grupo inteiro (não só da página). */
function linhaGrupo(_linhas, chave) {
    const g = gruposPorChave.get(chave);
    const rotulo = g ? g.rotulo : chave;
    const resumoGrupo = g ? ` <span class="font-weight-normal text-muted ml-2">${numero(g.notas)} ${g.notas === 1 ? "nota" : "notas"} · valor contábil ${moeda(g.valor_contabil)} · ICMS ${moeda(g.icms)}</span>` : "";
    return $("<tr/>").append(`<td colspan="11"><strong>${escapar(rotulo)}</strong>${resumoGrupo}</td>`);
}

function criarTabela() {
    tabela = $("#tabela_livro").DataTable({
        responsive: true,
        autoWidth: false,
        processing: true,
        serverSide: true,
        searching: false,
        ordering: false,
        pageLength: 50,
        lengthMenu: [[25, 50, 100, 500], [25, 50, 100, 500]],
        language: { ...IDIOMA_DATATABLE, emptyTable: "Nenhuma nota no período com estes filtros." },
        sDom: "rt<'d-flex flex-wrap justify-content-between align-items-center mt-2'<'d-flex align-items-center'li>p>",
        rowGroup: { enable: false, dataSrc: "grupo", startRender: linhaGrupo },
        columns: [
            {
                data: null, responsivePriority: 1, className: "text-nowrap",
                render: (r) => `<div class="grid-titulo grid-numero">${escapar(r.numero || "—")}${r.serie ? `<span class="grid-subtitulo"> série ${escapar(r.serie)}</span>` : ""}</div>
                    <div class="grid-subtitulo">${dataBr(r.data) || "—"}${r.modelo ? ` · mod. ${escapar(r.modelo)}` : ""}</div>`,
            },
            {
                data: null, responsivePriority: 4,
                render: (r) => `<div>${escapar(r.pessoa || "—")}${r.cancelada ? ' <span class="badge badge-danger">cancelada</span>' : ""}${r.rateio ? ' <span class="badge badge-info" title="Base e impostos rateados do total da nota">rateio</span>' : ""}</div>
                    <div class="grid-subtitulo">${escapar(r.uf || "")}${r.natureza ? `${r.uf ? " · " : ""}${escapar(r.natureza)}` : ""}${ORIGENS[r.origem] ? ` · ${ORIGENS[r.origem]}` : ""}</div>`,
            },
            {
                data: null, responsivePriority: 2, className: "text-nowrap",
                render: (r) => `<div class="grid-numero">${escapar(r.cfop || "—")}</div><div class="grid-subtitulo">${r.cst ? `CST ${escapar(r.cst)}` : ""}${aliquota(r.aliquota) ? `${r.cst ? " · " : ""}${aliquota(r.aliquota)}` : ""}</div>`,
            },
            ...VALORES.map((c) => ({
                data: c,
                responsivePriority: c === "valor_contabil" ? 1 : c === "icms" ? 3 : 6,
                className: "text-right text-nowrap",
                render: (v) => `<span class="grid-numero">${moeda(v)}</span>`,
            })),
        ],
        createdRow: (tr, r) => {
            if (r.cancelada) $(tr).addClass("text-muted");
        },
        ajax: (data, callback) => {
            const f = lerFiltros();
            const faltando = pendencias(f);
            if (faltando.length) {
                dados = null;
                alerta(`<strong>Para ver o livro:</strong> ${faltando.map(escapar).join(" ")}`);
                depoisDeCarregar();
                callback({ draw: data.draw, recordsTotal: 0, recordsFiltered: 0, data: [] });
                return;
            }
            const params = new URLSearchParams({ ...parametros(f), offset: data.start, limit: data.length });
            fetch(`${api_url}/contabil_livro_fiscal/livro/${LIVRO}?${params}`, { headers })
                .then(async (resposta) => {
                    const corpo = await resposta.json().catch(() => null);
                    if (!resposta.ok || !corpo) {
                        dados = null;
                        const erros = corpo && Array.isArray(corpo.erros) ? corpo.erros : [];
                        const texto = erros.length ? erros.join(" ") : (corpo && corpo.message) || "Não foi possível montar o livro agora. Tente novamente.";
                        alerta(resposta.status === 403 ? texto : escapar(texto));
                    } else {
                        dados = corpo;
                        alerta("");
                    }
                })
                .catch(() => {
                    dados = null;
                    toastr["error"]("Não foi possível montar o livro fiscal. Tente novamente.");
                })
                .finally(() => {
                    gruposPorChave = new Map((dados ? dados.grupos : []).map((g) => [g.chave, g]));
                    tabela.rowGroup().enable(!!dados && dados.filtros.agrupar !== "nenhum");
                    depoisDeCarregar();
                    callback({ draw: data.draw, recordsTotal: dados ? dados.total : 0, recordsFiltered: dados ? dados.total : 0, data: dados ? dados.data : [] });
                });
        },
    });
}

function depoisDeCarregar() {
    mostrarCabecalho();
    desenharResumos();
    resumo();
}

const COLUNAS_RESUMO = {
    cfop: [["CFOP", (r) => `<span class="grid-numero">${escapar(r.cfop || "—")}</span>`], ["Natureza da operação", (r) => escapar(r.descricao || "Sem descrição do CFOP")]],
    cst: [["CST", (r) => `<span class="grid-numero">${escapar(r.cst || "—")}</span>`], ["CFOP", (r) => `<span class="grid-numero">${escapar(r.cfop || "—")}</span>`], ["Alíquota", (r) => aliquota(r.aliquota) || "—", true]],
    uf: [["UF", (r) => escapar(r.uf || "—")], ["CST", (r) => `<span class="grid-numero">${escapar(r.cst || "—")}</span>`], ["CFOP", (r) => `<span class="grid-numero">${escapar(r.cfop || "—")}</span>`], ["Alíquota", (r) => aliquota(r.aliquota) || "—", true]],
};
const VALORES_RESUMO = [["Notas", "notas", true], ["Valor contábil", "valor_contabil"], ["Base do ICMS", "base_icms"], ["ICMS", "icms"], ["Base do ICMS ST", "base_st"], ["ICMS ST", "st"], ["IPI", "ipi"], ["Outras", "outras"], ["ISS", "iss"]];

function criarResumo(chave) {
    const chaves = COLUNAS_RESUMO[chave];
    $(`#grid_${chave}`).html(`<table id="tabela_${chave}" class="table grid-padrao w-100"><thead><tr>
        ${chaves.map(([t, , direita]) => `<th${direita ? ' class="text-right"' : ""}>${t}</th>`).join("")}
        ${VALORES_RESUMO.map(([t]) => `<th class="text-right">${t}</th>`).join("")}
    </tr></thead><tbody></tbody></table>`);
    resumos[chave] = $(`#tabela_${chave}`).DataTable({
        responsive: true,
        autoWidth: false,
        paging: false,
        searching: false,
        ordering: false,
        info: false,
        language: { ...IDIOMA_DATATABLE, emptyTable: "Sem notas no período." },
        sDom: "rt",
        columnDefs: [
            { targets: "_all", className: "text-nowrap" },
            { targets: chaves.map((c, i) => (c[2] ? i : -1)).filter((i) => i >= 0), className: "text-right text-nowrap" },
            { targets: VALORES_RESUMO.map((_, i) => chaves.length + i), className: "text-right text-nowrap" },
            { targets: chaves.length + 1, responsivePriority: 1 },
            { targets: chaves.length + 3, responsivePriority: 2 },
            { targets: 0, responsivePriority: 1 },
        ],
    });
}

function desenharResumos() {
    for (const chave of Object.keys(COLUNAS_RESUMO)) {
        const t = resumos[chave];
        const lista = dados ? dados.resumos[chave] : [];
        const linhas = lista.map((r) => [
            ...COLUNAS_RESUMO[chave].map(([, desenhar]) => desenhar(r)),
            ...VALORES_RESUMO.map(([, c, inteiro]) => `<span class="grid-numero">${inteiro ? numero(r[c]) : moeda(r[c])}</span>`),
        ]);
        if (dados && lista.length) {
            linhas.push([
                ...COLUNAS_RESUMO[chave].map((_, i) => (i === 0 ? "<strong>Totais</strong>" : "")),
                ...VALORES_RESUMO.map(([, c, inteiro]) => `<strong class="grid-numero">${inteiro ? numero(dados.notas) : moeda(dados.totais[c])}</strong>`),
            ]);
        }
        t.clear().rows.add(linhas).draw();
    }
}

function recarregar() {
    salvarFiltros();
    tabela.ajax.reload();
}

function exportar(formato) {
    const f = lerFiltros();
    const faltando = pendencias(f);
    if (faltando.length) {
        Swal.fire({ icon: "warning", title: "Revise os filtros", html: `<ul class="text-left mb-0">${faltando.map((p) => `<li>${escapar(p)}</li>`).join("")}</ul>` });
        return;
    }
    const params = new URLSearchParams(parametros(f));
    if (formato === "pdf") params.set("resumos", marcados("#resumos_pdf").join(","));
    abrirExportacao({
        url: `${window.base_url}/accounting/fiscal_book/exportar/${CHAVE}/${formato}?${params.toString()}`,
        formato,
        total: dados ? dados.total : 0,
        titulo: TITULO,
    });
}

function padrao() {
    $("#filtro_filial").val(opcoes.filial_inicial ? String(opcoes.filial_inicial) : "");
    $("#filtro_inicio").val(opcoes.inicio_inicial || "");
    $("#filtro_fim").val(opcoes.fim_inicial || "");
    $("#filtro_numero, #filtro_cfop, #filtro_texto").val("");
    $("#filtro_agrupar").val("nenhum");
    $("#filtro_suprimir").val("N");
    $("#filtro_origem").val("espelho");
    $("#lista_series input").prop("checked", false);
    $("#lista_situacoes input").each((_, el) => $(el).prop("checked", $(el).data("padrao") === true));
    $("#resumos_pdf input").each((_, el) => $(el).prop("checked", el.value === "cfop"));
}

function lerSalvo() {
    try {
        return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
    } catch (e) {
        return null;
    }
}

function restaurar(salvo) {
    if (!salvo) return;
    if (salvo.filial && $(`#filtro_filial option[value="${salvo.filial}"]`).length) $("#filtro_filial").val(salvo.filial);
    if (salvo.inicio) $("#filtro_inicio").val(salvo.inicio);
    if (salvo.fim) $("#filtro_fim").val(salvo.fim);
    $("#filtro_numero").val(salvo.numero || "");
    $("#filtro_cfop").val(salvo.cfop || "");
    $("#filtro_texto").val(salvo.texto || "");
    if (salvo.agrupar && $(`#filtro_agrupar option[value="${salvo.agrupar}"]`).length) $("#filtro_agrupar").val(salvo.agrupar);
    $("#filtro_suprimir").val(salvo.suprimir === "S" ? "S" : "N");
    $("#filtro_origem").val(salvo.origem === "notas" ? "notas" : "espelho");
    if (typeof salvo.situacoes === "string" && salvo.situacoes) {
        const lista = salvo.situacoes.split(",");
        $("#lista_situacoes input").each((_, el) => $(el).prop("checked", lista.includes(el.value)));
    }
    if (Array.isArray(salvo.resumos)) $("#resumos_pdf input").each((_, el) => $(el).prop("checked", salvo.resumos.includes(el.value)));
}

/** Séries da empresa que geram livro fiscal; mantém as marcadas que continuam existindo. */
async function carregarSeries(marcar = []) {
    const filial = $("#filtro_filial").val();
    $("#lista_series").html("");
    if (filial) {
        const resposta = await fetch(`${api_url}/contabil_livro_fiscal/series?filial=${encodeURIComponent(filial)}`, { headers }).catch(() => null);
        const corpo = resposta ? await resposta.json().catch(() => null) : null;
        const lista = resposta && resposta.ok && corpo ? corpo.data : [];
        $("#lista_series").html(lista.length ? lista.map((s) => `
            <div class="custom-control custom-checkbox">
                <input type="checkbox" class="custom-control-input" id="serie_${escapar(s.valor)}" value="${escapar(s.valor)}" data-nome="${escapar(s.texto)}"${marcar.includes(String(s.valor)) ? " checked" : ""}>
                <label class="custom-control-label" for="serie_${escapar(s.valor)}">${escapar(s.texto)}</label>
            </div>`).join("") : '<p class="small text-muted mb-0">Nenhuma série desta empresa gera livro fiscal.</p>');
    }
    contarMarcados();
}

async function carregarOpcoes() {
    const resposta = await fetch(`${api_url}/contabil_livro_fiscal/opcoes?livro=${LIVRO}`, { headers }).catch(() => null);
    const corpo = resposta ? await resposta.json().catch(() => null) : null;
    if (!resposta || !resposta.ok || !corpo) {
        const texto = (corpo && corpo.message) || "Não foi possível carregar as empresas. Recarregue a página.";
        alerta(resposta && resposta.status === 403 ? texto : escapar(texto));
        return false;
    }
    opcoes = corpo;
    $("#filtro_filial").html(`<option value="">Selecione</option>${(corpo.empresas || []).map((e) => `<option value="${escapar(e.valor)}">${escapar(e.texto)}</option>`).join("")}`);
    $("#filtro_agrupar").html((corpo.agrupamentos || []).map((a) => `<option value="${escapar(a.valor)}">${escapar(a.texto)}</option>`).join(""));
    $("#lista_situacoes").html((corpo.situacoes || []).map((s) => `
        <div class="custom-control custom-checkbox">
            <input type="checkbox" class="custom-control-input" id="situacao_${escapar(s.valor)}" value="${escapar(s.valor)}" data-nome="${escapar(s.texto)}" data-padrao="${s.padrao ? "true" : "false"}"${s.padrao ? " checked" : ""}>
            <label class="custom-control-label" for="situacao_${escapar(s.valor)}">${escapar(s.texto)}</label>
        </div>`).join(""));
    if (corpo.hoje) $("#filtro_inicio, #filtro_fim").attr("max", "2099-12-31");
    return true;
}

$(async function () {
    criarResumo("cfop");
    criarResumo("cst");
    criarResumo("uf");
    if (!(await carregarOpcoes())) {
        criarTabela();
        return;
    }
    const salvo = lerSalvo();
    padrao();
    restaurar(salvo);
    await carregarSeries(salvo && salvo.series ? String(salvo.series).split(",") : []);
    contarMarcados();
    criarTabela();

    let espera = null;
    const comEspera = (acao) => {
        clearTimeout(espera);
        espera = setTimeout(acao, 500);
    };
    $("#filtro_filial").on("change", async () => {
        await carregarSeries();
        recarregar();
    });
    $("#filtro_inicio, #filtro_fim, #filtro_agrupar, #filtro_suprimir, #filtro_origem").on("change", recarregar);
    // O nº do livro só vai no cabeçalho do PDF: não precisa montar de novo
    $("#filtro_numero").on("input", () => comEspera(() => { salvarFiltros(); resumo(); }));
    $("#filtro_cfop, #filtro_texto").on("input", () => comEspera(recarregar));
    $("#lista_series, #lista_situacoes").on("change", "input", () => {
        contarMarcados();
        comEspera(recarregar);
    });
    // Os menus de marcar não fecham ao clicar dentro
    $(".menu-marcar, #resumos_pdf").on("click", (e) => e.stopPropagation());
    $("#resumos_pdf").on("change", "input", salvarFiltros);
    $("#series_todas").on("click", () => {
        $("#lista_series input").prop("checked", true);
        contarMarcados();
        recarregar();
    });
    $("#series_nenhuma").on("click", () => {
        $("#lista_series input").prop("checked", false);
        contarMarcados();
        recarregar();
    });
    $("#btnLimparFiltros").on("click", async () => {
        sessionStorage.removeItem(CHAVE_FILTROS);
        padrao();
        await carregarSeries();
        recarregar();
    });
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        exportar($(this).data("formato"));
    });
    $("#aviso_divergentes").on("click", "#btnVerDivergentes", verDivergentes);
    // Resumos em aba escondida: ajusta as colunas ao mostrar
    $('#abas_livro a[data-toggle="tab"]').on("shown.bs.tab", () => {
        Object.values(resumos).forEach((t) => t.columns.adjust().responsive.recalc());
        tabela.columns.adjust().responsive.recalc();
    });
});
